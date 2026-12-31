import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Network, Quote, RefreshCw, Send, SlidersHorizontal, Sparkles, Trash2, X } from 'lucide-react';
import { askVault, fetchAskPrompt, fetchOllamaModels } from '../api';
import { UI_COPY, type UiLang } from '../i18n';
import { renderAnswerMarkdown } from '../documentMarkdown';
import { extractLocalSubgraph } from '../../server/localGraph';
import {
  formatUserAskMessage,
  type AskCitation,
  type AskCitedQuestion,
  type AskConceptRef,
  type AskProvider,
  type AskScope,
} from '../../server/ask';
import type { GraphEdge, GraphNode, IndexedDocument } from '../../server/types';

export interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  llmContent?: string;
  citedItems?: AskCitedQuestion[];
  citations?: AskCitation[];
  concepts?: AskConceptRef[];
  localGraphUsed?: { nodeCount: number; edgeCount: number };
  meta?: string;
  warning?: string;
}

interface AskPanelProps {
  doc: IndexedDocument;
  graphNodes: GraphNode[];
  graphEdges: GraphEdge[];
  lang: UiLang;
  messages: ChatTurn[];
  pendingCites: AskCitedQuestion[];
  onChangeMessages: (updater: (prev: ChatTurn[]) => ChatTurn[]) => void;
  onUpdateCiteQuestion: (citeId: string, question: string) => void;
  onRemoveCite: (citeId: string) => void;
  onClearCites: () => void;
  onSelectDoc: (docId: string, section?: string) => void;
  onInspectConcept: (conceptId: string) => void;
}

interface AskConfig {
  provider: AskProvider;
  includeLocalGraph: boolean;
  ollamaUrl: string;
  ollamaModel: string;
  openaiUrl: string;
  openaiModel: string;
  openaiKey: string;
  anthropicUrl: string;
  anthropicModel: string;
  anthropicKey: string;
  geminiUrl: string;
  geminiModel: string;
  geminiKey: string;
}

const DEFAULT_CONFIG: AskConfig = {
  provider: 'retrieval',
  includeLocalGraph: false,
  ollamaUrl: 'http://localhost:11434',
  ollamaModel: 'qwen2.5:7b',
  openaiUrl: 'https://api.openai.com/v1',
  openaiModel: 'gpt-4o-mini',
  openaiKey: '',
  anthropicUrl: 'https://api.anthropic.com/v1',
  anthropicModel: 'claude-sonnet-4-5',
  anthropicKey: '',
  geminiUrl: 'https://generativelanguage.googleapis.com/v1beta',
  geminiModel: 'gemini-2.5-flash',
  geminiKey: '',
};

function loadConfig(): AskConfig {
  try {
    const raw = window.localStorage.getItem('nexus-ask-config');
    if (!raw) return DEFAULT_CONFIG;
    return { ...DEFAULT_CONFIG, ...(JSON.parse(raw) as Partial<AskConfig>) };
  } catch {
    return DEFAULT_CONFIG;
  }
}

// Some embedded browsers block the clipboard API but still allow the older copy command.
async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const box = document.createElement('textarea');
    box.value = text;
    box.style.position = 'fixed';
    box.style.opacity = '0';
    document.body.append(box);
    box.select();
    const copied = document.execCommand('copy');
    box.remove();
    if (!copied) throw new Error('Copy failed');
  }
}

