import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import type { QuickNote } from './types';

/** Vault folder for quick notes. It sits outside `wiki/`, so the Indexer never reads it. */
export const QUICK_NOTES_DIR = 'quick-notes';

const MAX_TITLE_LENGTH = 200;
const FRONTMATTER_RE = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)(?:\r?\n)?---[ \t]*(?:\r?\n|$)/;

export class QuickNoteError extends Error {
  constructor(
    readonly statusCode: 400 | 404 | 409,
    message: string,
  ) {
    super(message);
  }
}

export interface QuickNoteChanges {
  title?: unknown;
  content?: unknown;
  pinned?: unknown;
  /** Content the editor started from; a mismatch means the file changed elsewhere. */
  baseContent?: unknown;
}

function notePath(knowledgeDir: string, id: string): string {
  if (!id || id.startsWith('.') || /[/\\\x00-\x1f]/.test(id)) {
    throw new QuickNoteError(400, 'Invalid note id');
  }
  return path.join(knowledgeDir, QUICK_NOTES_DIR, `${id}.md`);
}

function cleanTitle(value: unknown): string {
  const title = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
  if (!title) throw new QuickNoteError(400, 'A note title is required');
  if (title.length > MAX_TITLE_LENGTH) throw new QuickNoteError(400, 'The note title is too long');
  return title;
}

function splitNote(raw: string): { frontmatter: string | null; content: string } {
  const match = raw.match(FRONTMATTER_RE);
  if (!match) return { frontmatter: null, content: raw };
  return {
    frontmatter: match[1],
    // One blank line separates the frontmatter from the content; it is not part of the note.
    content: raw.slice(match[0].length).replace(/^\r?\n/, ''),
  };
}

function toIso(value: unknown, fallback: Date): string {
  const date = value instanceof Date ? value : new Date(typeof value === 'string' ? value : NaN);
  return (Number.isNaN(date.getTime()) ? fallback : date).toISOString();
}

function parseNote(id: string, raw: string, stat: fs.Stats): QuickNote {
  const { frontmatter, content } = splitNote(raw);
  let data: Record<string, unknown> = {};
  if (frontmatter !== null) {
    try {
      data = matter(`---\n${frontmatter}\n---\n`, {}).data;
    } catch {
      // A file with broken YAML still opens: its name becomes the title.
    }
  }
  const title = data.title === undefined || data.title === null ? '' : String(data.title).trim();
  return {
    id,
    title: title || id,
    // Editors may add or drop the final line break, so it is not treated as content.
    content: content.replace(/\r\n/g, '\n').replace(/\n+$/, ''),
    pinned: data.pinned === true,
    created: toIso(data.created, stat.birthtimeMs > 0 ? stat.birthtime : stat.mtime),
    updated: toIso(data.updated, stat.mtime),
  };
}

function readNote(filePath: string, id: string): { raw: string; note: QuickNote } {
  if (!fs.existsSync(filePath)) throw new QuickNoteError(404, 'Note not found');
  const raw = fs.readFileSync(filePath, 'utf-8');
  return { raw, note: parseNote(id, raw, fs.statSync(filePath)) };
}

/** Replaces or appends single frontmatter fields and leaves every other line as it is. */
function setFrontmatterFields(frontmatter: string, fields: Record<string, string>): string {
  const lines = frontmatter ? frontmatter.split(/\r?\n/) : [];
  for (const [key, value] of Object.entries(fields)) {
    const start = lines.findIndex((line) => new RegExp(`^${key}[ \\t]*:`).test(line));
    if (start === -1) {
      lines.push(`${key}: ${value}`);
      continue;
    }
    let end = start + 1;
    while (end < lines.length && /^[ \t]+\S/.test(lines[end])) end += 1;
    lines.splice(start, end - start, `${key}: ${value}`);
  }
  return lines.join('\n');
}

function writeFileAtomic(filePath: string, text: string) {
  const temporaryPath = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(temporaryPath, text, 'utf-8');
  fs.renameSync(temporaryPath, filePath);
}

export function listQuickNotes(knowledgeDir: string): QuickNote[] {
  const dir = path.join(knowledgeDir, QUICK_NOTES_DIR);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md') && !entry.name.startsWith('.'))
    .map((entry) => readNote(path.join(dir, entry.name), entry.name.slice(0, -3)).note);
}

export function createQuickNote(knowledgeDir: string, input: QuickNoteChanges): QuickNote {
  const title = cleanTitle(input.title);
  const content = typeof input.content === 'string' ? input.content : '';
  const now = new Date().toISOString();
  const id = `${now.slice(0, 19).replace(/[-:]/g, '').replace('T', '-')}-${randomBytes(3).toString('hex')}`;
  const filePath = notePath(knowledgeDir, id);
  const frontmatter = setFrontmatterFields('', {
    title: JSON.stringify(title),
    pinned: String(input.pinned === true),
    created: now,
    updated: now,
  });
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  writeFileAtomic(filePath, `---\n${frontmatter}\n---\n\n${content.replace(/\n+$/, '')}\n`);
  return readNote(filePath, id).note;
}

export function updateQuickNote(
  knowledgeDir: string,
  id: string,
  changes: QuickNoteChanges,
): QuickNote {
  const filePath = notePath(knowledgeDir, id);
  const { raw, note } = readNote(filePath, id);
  const parts = splitNote(raw);
  const fields: Record<string, string> = {};
  let content = parts.content;

  if (changes.title !== undefined) {
    const title = cleanTitle(changes.title);
    if (title !== note.title) fields.title = JSON.stringify(title);
  }
  if (typeof changes.pinned === 'boolean' && changes.pinned !== note.pinned) {
    fields.pinned = String(changes.pinned);
  }
  if (typeof changes.content === 'string') {
    if (typeof changes.baseContent === 'string' && changes.baseContent !== note.content) {
      throw new QuickNoteError(409, 'This note was changed elsewhere');
    }
    const next = changes.content.replace(/\r\n/g, '\n').replace(/\n+$/, '');
    if (next !== note.content) content = `${next}\n`;
  }

  const contentChanged = content !== parts.content;
  if (!contentChanged && Object.keys(fields).length === 0) return note;
  // Pinning only reorders the list; it is not an edit.
  if (contentChanged || fields.title) fields.updated = new Date().toISOString();

  const text = `---\n${setFrontmatterFields(parts.frontmatter ?? '', fields)}\n---\n\n${content}`;
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  writeFileAtomic(filePath, text.replace(/\r?\n/g, eol));
  return readNote(filePath, id).note;
}

export function deleteQuickNote(knowledgeDir: string, id: string): void {
  const filePath = notePath(knowledgeDir, id);
  if (!fs.existsSync(filePath)) throw new QuickNoteError(404, 'Note not found');
  fs.unlinkSync(filePath);
}
