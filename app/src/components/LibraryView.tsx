import { useMemo } from 'react';
import { Search } from 'lucide-react';
import { filterDocuments, sortDocuments, type DocumentSort } from '../../server/docFilter';
import type { IndexedDocument, OntologyConcept, TagDefinition } from '../../server/types';
import { UI_COPY, type UiLang } from '../i18n';

export interface LibraryState {
  query: string;
  tags: string[];
  freshOnly: boolean;
  sort: DocumentSort;
}

export const EMPTY_LIBRARY_STATE: LibraryState = {
  query: '',
  tags: [],
  freshOnly: false,
  sort: 'updated',
};

interface LibraryViewProps {
  documents: IndexedDocument[];
  tags: TagDefinition[];
  tagLabels: Map<string, string>;
  conceptsMap: Map<string, OntologyConcept>;
  lang: UiLang;
  /** Owned by App, so opening a note and coming back keeps the filters. */
  state: LibraryState;
  onChangeState: (next: LibraryState) => void;
  onOpenDoc: (docId: string) => void;
}

export function LibraryView({
  documents,
  tags,
  tagLabels,
  conceptsMap,
  lang,
  state,
  onChangeState,
  onOpenDoc,
}: LibraryViewProps) {
  const t = UI_COPY[lang];
  const update = (change: Partial<LibraryState>) => onChangeState({ ...state, ...change });

  const searchText = useMemo(
    () =>
      new Map(
        documents.map((d) => {
          const concepts = d.concepts.flatMap((id) => {
            const c = conceptsMap.get(id);
            return c ? [c.labels.en, c.labels['zh-Hant'], ...(c.aliases ?? [])] : [];
          });
          return [d.id, [d.title, d.summary, ...concepts].join(' ').toLowerCase()];
        }),
      ),
    [documents, conceptsMap],
  );

  const results = useMemo(() => {
    const words = state.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matches = filterDocuments(documents, {
      tags: state.tags,
      review: state.freshOnly ? 'fresh' : undefined,
    }).filter((d) => words.every((w) => searchText.get(d.id)?.includes(w)));
    return sortDocuments(matches, state.sort);
  }, [documents, searchText, state]);

  // Counts follow the current results, so a tag shows what adding it would leave
  const tagCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of results) {
      for (const tag of d.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
    return counts;
  }, [results]);

  const filtering = state.query.trim() !== '' || state.tags.length > 0 || state.freshOnly;

  function toggleTag(tag: string) {
    update({
      tags: state.tags.includes(tag)
        ? state.tags.filter((x) => x !== tag)
        : [...state.tags, tag],
    });
  }

  return (
    <main className="main-pane">
      <div className="ontology-view">
        <div className="ontology-header">
          <div>
            <h1 className="ontology-title">{t.library}</h1>
            <p className="ontology-sub" aria-live="polite">
              {filtering
                ? t.libraryFilteredCount(results.length, documents.length)
                : t.docsCount(documents.length)}
            </p>
          </div>
          <div className="ontology-search">
            <Search size={16} style={{ color: 'var(--text-muted)' }} />
            <input
              aria-label={t.librarySearch}
              placeholder={t.librarySearch}
              value={state.query}
              onChange={(e) => update({ query: e.target.value })}
            />
          </div>
        </div>

        {tags.length > 0 && (
          <div className="library-tags" role="group" aria-label={t.tags}>
            {tags.map((tag) => {
              const selected = state.tags.includes(tag.id);
              const count = tagCounts.get(tag.id) ?? 0;
              return (
                <button
                  key={tag.id}
                  type="button"
                  className={`library-tag ${selected ? 'active' : ''}`}
                  aria-pressed={selected}
                  disabled={!selected && count === 0}
                  title={tag.description}
                  onClick={() => toggleTag(tag.id)}
                >
                  {tagLabels.get(tag.id) ?? tag.id}
                  <span className="library-tag-count">{count}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="library-controls">
          <div className="sidebar-filter-pills">
            {[false, true].map((fresh) => (
              <button
                key={String(fresh)}
                type="button"
                className={`sidebar-filter-btn ${state.freshOnly === fresh ? 'active' : ''}`}
                aria-pressed={state.freshOnly === fresh}
                onClick={() => update({ freshOnly: fresh })}
              >
                {fresh ? t.filterFresh : t.filterAll}
              </button>
            ))}
            {filtering && (
              <button
                type="button"
                className="sidebar-filter-btn library-clear"
                onClick={() => onChangeState({ ...EMPTY_LIBRARY_STATE, sort: state.sort })}
              >
                {t.libraryClear}
              </button>
            )}
          </div>
          <div className="sidebar-filter-pills" role="group" aria-label={t.librarySort}>
            {(['updated', 'created', 'title'] as const).map((sort) => (
              <button
                key={sort}
                type="button"
                className={`sidebar-filter-btn ${state.sort === sort ? 'active' : ''}`}
                aria-pressed={state.sort === sort}
                onClick={() => update({ sort })}
              >
                {t.librarySortLabel[sort]}
              </button>
            ))}
          </div>
        </div>

        {results.length === 0 ? (
          <p className="library-empty">{t.libraryEmpty}</p>
        ) : (
          <ul className="library-list">
            {results.map((d) => (
              <li key={d.id}>
                <button type="button" className="library-row" onClick={() => onOpenDoc(d.id)}>
                  <span className="library-row-title">
                    <span>{d.title}</span>
                    <span
                      className={`tree-review-dot ${d.review === 'reviewed' ? 'reviewed' : ''}`}
                      role="img"
                      title={d.review === 'reviewed' ? t.reviewReviewed : t.reviewFresh}
                      aria-label={d.review === 'reviewed' ? t.reviewReviewed : t.reviewFresh}
                    />
                  </span>
                  {d.summary && <span className="library-row-summary">{d.summary}</span>}
                  <span className="library-row-meta">
                    {d.frontmatter.type && (
                      <span className={`doc-type ${d.frontmatter.type}`}>
                        {d.frontmatter.type === 'synthesis' ? t.synthesisNode : t.sourceNode}
                      </span>
                    )}
                    {d.tags.map((tag) => (
                      <span key={tag}>{tagLabels.get(tag) ?? tag}</span>
                    ))}
                    <span>{state.sort === 'created' ? d.created : d.updated}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
