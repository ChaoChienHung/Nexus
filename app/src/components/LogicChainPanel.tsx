import { useState } from 'react';
import { ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { LogicChainSaveError, type LogicChainPayload } from '../api';
import { UI_COPY, type UiLang } from '../i18n';
import type { IndexedDocument, LogicChainStep } from '../../server/types';

interface LogicChainPanelProps {
  doc: IndexedDocument;
  lang: UiLang;
  onSave: (change: LogicChainPayload) => Promise<void>;
}

interface DraftStep {
  key: number;
  /** The step's text, then one `* ` line per parallel point. */
  text: string;
}

interface Draft {
  base: LogicChainStep[];
  steps: DraftStep[];
}

let nextKey = 0;
const draftStep = (text = ''): DraftStep => ({ key: nextKey++, text });

/** The form scrolls inside half a panel, so the message can start out of view. */
const scrollToError = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' });

export function LogicChainPanel({ doc, lang, onSave }: LogicChainPanelProps) {
  const t = UI_COPY[lang];
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function openDraft() {
    const base = doc.logicChain;
    setError(null);
    setDraft({
      base,
      steps:
        base.length > 0
          ? base.map((s) => draftStep([s.text, ...(s.points ?? []).map((p) => `* ${p}`)].join('\n')))
          : [draftStep(), draftStep(), draftStep()],
    });
  }

  function changeSteps(update: (steps: DraftStep[]) => DraftStep[]) {
    setDraft((prev) => prev && { ...prev, steps: update(prev.steps) });
  }

  const filled = draft?.steps.filter((s) => s.text.trim()) ?? [];
  const canSave = filled.length >= 2 && !saving;

  async function handleSave() {
    if (!draft || !canSave) return;
    setSaving(true);
    setError(null);
    try {
      await onSave({ base: draft.base, steps: filled.map((s) => s.text) });
      setDraft(null);
    } catch (err) {
      const status = err instanceof LogicChainSaveError ? err.status : 0;
      setError(
        status === 409
          ? t.logicChainConflict
          : status === 400
            ? t.logicChainInvalid
            : err instanceof Error
              ? err.message
              : String(err),
      );
    } finally {
      setSaving(false);
    }
  }

  if (draft) {
    return (
      <form
        className="logic-chain-editor"
        onSubmit={(e) => {
          e.preventDefault();
          void handleSave();
        }}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
            e.preventDefault();
            void handleSave();
          }
        }}
      >
        {draft.steps.map((step, i) => (
          <div key={step.key} className="logic-chain-edit-step">
            <div className="logic-chain-edit-row">
              <textarea
                rows={2}
                value={step.text}
                placeholder={t.logicChainStepPlaceholder}
                aria-label={t.logicChainStepLabel(i + 1)}
                onChange={(e) =>
                  changeSteps((steps) =>
                    steps.map((s) => (s.key === step.key ? { ...s, text: e.target.value } : s)),
                  )
                }
              />
              <div className="logic-chain-edit-tools">
                <button
                  type="button"
                  className="icon-btn"
                  title={t.logicChainMoveUp(i + 1)}
                  aria-label={t.logicChainMoveUp(i + 1)}
                  disabled={i === 0}
                  onClick={() =>
                    changeSteps((steps) => {
                      const next = [...steps];
                      [next[i - 1], next[i]] = [next[i], next[i - 1]];
                      return next;
                    })
                  }
                >
                  <ArrowUp size={15} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title={t.logicChainRemoveStep(i + 1)}
                  aria-label={t.logicChainRemoveStep(i + 1)}
                  disabled={draft.steps.length <= 2}
                  onClick={() => changeSteps((steps) => steps.filter((s) => s.key !== step.key))}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          </div>
        ))}

        <button
          type="button"
          className="btn btn-ghost logic-chain-add-step"
          onClick={() => changeSteps((steps) => [...steps, draftStep()])}
        >
          <Plus size={15} />
          {t.logicChainAddStep}
        </button>

        {error && (
          <p ref={scrollToError} className="logic-chain-error" role="alert">
            {error}
          </p>
        )}
        <div className="logic-chain-editor-actions">
          <button type="button" className="btn" disabled={saving} onClick={() => setDraft(null)}>
            {t.cancel}
          </button>
          <button type="submit" className="btn btn-primary" disabled={!canSave}>
            {saving ? t.saving : t.save}
          </button>
        </div>
      </form>
    );
  }

  const hasChain = doc.logicChain.length > 0;
  return (
    <>
      {hasChain ? (
        <ol className="logic-chain-outline">
          {doc.logicChain.map((step, i) => (
            <li key={i}>
              <div className="logic-chain-outline-step">{step.text}</div>
              {step.points && (
                <ul className="logic-chain-points">
                  {step.points.map((point, j) => (
                    <li key={j}>{point}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <div className="panel-empty">{t.logicChainEmpty}</div>
      )}
      <button type="button" className="btn logic-chain-new" onClick={openDraft}>
        {hasChain ? <Pencil size={14} /> : <Plus size={15} />}
        {hasChain ? t.logicChainEdit : t.logicChainAdd}
      </button>
    </>
  );
}
