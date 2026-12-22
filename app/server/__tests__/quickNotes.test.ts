import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildNexusIndex } from '../indexer';
import {
  createQuickNote,
  deleteQuickNote,
  listQuickNotes,
  QUICK_NOTES_DIR,
  updateQuickNote,
} from '../quickNotes';

let vault: string;
const fileOf = (id: string) => path.join(vault, QUICK_NOTES_DIR, `${id}.md`);
const put = (id: string, raw: string) => {
  fs.mkdirSync(path.join(vault, QUICK_NOTES_DIR), { recursive: true });
  fs.writeFileSync(fileOf(id), raw);
};

beforeEach(() => {
  vault = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-quick-notes-'));
});
afterEach(() => fs.rmSync(vault, { recursive: true, force: true }));

describe('quick notes', () => {
  it('lists nothing and creates no folder before the first note', () => {
    expect(listQuickNotes(vault)).toEqual([]);
    expect(fs.existsSync(path.join(vault, QUICK_NOTES_DIR))).toBe(false);
  });

  it('round-trips Markdown, LaTeX and awkward titles', () => {
    const title = '損失: "L" # \\nabla --- yes';
    const content = '---\n\n$$\n\\nabla L\n$$\n\n- [ ] 讀 [[doc.a]]\n\n---';
    const note = createQuickNote(vault, { title, content, pinned: true });
    expect(listQuickNotes(vault)).toEqual([note]);
    expect(note).toMatchObject({ title, content, pinned: true });
  });

  it('stays out of the wiki index', () => {
    createQuickNote(vault, { title: 'Loose', content: 'text' });
    expect(buildNexusIndex(vault).documents).toEqual([]);
  });

  it('keeps unknown frontmatter, content bytes and line endings when only pinning', () => {
    put('mine', '---\r\ntags: [a,  b] # keep\r\ntitle: Mine\r\n---\r\n\r\nOne  \r\n\r\nTwo\r\n\r\n');
    const before = listQuickNotes(vault)[0];
    const after = updateQuickNote(vault, 'mine', { pinned: true });
    expect(fs.readFileSync(fileOf('mine'), 'utf-8')).toBe(
      '---\r\ntags: [a,  b] # keep\r\ntitle: Mine\r\npinned: true\r\n---\r\n\r\nOne  \r\n\r\nTwo\r\n\r\n',
    );
    expect(after.content).toBe(before.content);
  });

  it('replaces a multi-line title without leaving its old lines behind', () => {
    put('folded', '---\ntitle: >-\n  Long\n  title\ntags: x\n---\n\nBody\n');
    expect(updateQuickNote(vault, 'folded', { title: 'Short' }).title).toBe('Short');
    expect(fs.readFileSync(fileOf('folded'), 'utf-8')).toMatch(/^---\ntitle: "Short"\ntags: x\nupdated: /);
  });

  it('opens plain files and files with broken frontmatter, named after the file', () => {
    put('plain', '# Hello\n');
    put('broken', '---\ntitle: [oops\n---\n\nStill here\n');
    const notes = Object.fromEntries(listQuickNotes(vault).map((n) => [n.id, n]));
    expect(notes.plain).toMatchObject({ title: 'plain', content: '# Hello' });
    expect(notes.broken).toMatchObject({ title: 'broken', content: 'Still here' });
  });

  it('does not write when nothing changed', () => {
    const note = createQuickNote(vault, { title: 'Same', content: 'text' });
    const raw = fs.readFileSync(fileOf(note.id), 'utf-8');
    expect(updateQuickNote(vault, note.id, { title: 'Same', content: 'text' })).toEqual(note);
    expect(fs.readFileSync(fileOf(note.id), 'utf-8')).toBe(raw);
  });

  it('refuses to overwrite content that changed elsewhere', () => {
    const note = createQuickNote(vault, { title: 'Shared', content: 'v1' });
    updateQuickNote(vault, note.id, { content: 'v2', baseContent: 'v1' });
    expect(() => updateQuickNote(vault, note.id, { content: 'v3', baseContent: 'v1' })).toThrow(
      expect.objectContaining({ statusCode: 409 }),
    );
    expect(listQuickNotes(vault)[0].content).toBe('v2');
  });

  it('rejects empty titles, unknown notes and ids that leave the folder', () => {
    fs.writeFileSync(path.join(vault, 'outside.md'), 'secret');
    expect(() => createQuickNote(vault, { title: '  ' })).toThrow('title');
    expect(() => updateQuickNote(vault, 'missing', { pinned: true })).toThrow('not found');
    for (const id of ['../outside', '..\\outside', '.hidden', '']) {
      expect(() => deleteQuickNote(vault, id)).toThrow('Invalid');
    }
    expect(fs.existsSync(path.join(vault, 'outside.md'))).toBe(true);
  });

  it('deletes only the chosen note', () => {
    const a = createQuickNote(vault, { title: 'A' });
    const b = createQuickNote(vault, { title: 'B' });
    deleteQuickNote(vault, a.id);
    expect(listQuickNotes(vault).map((n) => n.id)).toEqual([b.id]);
  });
});
