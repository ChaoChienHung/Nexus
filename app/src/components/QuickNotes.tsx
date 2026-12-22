import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, NotebookPen, Pencil, Pin, Plus, Search, Trash2, X } from 'lucide-react';
import type { IndexedDocument, OntologyConcept, QuickNote } from '../../server/types';
import {
  createQuickNote,
  deleteQuickNote,
  fetchQuickNotes,
  QuickNoteRequestError,
  updateQuickNote,
} from '../api';
import { getConceptLabel, UI_COPY, type UiLang } from '../i18n';
import { quickNotePreview, renderQuickNote } from '../quickNoteMarkdown';

const NEW_NOTE = 'new';

interface Draft {
  title: string;
  content: string;
  pinned: boolean;
  baseTitle: string;
  baseContent: string;
}

type Drafts = Record<string, Draft | undefined>;

interface QuickNotesProps {
  open: boolean;
  lang: UiLang;
  /** Reloads the notes when it changes. */
  activeVaultPath: string;
  conceptsMap: Map<string, OntologyConcept>;
  docsMap: Map<string, IndexedDocument>;
  onClose: () => void;
  onSelectDoc: (docId: string, section?: string) => void;
  onInspectConcept: (conceptId: string) => void;
}

const isDirty = (draft: Draft | undefined) =>
  !!draft && (draft.title !== draft.baseTitle || draft.content !== draft.baseContent);

const sortNotes = (notes: QuickNote[]) =>
  [...notes].sort(
    (a, b) =>
      Number(b.pinned) - Number(a.pinned) ||
      b.updated.localeCompare(a.updated) ||
      b.id.localeCompare(a.id),
  );

/**
 * Quick notes over the current view. It stays mounted while closed, so unsaved drafts survive
 * closing the window, changing views, and switching vaults (drafts are kept per vault).
 */
