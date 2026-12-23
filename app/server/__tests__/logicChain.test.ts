import { describe, expect, it } from 'vitest';
import {
  applyLogicChainChange,
  extractLogicChains,
  findLogicChains,
  LogicChainError,
  normalizeLogicChainSteps,
  serializeLogicChain,
} from '../logicChain';

const F = '```';
const NOTE = `---
id: doc.demo
title: "Demo"   # keep this comment
---

# Demo

${F}text
Fact
↓
Problem
second line
        ↓ because
Conclusion
${F}

## Details

Prose → inline arrows stay prose.

### Deeper

Deep text.

## 備註

My notes
`;

function statusOf(run: () => unknown): number | undefined {
  try {
    run();
  } catch (err) {
    if (err instanceof LogicChainError) return err.statusCode;
    throw err;
  }
  return undefined;
}

describe('findLogicChains', () => {
  it('reads steps, multi-line text and transition labels from existing text fences', () => {
    expect(extractLogicChains(NOTE)).toEqual([
      {
        index: 0,
        section: '',
        steps: [{ text: 'Fact' }, { text: 'Problem\nsecond line' }, { text: 'Conclusion', via: 'because' }],
      },
    ]);
  });

  it('reports offsets that cover exactly the fence, with CRLF too', () => {
    for (const text of [NOTE, NOTE.replace(/\n/g, '\r\n')]) {
      const [block] = findLogicChains(text);
      const slice = text.slice(block.start, block.end);
      expect(slice.startsWith('```text')).toBe(true);
      expect(slice.endsWith('Conclusion\r\n```') || slice.endsWith('Conclusion\n```')).toBe(true);
    }
  });

  it('names the nearest heading and numbers chains in order', () => {
    const chain = `${F}\na\n↓\nb\n↓\nc\n${F}`;
    const found = extractLogicChains(`## One\n\n${chain}\n\n### Two\n\n${chain}\n`);
    expect(found.map((c) => [c.index, c.section])).toEqual([[0, 'One'], [1, 'Two']]);
  });

  it.each([
    ['two steps without the explicit label', `${F}text\na\n↓\nb\n${F}`],
    ['a box drawing', `${F}text\n┌──┐\n↓\nb\n↓\nc\n${F}`],
    ['a code language', `${F}python\na\n↓\nb\n↓\nc\n${F}`],
    ['an empty step', `${F}text\na\n↓\n↓\nb\n↓\nc\n${F}`],
    ['a trailing arrow', `${F}text\na\n↓\nb\n↓\nc\n↓\n${F}`],
    ['an unclosed fence', `${F}text\na\n↓\nb\n↓\nc`],
    ['a chain shown inside a longer fence', `${F}${F}\n${F}text\na\n↓\nb\n↓\nc\n${F}\n${F}${F}x`],
  ])('ignores %s', (_name, text) => {
    expect(extractLogicChains(text)).toEqual([]);
  });

  it('accepts two steps when the fence is labeled logic-chain', () => {
    expect(extractLogicChains(`${F}logic-chain\na\n↓\nb\n${F}`)[0].steps).toHaveLength(2);
  });
});

describe('normalizeLogicChainSteps', () => {
  it('trims steps and drops a label before the first one', () => {
    expect(
      normalizeLogicChainSteps([{ text: ' a ', via: 'x' }, { text: 'b\r\nc', via: ' so  that ' }]),
    ).toEqual([{ text: 'a' }, { text: 'b\nc', via: 'so that' }]);
  });

  it.each([
    ['not an array', 'a'],
    ['one step', [{ text: 'a' }]],
    ['an empty step', [{ text: 'a' }, { text: ' ' }]],
    ['a fence inside a step', [{ text: 'a\n```\n# injected' }, { text: 'b' }]],
    ['an arrow line inside a step', [{ text: 'a\n↓\nx' }, { text: 'b' }]],
  ])('refuses %s', (_name, value) => {
    expect(statusOf(() => normalizeLogicChainSteps(value))).toBe(400);
  });
});

describe('applyLogicChainChange', () => {
  const steps = [{ text: 'New' }, { text: 'Chain', via: 'then' }];
  const fence = serializeLogicChain(steps);

  it('replaces one chain and leaves every other byte alone', () => {
    const [block] = findLogicChains(NOTE);
    const [{ steps: baseSteps }] = extractLogicChains(NOTE);
    const out = applyLogicChainChange(NOTE, { index: 0, baseSteps, steps });
    expect(out).toBe(NOTE.slice(0, block.start) + fence + NOTE.slice(block.end));
    expect(extractLogicChains(out)[0].steps).toEqual(steps);
  });

  it('refuses an edit based on an outdated or missing chain', () => {
    const stale = [{ text: 'Old' }, { text: 'Steps' }];
    expect(statusOf(() => applyLogicChainChange(NOTE, { index: 0, baseSteps: stale, steps }))).toBe(409);
    expect(statusOf(() => applyLogicChainChange(NOTE, { index: 0, steps }))).toBe(409);
    expect(statusOf(() => applyLogicChainChange(NOTE, { index: 5, baseSteps: stale, steps }))).toBe(409);
  });

  it('adds a chain at the end of the chosen section, before its subheading', () => {
    const out = applyLogicChainChange(NOTE, { index: null, steps, section: 'Details' });
    expect(out).toBe(NOTE.replace('stay prose.\n\n', `stay prose.\n\n${fence}\n\n`));
    expect(statusOf(() => applyLogicChainChange(NOTE, { index: null, steps, section: 'Gone' }))).toBe(409);
  });

  it('adds a chain above the notes area by default, or at the end without one', () => {
    expect(applyLogicChainChange(NOTE, { index: null, steps })).toBe(
      NOTE.replace('Deep text.\n\n', `Deep text.\n\n${fence}\n\n`),
    );
    expect(applyLogicChainChange('# T\n\nText\n', { index: null, steps })).toBe(`# T\n\nText\n\n${fence}\n`);
  });

  it('keeps CRLF line endings', () => {
    const out = applyLogicChainChange(NOTE.replace(/\n/g, '\r\n'), { index: null, steps });
    expect(out.replace(/\r\n/g, '')).not.toContain('\n');
  });
});
