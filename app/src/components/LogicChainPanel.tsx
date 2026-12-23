import { useState } from 'react';
import { ArrowUp, CornerUpLeft, Pencil, Plus, Trash2 } from 'lucide-react';
import { LogicChainSaveError, type LogicChainPayload } from '../api';
import { UI_COPY, type UiLang } from '../i18n';
import type { IndexedDocument, LogicChain } from '../../server/types';

interface LogicChainPanelProps {
  doc: IndexedDocument;
  lang: UiLang;
  onJump: (chainIndex: number, stepIndex: number | null) => void;
  onSave: (change: LogicChainPayload) => Promise<void>;
}

interface DraftStep {
  key: number;
  text: string;
  via: string;
}

interface Draft {
  chain: LogicChain | null;
  section: string;
  steps: DraftStep[];
}

let nextKey = 0;
const draftStep = (text = '', via = ''): DraftStep => ({ key: nextKey++, text, via });

export function LogicChainPanel({ doc, lang, onJump, onSave }: LogicChainPanelProps) {
  const t = UI_COPY[lang];
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function openDraft(chain: LogicChain | null) {
    setError(null);
    setDraft({
      chain,
      section: '',
      steps: chain
        ? chain.steps.map((s) => draftStep(s.text, s.via))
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
      await onSave({
        index: draft.chain?.index ?? null,
        baseSteps: draft.chain?.steps,
        section: draft.section,
        steps: filled.map((s) => ({ text: s.text, via: s.via })),
      });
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
    const sections = Array.from(new Set(doc.sections.map((s) => s.heading))).filter(
      (h) => !/^(備註|Notes)$/.test(h),
    );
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
        <div className="panel-heading">{draft.chain ? t.logicChainEdit : t.logicChainAdd}</div>

        {!draft.chain && (
          <label className="logic-chain-field">
            <span>{t.logicChainPlacement}</span>
            <select
              value={draft.section}
              onChange={(e) => setDraft({ ...draft, section: e.target.value })}
            >
              <option value="">{t.logicChainPlacementEnd}</option>
              {sections.map((heading) => (
                <option key={heading} value={heading}>
                  {heading}
                </option>
              ))}
            </select>
          </label>
        )}

        {draft.steps.map((step, i) => (
          <div key={step.key} className="logic-chain-edit-step">
            {i > 0 && (
              <div className="logic-chain-edit-via">
                <span aria-hidden="true">↓</span>
                <input
                  type="text"
                  value={step.via}
                  placeholder={t.logicChainViaPlaceholder}
                  aria-label={t.logicChainViaLabel(i + 1)}
                  onChange={(e) =>
                    changeSteps((steps) =>
                      steps.map((s) => (s.key === step.key ? { ...s, via: e.target.value } : s)),
                    )
                  }
                />
              </div>
            )}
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
          <p className="logic-chain-error" role="alert">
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

  return (
    <>
      {doc.logicChains.length === 0 && <div className="panel-empty">{t.logicChainEmpty}</div>}
      {doc.logicChains.map((chain) => (
        <section key={chain.index} className="panel-section">
          <div className="logic-chain-card-head">
            <button
              type="button"
              className="logic-chain-card-title"
              title={t.logicChainJump}
              onClick={() => onJump(chain.index, null)}
            >
              <span>{chain.section || doc.title}</span>
              <CornerUpLeft size={13} />
            </button>
            <button
              type="button"
              className="icon-btn"
              title={t.logicChainEdit}
              aria-label={`${t.logicChainEdit}: ${chain.section || doc.title}`}
              onClick={() => openDraft(chain)}
            >
              <Pencil size={14} />
            </button>
          </div>
          <ol className="logic-chain-outline">
            {chain.steps.map((step, i) => (
              <li key={i}>
                {step.via && <span className="logic-chain-outline-via">{step.via}</span>}
                <button type="button" onClick={() => onJump(chain.index, i)}>
                  {step.text}
                </button>
              </li>
            ))}
          </ol>
        </section>
      ))}
      <button type="button" className="btn logic-chain-new" onClick={() => openDraft(null)}>
        <Plus size={15} />
        {t.logicChainAdd}
      </button>
    </>
  );
}