export function AskPanel({
  doc,
  graphNodes,
  graphEdges,
  lang,
  messages,
  pendingCites,
  onChangeMessages,
  onUpdateCiteQuestion,
  onRemoveCite,
  onClearCites,
  onSelectDoc,
  onInspectConcept,
}: AskPanelProps) {
  const t = UI_COPY[lang];
  const [scope, setScope] = useState<AskScope>('doc');
  const [config, setConfig] = useState<AskConfig>(loadConfig);
  const [showConfig, setShowConfig] = useState(false);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [promptNote, setPromptNote] = useState<{ text: string; prompt?: string } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const localGraphStats = useMemo(
    () => extractLocalSubgraph(graphNodes, graphEdges, doc.id, { includeMentions: true }),
    [graphNodes, graphEdges, doc.id],
  );
  const hasLocalGraph = localGraphStats.nodes.length > 1;
  const includeLocalGraphActive = Boolean(config.includeLocalGraph) && hasLocalGraph;

  useEffect(() => {
    window.localStorage.setItem('nexus-ask-config', JSON.stringify(config));
  }, [config]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, sending]);

  async function probeOllama() {
    setLoadingModels(true);
    try {
      const models = await fetchOllamaModels(config.ollamaUrl);
      setOllamaModels(models);
      if (models.length > 0 && !models.includes(config.ollamaModel)) {
        setConfig((prev) => ({ ...prev, ollamaModel: models[0] }));
      }
    } finally {
      setLoadingModels(false);
    }
  }

  function handleRemoveMessage(index: number) {
    onChangeMessages((prev) => {
      const target = prev[index];
      if (!target) return prev;
      // Removing a user turn also removes its immediate assistant reply so LLM history stays clean
      if (target.role === 'user' && prev[index + 1]?.role === 'assistant') {
        return prev.filter((_, i) => i !== index && i !== index + 1);
      }
      return prev.filter((_, i) => i !== index);
    });
  }

  function handleClearHistory() {
    if (sending) return;
    onChangeMessages(() => []);
  }

  const canSend = (input.trim().length > 0 || pendingCites.length > 0) && !sending;

  // Shared by all three tracks, so a copied prompt carries the same notes as a sent question.
  function buildRequest(question: string, cites: AskCitedQuestion[]) {
    return {
      question,
      citedItems: cites.length > 0 ? cites : undefined,
      scope,
      docId: doc.id,
      tag: doc.tags[0],
      includeLocalGraph: includeLocalGraphActive,
      lang,
      history: messages.slice(-20).map((m) => ({ role: m.role, content: m.llmContent ?? m.content })),
    };
  }

  async function handleCopyPrompt() {
    if (!canSend) return;
    let prompt: string | undefined;
    try {
      prompt = await fetchAskPrompt(
        buildRequest(input.trim(), pendingCites.map((c) => ({ ...c, question: c.question.trim() }))),
      );
      await copyText(prompt);
      setPromptNote({ text: t.askPromptCopied });
    } catch (err) {
      setPromptNote(
        prompt ? { text: t.askPromptManual, prompt } : { text: err instanceof Error ? err.message : String(err) },
      );
    }
  }

  async function handleSend() {
    const q = input.trim();
    const citesToSend = pendingCites.map((c) => ({ ...c, question: c.question.trim() }));
    if ((!q && citesToSend.length === 0) || sending) return;

    const llmContent = formatUserAskMessage(q, citesToSend, lang);
    const userTurn: ChatTurn = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: q,
      llmContent,
      citedItems: citesToSend.length > 0 ? citesToSend : undefined,
    };

    const requestBase = buildRequest(q, citesToSend);

    onChangeMessages((prev) => [...prev, userTurn]);
    setInput('');
    setPromptNote(null);
    if (citesToSend.length > 0) {
      onClearCites();
    }
    setSending(true);

    try {
      const res = await askVault({
        ...requestBase,
        provider: config.provider,
        baseUrl:
          config.provider === 'ollama'
            ? config.ollamaUrl
            : config.provider === 'openai' ? config.openaiUrl
              : config.provider === 'anthropic' ? config.anthropicUrl
                : config.provider === 'gemini' ? config.geminiUrl : undefined,
        apiKey: config.provider === 'openai' ? config.openaiKey : config.provider === 'anthropic' ? config.anthropicKey : config.provider === 'gemini' ? config.geminiKey : undefined,
        model:
          config.provider === 'ollama'
            ? config.ollamaModel
            : config.provider === 'openai' ? config.openaiModel
              : config.provider === 'anthropic' ? config.anthropicModel
                : config.provider === 'gemini' ? config.geminiModel : undefined,
      });

      onChangeMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          content: res.answer,
          citations: res.citations,
          concepts: res.concepts,
          localGraphUsed: res.localGraphUsed,
          meta: res.modelUsed,
          warning: res.warning,
        },
      ]);
    } catch (err) {
      onChangeMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          content: err instanceof Error ? err.message : String(err),
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="ask-panel">
      <div className="ask-controls">
        <div className="sidebar-filter-pills">
          <button
            type="button"
            className={`sidebar-filter-btn ${scope === 'doc' ? 'active' : ''}`}
            onClick={() => setScope('doc')}
          >
            {t.askScopeDoc}
          </button>
          {doc.tags.length > 0 && (
            <button
              type="button"
              className={`sidebar-filter-btn ${scope === 'tag' ? 'active' : ''}`}
              onClick={() => setScope('tag')}
              title={doc.tags[0]}
            >
              {t.askScopeTag}
            </button>
          )}
          <button
            type="button"
            className={`sidebar-filter-btn ${scope === 'vault' ? 'active' : ''}`}
            onClick={() => setScope('vault')}
          >
            {t.askScopeVault}
          </button>
        </div>

        <div className="ask-header-actions">
          <button
            type="button"
            className="icon-btn"
            title={t.askClearHistory}
            disabled={messages.length === 0 || sending}
            onClick={handleClearHistory}
          >
            <Trash2 size={14} />
          </button>
          <button
            type="button"
            className={`icon-btn ${showConfig ? 'active' : ''}`}
            title={t.askSettings}
            onClick={() => {
              const next = !showConfig;
              setShowConfig(next);
              if (next && config.provider === 'ollama' && ollamaModels.length === 0) {
                void probeOllama();
              }
            }}
          >
            <SlidersHorizontal size={15} />
          </button>
        </div>
      </div>

      <div className="ask-local-graph-row">
        <button
          type="button"
          className={`ask-graph-toggle ${includeLocalGraphActive ? 'active' : ''}`}
          aria-pressed={includeLocalGraphActive}
          disabled={!hasLocalGraph}
          title={hasLocalGraph ? t.askLocalGraphHint : t.askLocalGraphEmptyHint}
          onClick={() =>
            setConfig((prev) => ({ ...prev, includeLocalGraph: !prev.includeLocalGraph }))
          }
        >
          <Network size={12} />
          <span>{t.askLocalGraphToggle}</span>
          {hasLocalGraph && (
            <span className="ask-graph-toggle-count">
              {localGraphStats.nodes.length} · {localGraphStats.edges.length}
            </span>
          )}
        </button>
      </div>

      {messages.length > 0 && (
        <div className="ask-context-bar">
          <span>{t.askContextTurns(messages.length)}</span>
        </div>
      )}

      {showConfig && (
        <div className="ask-config-box">
          <div className="ask-provider-row">
            {(['retrieval', 'ollama', 'openai'] as AskProvider[]).map((p) => (
              <button
                key={p}
                type="button"
                className={`sidebar-filter-btn ${(config.provider === p || (p === 'openai' && (config.provider === 'anthropic' || config.provider === 'gemini'))) ? 'active' : ''}`}
                onClick={() => {
                  setConfig((prev) => ({ ...prev, provider: p }));
                  if (p === 'ollama' && ollamaModels.length === 0) {
                    void probeOllama();
                  }
                }}
              >
                {p === 'retrieval'
                  ? t.askProviderRetrieval
                  : p === 'ollama'
                    ? t.askProviderOllama
                    : t.askProviderOpenAI}
              </button>
            ))}
          </div>

          {config.provider === 'ollama' && (
            <div className="ask-config-fields">
              <input
                className="ask-config-input"
                placeholder="http://localhost:11434"
                value={config.ollamaUrl}
                onChange={(e) => setConfig((prev) => ({ ...prev, ollamaUrl: e.target.value }))}
              />
              <div style={{ display: 'flex', gap: 6 }}>
                {ollamaModels.length > 0 ? (
                  <select
                    className="ask-config-input"
                    value={config.ollamaModel}
                    onChange={(e) => setConfig((prev) => ({ ...prev, ollamaModel: e.target.value }))}
                  >
                    {ollamaModels.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    className="ask-config-input"
                    placeholder="qwen2.5:7b"
                    value={config.ollamaModel}
                    onChange={(e) => setConfig((prev) => ({ ...prev, ollamaModel: e.target.value }))}
                  />
                )}
                <button
                  type="button"
                  className="icon-btn"
                  title="Detect Ollama models"
                  disabled={loadingModels}
                  onClick={() => void probeOllama()}
                >
                  <RefreshCw size={14} />
                </button>
              </div>
            </div>
          )}

          {(config.provider === 'openai' || config.provider === 'anthropic' || config.provider === 'gemini') && (
            <div className="ask-config-fields">
              <select className="ask-config-input" aria-label={t.askExternalProvider} value={config.provider}
                onChange={(e) => setConfig((prev) => ({ ...prev, provider: e.target.value as AskProvider }))}>
                <option value="openai">OpenAI / OpenAI-compatible</option>
                <option value="anthropic">Anthropic</option>
                <option value="gemini">Google Gemini</option>
              </select>
              <input
                className="ask-config-input"
                placeholder="API base URL"
                aria-label="API base URL"
                value={config.provider === 'openai' ? config.openaiUrl : config.provider === 'anthropic' ? config.anthropicUrl : config.geminiUrl}
                onChange={(e) => setConfig((prev) => ({ ...prev, [prev.provider === 'openai' ? 'openaiUrl' : prev.provider === 'anthropic' ? 'anthropicUrl' : 'geminiUrl']: e.target.value }))}
              />
              <input
                className="ask-config-input"
                placeholder="Model ID"
                aria-label="Model ID"
                value={config.provider === 'openai' ? config.openaiModel : config.provider === 'anthropic' ? config.anthropicModel : config.geminiModel}
                onChange={(e) => setConfig((prev) => ({ ...prev, [prev.provider === 'openai' ? 'openaiModel' : prev.provider === 'anthropic' ? 'anthropicModel' : 'geminiModel']: e.target.value }))}
              />
              <input
                type="password"
                className="ask-config-input"
                placeholder="API Key (stored locally)"
                aria-label="API Key"
                value={config.provider === 'openai' ? config.openaiKey : config.provider === 'anthropic' ? config.anthropicKey : config.geminiKey}
                onChange={(e) => setConfig((prev) => ({ ...prev, [prev.provider === 'openai' ? 'openaiKey' : prev.provider === 'anthropic' ? 'anthropicKey' : 'geminiKey']: e.target.value }))}
              />
            </div>
          )}
        </div>
      )}

      <div className="ask-messages" ref={scrollRef}>
        {messages.length === 0 ? (
          <div className="ask-empty">
            <Sparkles size={18} style={{ color: 'var(--accent)', marginBottom: 8 }} />
            <div>{t.askEmpty}</div>
          </div>
        ) : (
          messages.map((msg, idx) => (
            <div key={msg.id} className={`ask-msg ${msg.role}`}>
              {msg.role === 'user' ? (
                <div className="ask-msg-bubble user">
                  <button
                    type="button"
                    className="ask-msg-remove-btn"
                    title={t.askRemoveTurn}
                    onClick={() => handleRemoveMessage(idx)}
                  >
                    <X size={12} />
                  </button>
                  {msg.citedItems && msg.citedItems.length > 0 && (
                    <div className="ask-msg-cites">
                      {msg.citedItems.map((cite, cIdx) => (
                        <div key={cite.id || cIdx} className="ask-msg-cite-item">
                          <div className="ask-msg-cite-quote">“{cite.quote}”</div>
                          {cite.question && (
                            <div className="ask-msg-cite-question">{cite.question}</div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  {msg.content && <div className="ask-msg-user-text">{msg.content}</div>}
                </div>
              ) : (
                <div className="ask-msg-bubble assistant">
                  <button
                    type="button"
                    className="ask-msg-remove-btn"
                    title={t.askRemoveReply}
                    onClick={() => handleRemoveMessage(idx)}
                  >
                    <X size={12} />
                  </button>
                  {msg.warning && <div className="ask-warning">{msg.warning}</div>}
                  <div
                    className="ask-answer-md"
                    dangerouslySetInnerHTML={{
                      __html: renderAnswerMarkdown(msg.content),
                    }}
                  />
                  {msg.citations && msg.citations.length > 0 && (
                    <div className="ask-refs-block">
                      <div className="ask-refs-label">{t.askCitations}</div>
                      <div className="ask-chip-list">
                        {msg.citations.map((cit, i) => (
                          <button
                            key={`${cit.docId}-${cit.sectionHeading ?? i}`}
                            type="button"
                            className="ask-citation-chip"
                            onClick={() => onSelectDoc(cit.docId, cit.sectionHeading)}
                          >
                            {cit.title}
                            {cit.sectionHeading ? ` § ${cit.sectionHeading}` : ''}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {msg.concepts && msg.concepts.length > 0 && (
                    <div className="ask-refs-block">
                      <div className="ask-refs-label">{t.askConcepts}</div>
                      <div className="ask-chip-list">
                        {msg.concepts.map((c) => (
                          <button
                            key={c.concept_id}
                            type="button"
                            className="ask-concept-chip"
                            onClick={() => onInspectConcept(c.concept_id)}
                          >
                            {c.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {(msg.localGraphUsed || msg.meta) && (
                    <div className="ask-meta-row">
                      {msg.localGraphUsed && (
                        <span className="ask-graph-used-badge">
                          <Network size={10} />
                          {t.askLocalGraphBadge(
                            msg.localGraphUsed.nodeCount,
                            msg.localGraphUsed.edgeCount,
                          )}
                        </span>
                      )}
                      {msg.meta && <span className="ask-meta-tag">{msg.meta}</span>}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}
        {sending && <div className="ask-thinking">{t.askThinking}</div>}
      </div>

      {pendingCites.length > 0 && (
        <div className="ask-cite-queue">
          <div className="ask-cite-queue-header">
            <span className="ask-cite-queue-title">
              <Quote size={12} />
              {t.askCiteQueueHeader(pendingCites.length)}
            </span>
            <button
              type="button"
              className="ask-cite-clear-btn"
              onClick={onClearCites}
            >
              {t.askClearCites}
            </button>
          </div>
          <div className="ask-cite-queue-list">
            {pendingCites.map((cite) => (
              <div key={cite.id} className="ask-cite-card">
                <div className="ask-cite-card-top">
                  <span className="ask-cite-card-quote" title={cite.quote}>
                    “{cite.quote}”
                  </span>
                  <button
                    type="button"
                    className="icon-btn ask-cite-remove-btn"
                    title={t.cancel}
                    onClick={() => onRemoveCite(cite.id)}
                  >
                    <X size={13} />
                  </button>
                </div>
                <input
                  type="text"
                  className="ask-cite-card-input"
                  placeholder={t.askCiteQuestionPlaceholder}
                  value={cite.question}
                  onChange={(e) => onUpdateCiteQuestion(cite.id, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSend();
                    }
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {promptNote && (
        <div className="ask-prompt-note" role="status">
          {promptNote.text}
          {promptNote.prompt && (
            <textarea className="ask-config-input" readOnly rows={5} value={promptNote.prompt} onFocus={(e) => e.target.select()} />
          )}
        </div>
      )}

      <div className="ask-composer">
        <textarea
          className="ask-input"
          rows={2}
          placeholder={t.askPlaceholder}
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setPromptNote(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void handleSend();
            }
          }}
        />
        <button
          type="button"
          className="btn ask-send-btn"
          disabled={!canSend}
          onClick={() => void handleCopyPrompt()}
          title={t.askCopyPrompt}
          aria-label={t.askCopyPrompt}
        >
          <Copy size={14} />
        </button>
        <button
          type="button"
          className="btn btn-primary ask-send-btn"
          disabled={!canSend}
          onClick={() => void handleSend()}
          title={t.askSend}
        >
          <Send size={14} />
        </button>
      </div>
    </div>
  );
}
