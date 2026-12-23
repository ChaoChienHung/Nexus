import type { LogicChain, LogicChainStep } from './types';

/**
 * Logic chains are fenced blocks in the note itself: one step per paragraph, separated by a line
 * holding only `↓` (optionally followed by a short label for that transition). Shared by the
 * Indexer, the writer and the Reader, so all three number the chains the same way.
 */

export const LOGIC_CHAIN_FENCE = 'logic-chain';

/** Unlabeled and `text` fences count too: notes written before this feature already use them. */
const PLAIN_FENCES = new Set(['', 'text', 'txt', 'plaintext']);
const ARROW_LINE_RE = /^[ \t]*(?:↓|⬇\uFE0F?)[ \t]*(.*?)[ \t]*$/;
const BOX_DRAWING_RE = /[\u2500-\u257F]/;
const FENCE_OPEN_RE = /^(`{3,}|~{3,})[ \t]*([^`]*?)[ \t]*$/;

export interface LogicChainBlock extends LogicChain {
  /** Offsets of the whole fence (without its final line break) in the parsed text. */
  start: number;
  end: number;
}

export class LogicChainError extends Error {
  constructor(
    readonly statusCode: 400 | 404 | 409,
    message: string,
  ) {
    super(message);
  }
}

function parseSteps(lines: string[]): LogicChainStep[] | null {
  const steps: LogicChainStep[] = [];
  let buffer: string[] = [];
  let via = '';

  const flush = (): boolean => {
    const text = dedent(buffer);
    buffer = [];
    if (!text) return false;
    steps.push(via ? { text, via } : { text });
    return true;
  };

  for (const line of lines) {
    const arrow = line.match(ARROW_LINE_RE);
    if (!arrow) {
      buffer.push(line);
      continue;
    }
    if (!flush()) return null;
    via = arrow[1];
  }
  return flush() ? steps : null;
}

function dedent(lines: string[]): string {
  const filled = lines.filter((l) => l.trim());
  if (filled.length === 0) return '';
  const indent = Math.min(...filled.map((l) => l.length - l.trimStart().length));
  return lines
    .map((l) => l.slice(indent).trimEnd())
    .join('\n')
    .replace(/^\n+|\n+$/g, '');
}