export function QuickNotes({
  open,
  lang,
  activeVaultPath,
  conceptsMap,
  docsMap,
  onClose,
  onSelectDoc,
  onInspectConcept,
}: QuickNotesProps) {
  const t = UI_COPY[lang];
  const [vaultPath, setVaultPath] = useState<string | null>(null);
  const [notes, setNotes] = useState<QuickNote[]>([]);
  const [draftsByVault, setDraftsByVault] = useState<Record<string, Drafts>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const requestSeq = useRef(0);

  const drafts: Drafts = (vaultPath !== null && draftsByVault[vaultPath]) || {};
  const setDraft = (id: string, draft: Draft | undefined) => {
    if (vaultPath === null) return;
    setDraftsByVault((all) => ({ ...all, [vaultPath]: { ...all[vaultPath], [id]: draft } }));
  };

  const describeError = useCallback(
    (err: unknown) => {
      if (err instanceof QuickNoteRequestError && err.code === 'vault') return t.quickNotesVaultChanged;
      if (err instanceof QuickNoteRequestError && err.code === 'conflict') return t.quickNotesConflict;
      return err instanceof Error ? err.message : String(err);
    },
    [t],
  );

  // Reload on every opening: notes are plain files that other tools may edit.
  useEffect(() => {
    if (!open) return;
    const seq = ++requestSeq.current;
    fetchQuickNotes()
      .then((result) => {
        if (seq !== requestSeq.current) return;
        setVaultPath(result.vaultPath);
        setNotes(sortNotes(result.notes));
        setError(null);
      })
      .catch((err) => {
        if (seq === requestSeq.current) setError(describeError(err));
      });
  }, [open, activeVaultPath, describeError]);

  const hasUnsaved = Object.values(draftsByVault).some((group) => Object.values(group).some(isDirty));
  useEffect(() => {
    if (!hasUnsaved) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasUnsaved]);

  // Move focus into the window, and back to where it was afterwards.
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement;
    panelRef.current?.focus();
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [open]);

  const selectionExists =
    selectedId !== null && (!!drafts[selectedId] || notes.some((note) => note.id === selectedId));
  const activeId = selectionExists ? selectedId : (notes[0]?.id ?? (drafts[NEW_NOTE] ? NEW_NOTE : null));
  const draft = activeId === null ? undefined : drafts[activeId];
  const note = notes.find((n) => n.id === activeId) ?? null;
  const pinned = note?.pinned ?? draft?.pinned ?? false;

  const visibleNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? notes.filter((n) => `${n.title}\n${n.content}`.toLowerCase().includes(q)) : notes;
  }, [notes, query]);

  const html = useMemo(() => {
    if (!open || !note || draft) return '';
    return renderQuickNote(note.content, {
      labelFor: (id) => {
        const concept = conceptsMap.get(id);
        return concept ? getConceptLabel(concept, lang) : docsMap.get(id)?.title;
      },
    });
  }, [open, note, draft, conceptsMap, docsMap, lang]);

  if (!open) return null;

  function select(id: string) {
    if (activeId !== null && activeId !== id && draft && !isDirty(draft)) setDraft(activeId, undefined);
    setSelectedId(id);
    setDetailOpen(true);
    setConfirmingDelete(false);
    setError(null);
  }

  function startNew() {
    select(NEW_NOTE);
    // Resume an unfinished new note instead of overwriting it.
    if (!drafts[NEW_NOTE]) {
      setDraft(NEW_NOTE, { title: '', content: '', pinned: false, baseTitle: '', baseContent: '' });
    }
  }

  function startEditing(target: QuickNote) {
    setSelectedId(target.id);
    setError(null);
    setDraft(target.id, {
      title: target.title,
      content: target.content,
      pinned: target.pinned,
      baseTitle: target.title,
      baseContent: target.content,
    });
  }

  function discard(id: string) {
    setDraft(id, undefined);
    setError(null);
    if (id === NEW_NOTE) setDetailOpen(false);
  }

  async function run(action: (vault: string) => Promise<void>) {
    if (busy || vaultPath === null) return;
    setBusy(true);
    setError(null);
    try {
      await action(vaultPath);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  }

  const replaceNote = (next: QuickNote) =>
    setNotes((all) => sortNotes([next, ...all.filter((n) => n.id !== next.id)]));

  function save() {
    if (!draft || activeId === null || !isDirty(draft)) return;
    if (!draft.title.trim()) {
      setError(t.quickNotesTitleRequired);
      return;
    }
    void run(async (vault) => {
      const { title, content, baseContent } = draft;
      const saved =
        activeId === NEW_NOTE
          ? await createQuickNote(vault, { title, content, pinned: draft.pinned })
          : await updateQuickNote(vault, activeId, { title, content, baseContent });
      replaceNote(saved);
      setDraft(activeId, undefined);
      setSelectedId((current) => (current === null || current === activeId ? saved.id : current));
    });
  }

  function togglePin() {
    if (!note) {
      if (draft) setDraft(NEW_NOTE, { ...draft, pinned: !draft.pinned });
      return;
    }
    // Select it explicitly so the same note stays open when pinning reorders the list.
    setSelectedId(note.id);
    void run(async (vault) => replaceNote(await updateQuickNote(vault, note.id, { pinned: !note.pinned })));
  }

  function remove(target: QuickNote) {
    void run(async (vault) => {
      await deleteQuickNote(vault, target.id);
      setNotes((all) => all.filter((n) => n.id !== target.id));
      setDraft(target.id, undefined);
      setConfirmingDelete(false);
      setDetailOpen(false);
    });
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape' && !e.nativeEvent.isComposing) {
      e.stopPropagation();
      if (confirmingDelete) setConfirmingDelete(false);
      else onClose();
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      save();
      return;
    }
    if (e.key !== 'Tab' || !panelRef.current) return;
    const focusable = [
      ...panelRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), a[href]',
      ),
    ].filter((el) => el.getClientRects().length > 0);
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const current = document.activeElement;
    if (e.shiftKey && (current === first || current === panelRef.current)) {
      e.preventDefault();
      last?.focus();
    } else if (!e.shiftKey && current === last) {
      e.preventDefault();
      first?.focus();
    }
  }

  function handleNoteClick(e: React.MouseEvent) {
    const link = (e.target as HTMLElement).closest<HTMLElement>('[data-doc-id], [data-concept-id]');
    if (!link) return;
    e.preventDefault();
    onClose();
    if (link.dataset.docId) onSelectDoc(link.dataset.docId, link.dataset.section);
    else if (link.dataset.conceptId) onInspectConcept(link.dataset.conceptId);
  }

  const formatDate = (iso: string) => new Date(iso).toLocaleDateString(lang === 'en' ? 'en-GB' : 'zh-TW');

  const renderItem = (id: string, title: string, preview: string, meta: string, unsaved: boolean, isPinned: boolean) => (
    <button
      key={id}
      type="button"
      className={`quick-notes-item ${activeId === id ? 'active' : ''}`}
      aria-current={activeId === id}
      onClick={() => select(id)}
    >
      <span className="quick-notes-item-head">
        <span className="quick-notes-item-title">{title}</span>
        {isPinned && <Pin size={13} fill="currentColor" aria-label={t.quickNotesPinned} />}
      </span>
      {preview && <span className="quick-notes-item-preview">{preview}</span>}
      <span className={`quick-notes-item-meta ${unsaved ? 'unsaved' : ''}`}>{meta}</span>
    </button>
  );

  const newDraft = drafts[NEW_NOTE];

  return (
    <div
      className="modal-backdrop quick-notes-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="quick-notes-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-notes-title"
        tabIndex={-1}
        onKeyDown={handleKeyDown}
      >
        <div className="settings-header">
          <h2 id="quick-notes-title" className="quick-notes-heading">
            {t.quickNotes}
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} title={t.quickNotesClose} aria-label={t.quickNotesClose}>
            <X size={20} />
          </button>
        </div>

        {vaultPath === null ? (
          <div className="quick-notes-empty" role={error ? 'alert' : 'status'}>
            {error ?? t.quickNotesLoading}
          </div>
        ) : (
          <div className={`quick-notes-layout ${detailOpen ? 'show-detail' : ''}`}>
            <aside className="quick-notes-list" aria-label={t.quickNotes}>
              <div className="quick-notes-tools">
                <label className="quick-notes-search">
                  <Search size={15} aria-hidden="true" />
                  <input
                    type="search"
                    value={query}
                    placeholder={t.quickNotesSearch}
                    aria-label={t.quickNotesSearch}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </label>
                <button type="button" className="icon-btn" onClick={startNew} title={t.quickNotesNew} aria-label={t.quickNotesNew}>
                  <Plus size={18} />
                </button>
              </div>
              <div className="quick-notes-items">
                {newDraft &&
                  renderItem(NEW_NOTE, newDraft.title.trim() || t.quickNotesNew, '', t.quickNotesUnsaved, true, newDraft.pinned)}
                {visibleNotes.map((n) => {
                  const unsaved = isDirty(drafts[n.id]);
                  return renderItem(
                    n.id,
                    n.title,
                    quickNotePreview(n.content),
                    unsaved ? t.quickNotesUnsaved : formatDate(n.updated),
                    unsaved,
                    n.pinned,
                  );
                })}
                {visibleNotes.length === 0 && (notes.length > 0 || !newDraft) && (
                  <p className="quick-notes-hint">
                    {notes.length > 0 ? t.quickNotesNoMatch : t.quickNotesEmpty}
                  </p>
                )}
              </div>
            </aside>

            <section className="quick-notes-detail">
              <button type="button" className="btn btn-ghost quick-notes-back" onClick={() => setDetailOpen(false)}>
                <ArrowLeft size={16} /> {t.quickNotesAll}
              </button>
              {activeId === null ? (
                <div className="quick-notes-empty">
                  <NotebookPen size={30} aria-hidden="true" />
                  <p>{t.quickNotesEmptyHint}</p>
                  <button type="button" className="btn btn-primary" onClick={startNew}>
                    <Plus size={16} /> {t.quickNotesNew}
                  </button>
                </div>
              ) : (
                <>
                  <div className="quick-notes-toolbar">
                    {draft ? (
                      <input
                        key={activeId}
                        className="quick-notes-title-input"
                        value={draft.title}
                        maxLength={200}
                        readOnly={busy}
                        autoFocus={activeId === NEW_NOTE}
                        placeholder={t.quickNotesTitlePlaceholder}
                        aria-label={t.quickNotesTitlePlaceholder}
                        onChange={(e) => setDraft(activeId, { ...draft, title: e.target.value })}
                      />
                    ) : (
                      <h3 className="quick-notes-title">{note?.title}</h3>
                    )}
                    <div className="quick-notes-actions">
                      <button
                        type="button"
                        className={`icon-btn ${pinned ? 'quick-notes-pinned' : ''}`}
                        disabled={busy}
                        aria-pressed={pinned}
                        title={pinned ? t.quickNotesUnpin : t.quickNotesPin}
                        aria-label={pinned ? t.quickNotesUnpin : t.quickNotesPin}
                        onClick={togglePin}
                      >
                        <Pin size={16} fill={pinned ? 'currentColor' : 'none'} />
                      </button>
                      {note && (
                        <button
                          type="button"
                          className="icon-btn"
                          disabled={busy}
                          title={t.quickNotesDelete}
                          aria-label={t.quickNotesDelete}
                          onClick={() => setConfirmingDelete(true)}
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                      {draft ? (
                        <>
                          <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => discard(activeId)}>
                            {t.cancel}
                          </button>
                          <button type="button" className="btn btn-primary" disabled={busy || !isDirty(draft)} onClick={save}>
                            {busy ? t.saving : t.save}
                          </button>
                        </>
                      ) : (
                        <button type="button" className="btn" onClick={() => note && startEditing(note)}>
                          <Pencil size={15} /> {t.edit}
                        </button>
                      )}
                    </div>
                  </div>

                  {confirmingDelete && note && (
                    <div className="quick-notes-confirm" role="alertdialog" aria-label={t.quickNotesDelete}>
                      <span>{t.quickNotesDeleteConfirm(note.title)}</span>
                      <div className="quick-notes-actions">
                        <button type="button" className="btn btn-ghost" autoFocus onClick={() => setConfirmingDelete(false)}>
                          {t.cancel}
                        </button>
                        <button type="button" className="btn quick-notes-danger" disabled={busy} onClick={() => remove(note)}>
                          {t.quickNotesDelete}
                        </button>
                      </div>
                    </div>
                  )}
                  {error && (
                    <p className="quick-notes-error" role="alert">
                      {error}
                    </p>
                  )}

                  {draft ? (
                    <textarea
                      key={`${activeId}-content`}
                      className="notes-textarea quick-notes-textarea"
                      value={draft.content}
                      readOnly={busy}
                      autoFocus={activeId !== NEW_NOTE}
                      placeholder={t.quickNotesContentPlaceholder}
                      aria-label={t.quickNotesContentPlaceholder}
                      onChange={(e) => setDraft(activeId, { ...draft, content: e.target.value })}
                    />
                  ) : html ? (
                    <div
                      className="prose quick-notes-view"
                      onClick={handleNoteClick}
                      dangerouslySetInnerHTML={{ __html: html }}
                    />
                  ) : (
                    <p className="quick-notes-view quick-notes-hint">{t.quickNotesNoContent}</p>
                  )}
                  {draft && <div className="quick-notes-footer">{t.quickNotesFormatHint}</div>}
                </>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
