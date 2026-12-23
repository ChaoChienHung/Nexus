import { describe, expect, it } from 'vitest';
import { applyLogicChainChange, LogicChainError, parseLogicChain } from '../logicChain';
import { parseDocumentMarkdown, updateDocumentReviewStatus, updateNotesSection } from '../markdown';

const CHAIN = `logic_chain: |
  1. V(s) = E[R]: "quoted" # not a comment
  2. Three causes
     continued
     * one: a
     * two
       still two
  3. Conclusion
`;
const HEAD = `---
id: doc.demo
title: "Demo"   # keep this comment
`;
const TAIL = `status: seed
---

# Demo

1. An ordinary list
   * stays here

## 備註

My notes
`;
const NOTE = HEAD + CHAIN + TAIL;
const STEPS = [
  { text: 'V(s) = E[R]: "quoted" # not a comment' },
  { text: 'Three causes\ncontinued', points: ['one: a', 'two\nstill two'] },
  { text: 'Conclusion' },
];
const crlf = (s: string) => s.replace(/\n/g, '\r\n');

function statusOf(run: () => unknown): number | undefined {
  try {
    run();
  } catch (err) {
    if (err instanceof LogicChainError) return err.statusCode;
    throw err;
  }
  return undefined;
}

describe('reading the logic chain', () => {
  it.each([
    ['LF', NOTE],
    ['CRLF', crlf(NOTE)],
  ])('reads steps and parallel points from the frontmatter (%s)', (_name, raw) => {
    const doc = parseDocumentMarkdown(raw);
    expect(doc.logicChain).toEqual(STEPS);
    expect(doc.body).not.toContain('Three causes');
    expect(doc.body).toContain('An ordinary list');
  });

  it('is empty without the field and null when malformed', () => {
    expect(parseDocumentMarkdown(HEAD + TAIL).logicChain).toEqual([]);
    for (const bad of [['a', 'b'], '1. only one', 'intro\n1. a\n2. b', '1. a\n* b\n2. c', '1. a 2. b']) {
      expect(parseLogicChain(bad)).toBeNull();
    }
  });

  it('survives edits to review status and notes', () => {
    const raw = updateNotesSection(updateDocumentReviewStatus(NOTE, 'reviewed'), 'New notes');
    expect(raw).toContain(CHAIN);
  });
});

describe('applyLogicChainChange', () => {
  const steps = ['New: "x"', 'Causes\n- one\n\n*  two'];
  const block = 'logic_chain: |\n  1. New: "x"\n  2. Causes\n     * one\n     * two\n';

  it('replaces the chain in place, leaving every other byte alone', () => {
    expect(applyLogicChainChange(NOTE, { base: STEPS, steps })).toBe(HEAD + block + TAIL);
    expect(applyLogicChainChange(crlf(NOTE), { base: STEPS, steps })).toBe(crlf(HEAD + block + TAIL));
  });

  it('adds a chain at the end of the frontmatter, creating it if needed', () => {
    expect(applyLogicChainChange(HEAD + TAIL, { base: [], steps })).toBe(
      HEAD + TAIL.replace('---\n', `${block}---\n`),
    );
    expect(applyLogicChainChange('# T\n', { base: [], steps })).toBe(`---\n${block}---\n\n# T\n`);
  });

  it('writes back what it read', () => {
    const typed = STEPS.map((s) => [s.text, ...(s.points ?? []).map((p) => `* ${p}`)].join('\n'));
    const out = applyLogicChainChange(NOTE, { base: STEPS, steps: typed });
    expect(parseDocumentMarkdown(out).logicChain).toEqual(STEPS);
  });

  it('keeps text that looks like YAML or a list inside its step', () => {
    const odd = ['a\n---\n2. not a step\ntitle: hijack', '\u0000b\ttab', '10'];
    const doc = parseDocumentMarkdown(applyLogicChainChange(NOTE, { base: STEPS, steps: odd }));
    expect(doc.logicChain).toHaveLength(3);
    expect(doc.frontmatter.title).toBe('Demo');
  });

  it('refuses an outdated base and never overwrites a malformed chain', () => {
    expect(statusOf(() => applyLogicChainChange(NOTE, { base: [], steps }))).toBe(409);
    expect(statusOf(() => applyLogicChainChange(NOTE, { base: undefined, steps }))).toBe(409);
    const malformed = `${HEAD}logic_chain: draft idea\n${TAIL}`;
    expect(statusOf(() => applyLogicChainChange(malformed, { base: [], steps }))).toBe(409);
  });

  it.each([
    ['not an array', 'a'],
    ['one step', ['a']],
    ['an empty step', ['a', ' ']],
    ['points without a step text', ['a', '* b']],
    ['a non-string step', ['a', { text: 'b' }]],
  ])('refuses %s', (_name, bad) => {
    expect(statusOf(() => applyLogicChainChange(NOTE, { base: STEPS, steps: bad }))).toBe(400);
  });
});