/** Finds every logic chain in Markdown, in document order. */
export function findLogicChains(markdown: string): LogicChainBlock[] {
  const blocks: LogicChainBlock[] = [];
  let heading = '';
  let fence: { mark: string; info: string; start: number; lines: string[] } | null = null;
  let offset = 0;

  for (const rawLine of markdown.split('\n')) {
    const line = rawLine.replace(/\r$/, '');
    const lineStart = offset;
    offset += rawLine.length + 1;

    if (fence) {
      const closing = line.match(/^ {0,3}(`{3,}|~{3,})[ \t]*$/);
      if (!closing || closing[1][0] !== fence.mark[0] || closing[1].length < fence.mark.length) {
        fence.lines.push(line);
        continue;
      }
      const explicit = fence.info === LOGIC_CHAIN_FENCE;
      const body = fence.lines.join('\n');
      if (explicit || (PLAIN_FENCES.has(fence.info) && !BOX_DRAWING_RE.test(body))) {
        const steps = parseSteps(fence.lines);
        if (steps && steps.length >= (explicit ? 2 : 3)) {
          blocks.push({
            index: blocks.length,
            section: heading,
            steps,
            start: fence.start,
            end: lineStart + line.length,
          });
        }
      }
      fence = null;
      continue;
    }

    const open = line.match(FENCE_OPEN_RE);
    if (open) {
      fence = { mark: open[1], info: open[2].toLowerCase(), start: lineStart, lines: [] };
      continue;
    }
    const headingMatch = line.match(/^#{2,4}[ \t]+(.+?)[ \t]*#*$/);
    if (headingMatch) heading = headingMatch[1].trim();
  }

  return blocks;
}

export function extractLogicChains(markdown: string): LogicChain[] {
  return findLogicChains(markdown).map(({ index, section, steps }) => ({ index, section, steps }));
}

/** Validates untrusted steps; anything that would not read back as the same chain is refused. */
export function normalizeLogicChainSteps(value: unknown): LogicChainStep[] {
  if (!Array.isArray(value)) throw new LogicChainError(400, 'steps must be an array');
  const steps = value.map((item): LogicChainStep => {
    const raw = (item ?? {}) as { text?: unknown; via?: unknown };
    const text = typeof raw.text === 'string' ? dedent(raw.text.replace(/\r\n?/g, '\n').split('\n')) : '';
    const via = typeof raw.via === 'string' ? raw.via.replace(/\s+/g, ' ').trim() : '';
    if (!text) throw new LogicChainError(400, 'Every step needs text');
    return via ? { text, via } : { text };
  });
  if (steps.length < 2) throw new LogicChainError(400, 'A logic chain needs at least two steps');
  delete steps[0].via;

  const readBack = extractLogicChains(serializeLogicChain(steps));
  if (readBack.length !== 1 || !sameSteps(readBack[0].steps, steps)) {
    throw new LogicChainError(400, 'A step cannot contain a ``` fence or a line starting with ↓');
  }
  return steps;
}

export function serializeLogicChain(steps: LogicChainStep[]): string {
  const body = steps
    .map((s, i) => (i === 0 ? s.text : `        ↓${s.via ? ` ${s.via}` : ''}\n${s.text}`))
    .join('\n');
  return `\`\`\`${LOGIC_CHAIN_FENCE}\n${body}\n\`\`\``;
}

export function sameSteps(a: LogicChainStep[], b: LogicChainStep[]): boolean {
  return (
    a.length === b.length &&
    a.every((s, i) => s.text === b[i].text && (s.via ?? '') === (b[i].via ?? ''))
  );
}

function bodyOffset(raw: string): number {
  const match = raw.match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/);
  return match ? match[0].length : 0;
}

export interface LogicChainChange {
  /** Chain to replace; `null` adds a new one. */
  index: number | null;
  /** Steps the editor started from; a mismatch means the note changed elsewhere. */
  baseSteps?: LogicChainStep[];
  steps: LogicChainStep[];
  /** For a new chain: heading whose section it is appended to; empty = end of the main body. */
  section?: string;
}

/** Replaces or inserts one chain, leaving every other byte of the note untouched. */
export function applyLogicChainChange(raw: string, change: LogicChainChange): string {
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const fence = serializeLogicChain(change.steps).split('\n').join(eol);
  const base = bodyOffset(raw);
  const body = raw.slice(base);

  if (change.index !== null) {
    const block = findLogicChains(body)[change.index];
    if (!block || !change.baseSteps || !sameSteps(block.steps, change.baseSteps)) {
      throw new LogicChainError(409, 'The note changed since this logic chain was opened');
    }
    return raw.slice(0, base + block.start) + fence + raw.slice(base + block.end);
  }

  const at = base + insertionOffset(body, change.section?.trim() ?? '');
  const before = raw.slice(0, at).replace(/\s+$/, '');
  const after = raw.slice(at).replace(/^\s+/, '');
  const tail = after ? `${eol}${eol}${after}` : eol;
  return `${before}${eol}${eol}${fence}${tail}`;
}

/** End of the section's own text (before its first subheading), or the end of the main body. */
function insertionOffset(body: string, section: string): number {
  const headings: Array<{ text: string; level: number; offset: number }> = [];
  let mark = '';
  let offset = 0;
  for (const rawLine of body.split('\n')) {
    const line = rawLine.replace(/\r$/, '');
    const fence = line.match(/^ {0,3}(`{3,}|~{3,})/);
    if (mark) {
      if (fence && fence[1][0] === mark[0] && fence[1].length >= mark.length) mark = '';
    } else if (fence) {
      mark = fence[1];
    } else {
      const heading = line.match(/^(#{1,6})[ \t]+(.+?)[ \t]*#*$/);
      if (heading) headings.push({ text: heading[2].trim(), level: heading[1].length, offset });
    }
    offset += rawLine.length + 1;
  }

  if (section) {
    const i = headings.findIndex((h) => h.level > 1 && h.text === section);
    if (i === -1) throw new LogicChainError(409, `Section not found: ${section}`);
    return headings[i + 1]?.offset ?? body.length;
  }
  // The notes area is the reader's own space, so a new chain goes above it.
  const notes = headings.find((h) => h.level === 2 && /^(備註|Notes)$/.test(h.text));
  return notes?.offset ?? body.length;
}
