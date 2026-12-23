import type { IndexedDocument } from './types';

/** One set of rules for the note library and the query CLI, so both return the same notes. */
export interface DocumentFilter {
  /** A note must carry every listed tag. */
  tags?: string[];
  /** A note must explain or mention every listed concept. */
  concepts?: string[];
  review?: IndexedDocument['review'];
  /** Inclusive `YYYY-MM-DD`. */
  updatedSince?: string;
}

export type DocumentSort = 'updated' | 'created' | 'title';

export function filterDocuments(
  documents: IndexedDocument[],
  filter: DocumentFilter,
): IndexedDocument[] {
  const { tags = [], concepts = [], review, updatedSince } = filter;
  return documents.filter(
    (d) =>
      tags.every((t) => d.tags.includes(t)) &&
      concepts.every((c) => d.concepts.includes(c) || d.mentionedConcepts.includes(c)) &&
      (!review || d.review === review) &&
      (!updatedSince || (d.updated ?? '') >= updatedSince),
  );
}

/** Newest first for dates; ties and titles sort alphabetically. */
export function sortDocuments(documents: IndexedDocument[], by: DocumentSort): IndexedDocument[] {
  return [...documents].sort((a, b) => {
    const byDate = by === 'title' ? 0 : (b[by] ?? '').localeCompare(a[by] ?? '');
    return byDate || a.title.localeCompare(b.title, 'zh-Hant');
  });
}
