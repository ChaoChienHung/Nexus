import matter from 'gray-matter';
import type { LogicChainStep } from './types';

/**
 * A note has at most one logic chain, a numbered list in its frontmatter:
 *
 *     logic_chain: |
 *       1. First step
 *       2. Second step
 *          * parallel cause or option
 *          * another one
 *       3. Conclusion
 */

const KEY_RE = /^logic_chain[ \t]*:/;
const STEP_RE = /^\d+\.[ \t]+(\S.*)$/;
const POINT_RE = /^[ \t]+[*-][ \t]+(\S.*)$/;
const FRONTMATTER_RE = /^(\uFEFF?---\r?\n)([\s\S]*?)(\r?\n---(?:\r?\n|$))/;
/** YAML refuses these, so writing one would make the note unreadable. */
// eslint-disable-next-line no-control-regex
const CONTROL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\uFFFE\uFFFF]/g;

export class LogicChainError extends Error {
  constructor(
    readonly statusCode: 400 | 409,
    message: string,
  ) {
    super(message);
  }
}

/** Reads the `logic_chain` value: `[]` when there is none, `null` when it is malformed. */
export function parseLogicChain(value: unknown): LogicChainStep[] | null {
  if (value === undefined || value === null || value === '') return [];
  if (typeof value !== 'string') return null;

  const steps: LogicChainStep[] = [];
  for (const line of value.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const step = line.match(STEP_RE);
    if (step) {
      steps.push({ text: step[1].trimEnd() });
      continue;
    }
    const current = steps[steps.length - 1];
    if (!current || !/^[ \t]/.test(line)) return null;
    const point = line.match(POINT_RE);
    if (point) {
      (current.points ??= []).push(point[1].trimEnd());
    } else if (current.points) {
      current.points[current.points.length - 1] += `\n${line.trim()}`;
    } else {
      current.text += `\n${line.trim()}`;
    }
  }
  return steps.length >= 2 ? steps : null;
}

/** `steps` are the texts as typed, in which a line starting with `*` is a parallel point. */
function serialize(steps: string[]): string {
  return steps
    .map((text, i) => {
      const [first, ...rest] = text.split('\n');
      const marker = `${i + 1}. `;
      const indent = ' '.repeat(marker.length);
      return [`  ${marker}${first}`, ...rest.map((l) => `  ${indent}${l}`)].join('\n');
    })
    .join('\n');
}

/** Validates untrusted input and returns the lines to store under `logic_chain`. */
function normalizeSteps(steps: unknown): string[] {
  if (!Array.isArray(steps)) throw new LogicChainError(400, 'steps must be an array');
  const clean = steps.map((step) =>
    typeof step === 'string'
      ? step
          .replace(/\r\n?/g, '\n')
          .replace(CONTROL_RE, '')
          .split('\n')
          .map((l) => l.trim().replace(/^[*-][ \t]+/, '* '))
          .filter(Boolean)
          .join('\n')
      : '',
  );
  if (clean.length < 2) throw new LogicChainError(400, 'A logic chain needs at least two steps');
  if (clean.some((s) => !s || /^\*(?: |$)/.test(s))) {
    throw new LogicChainError(400, 'Every step needs a line of text before its * points');
  }
  return clean;
}

export interface LogicChainChange {
  /** The chain the editor started from (`[]` for none); a mismatch means the note changed. */
  base: unknown;
  steps: unknown;
}

/** Adds or replaces the chain, leaving the rest of the file untouched. */
export function applyLogicChainChange(raw: string, change: LogicChainChange): string {
  const steps = normalizeSteps(change.steps);
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const current = parseLogicChain(matter(raw).data.logic_chain);
  if (current === null || JSON.stringify(current) !== JSON.stringify(change.base)) {
    throw new LogicChainError(409, 'The note changed since this logic chain was opened');
  }

  const block = ['logic_chain: |', ...serialize(steps).split('\n')];
  const fm = raw.match(FRONTMATTER_RE);
  let next: string;
  if (!fm) {
    next = ['---', ...block, '---', '', raw].join(eol);
  } else {
    const lines = fm[2].split(/\r?\n/);
    const start = lines.findIndex((l) => KEY_RE.test(l));
    if (start === -1) {
      lines.push(...block);
    } else {
      let end = start + 1;
      while (end < lines.length && (!lines[end].trim() || /^[ \t]/.test(lines[end]))) end++;
      while (!lines[end - 1].trim()) end--;
      lines.splice(start, end - start, ...block);
    }
    next = `${fm[1]}${lines.join(eol)}${fm[3]}${raw.slice(fm[0].length)}`;
  }

  if (parseLogicChain(matter(next).data.logic_chain)?.length !== steps.length) {
    throw new LogicChainError(400, 'This logic chain cannot be stored in the frontmatter');
  }
  return next;
}
