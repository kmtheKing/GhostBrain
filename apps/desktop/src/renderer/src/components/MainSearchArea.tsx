import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  FolderPlus,
  Check,
  Copy,
  ArrowRight,
  Cpu,
  FileText,
  Sparkles,
  X
} from 'lucide-react';
import { Brand, Button, Badge, Dialog } from '../../../../../web/src/ui';
import { Composer } from './Composer';
import { ModelSetupBanner } from './ModelSetupBanner';
import {
  MessageContent,
  readableMessage,
  isSearchResponse,
  sourceName,
  type CitationTarget,
  type InlineCitationItem
} from './MessageContent';
import { UserErrorBanner } from './UserErrorBanner';
import { toUserSafeError, type UserSafeError } from '../errors';
import { copyTextToClipboard } from '../lib/clipboard';
import type { RagProgressEvent } from '../env';
import './assistant.css';
import type { ChatTokenPayload, ChatDonePayload } from '@ghostbrain/shared-types';

const OFFICE_ACTION_CHIPS = [
  'Summarize in 5 bullets',
  'Extract deadlines & action items',
  'Spot risks or missing details',
  'Draft a client email from this'
] as const;

const STARTER_PROMPTS = [
  'Summarize my latest documents',
  'Extract deadlines & action items',
  'Compare key details across my files',
  'Draft a status email from my notes'
] as const;

interface CitationItem extends InlineCitationItem {
  score: number;
}

interface RetrievedChunk {
  filename: string;
  type: string;
  score: number;
  scoreMetric: string;
  lineInfo?: string;
  snippet: string;
  highlightWords?: string[];
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  thoughts?: string[];
  toolCalls?: any[];
  sourceDocs?: string[];
  citationItems?: CitationItem[];
  chunks?: RetrievedChunk[];
  inferenceTime?: string;
  intent?: string;
  confidence?: string;
  liveProgress?: RagProgressEvent | null;
  lastProgressTrace?: string[];
  error?: UserSafeError;
}

interface MainSearchAreaProps {
  onCitationClick?: (citation: CitationTarget) => void;
  onOpenSettings?: () => void;
  onAddFolder: () => void;
  contextToggle?: React.ReactNode;
  indexedChunks: number;
  isModelOnline?: boolean;
  modelChecked?: boolean;
}

function mapCitations(rawCitations: any[] = []): CitationItem[] {
  return rawCitations
    .map((c: any, idx: number) => {
      const relPath = String(c?.relPath || c?.docPath || '');
      if (!relPath) return null;
      return {
        tag: String(c?.tag || `[S${idx + 1}]`),
        relPath,
        fileName: String(c?.fileName || sourceName(relPath)),
        sectionOrPage: c?.sectionOrPage || c?.headingPath || null,
        score: Number((c?.score || 0).toFixed(3)),
        text: c?.text || ''
      } as CitationItem;
    })
    .filter(Boolean) as CitationItem[];
}

function isDraftMessage(msg: ChatMessage, previousUserText?: string): boolean {
  if (msg.intent === 'DOC_DRAFT') return true;
  if (previousUserText && /\b(draft|email|reply|message|checklist)\b/i.test(previousUserText)) return true;
  return /^\s*(?:\*\*?)?subject:/im.test(msg.text || '');
}

export const MainSearchArea: React.FC<MainSearchAreaProps> = ({
  onCitationClick,
  onOpenSettings,
  onAddFolder,
  contextToggle,
  indexedChunks,
  isModelOnline = false,
  modelChecked = false
}) => {
  const [clearOpen, setClearOpen] = useState(false);
  const [clearError, setClearError] = useState('');
  const activeStreamCleanup = useRef<(() => void) | null>(null);
  const streamRunIdRef = useRef(0);
  const activeAssistantIdRef = useRef<string | null>(null);
  useEffect(() => () => {
    streamRunIdRef.current++;
    activeStreamCleanup.current?.();
  }, []);

  const [promptInput, setPromptInput] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedDraftId, setCopiedDraftId] = useState<string | null>(null);
  const hasLocalModel = Boolean(isModelOnline);

  // Open-File Focus Pinning
  const [activeFilePath, setActiveFilePath] = useState<string | null>(
    () => (window as any).__gbActiveFilePath || null
  );
  const [scope, setScope] = useState<'active_file' | 'all_folders'>(
    () => ((window as any).__gbActiveFilePath ? 'active_file' : 'all_folders')
  );

  const [isBannerDismissed, setIsBannerDismissed] = useState<boolean>(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onActiveFileChanged = (event: Event) => {
      const nextPath = (event as CustomEvent<{ path?: string | null }>).detail?.path || null;
      setActiveFilePath(nextPath);
      setScope(nextPath ? 'active_file' : 'all_folders');
    };
    window.addEventListener('ghostbrain:active-file-changed', onActiveFileChanged);
    return () => window.removeEventListener('ghostbrain:active-file-changed', onActiveFileChanged);
  }, []);

  const handleOpenSettingsTab = () => {
    if (onOpenSettings) {
      onOpenSettings();
    } else {
      const btn = document.querySelector('[data-purpose="settings-trigger"]') as HTMLButtonElement | null;
      if (btn) btn.click();
    }
    window.dispatchEvent(new CustomEvent('ghostbrain:open-settings', { detail: { tab: 'llm' } }));
  };

  // Full continuous conversation stream loaded from SQLite
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const activeThoughtsRef = useRef<string[]>([]);
  const activeProgressTraceRef = useRef<string[]>([]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
  };

  useEffect(() => {
    if (messages.length) scrollToBottom();
  }, [messages, isRunning]);

  // Auto-load continuous chat timeline on app boot
  useEffect(() => {
    if (window.ghostbrain?.getChatHistory) {
      window.ghostbrain
        .getChatHistory()
        .then((history: any[]) => {
          if (Array.isArray(history) && history.length > 0) {
            setMessages(
              history.map((h) => {
                const items = mapCitations(h.citations);
                return {
                  id: h.id,
                  sender: h.role === 'user' ? 'user' : 'assistant',
                  text: h.content,
                  thoughts: h.thoughts,
                  toolCalls: h.toolCalls,
                  sourceDocs: items.map((c) => c.relPath),
                  citationItems: items,
                  chunks: items.map((c) => ({
                    filename: c.fileName,
                    type: 'document',
                    score: c.score,
                    scoreMetric: `Score: ${c.score.toFixed(3)}`,
                    snippet: c.text || ''
                  }))
                };
              })
            );
          }
        })
        .catch(console.error);
    }
  }, []);

  // Listen to real-time thought step events
  useEffect(() => {
    if (window.ghostbrain?.onThoughtStep) {
      const unsub = window.ghostbrain.onThoughtStep((step: string) => {
        activeThoughtsRef.current = [...activeThoughtsRef.current, step];
        setMessages((prev) => {
          const lastIdx = prev.map((m) => m.sender).lastIndexOf('assistant');
          if (lastIdx === -1) return prev;
          const updated = [...prev];
          const target = updated[lastIdx];
          const currentThoughts = target.thoughts || [];
          if (!currentThoughts.includes(step)) {
            updated[lastIdx] = { ...target, thoughts: [...currentThoughts, step] };
          }
          return updated;
        });
      });
      return () => unsub?.();
    }
  }, []);

  // Listen to incoming remote messages from web remote (upsert/merge to avoid stuck empty bubbles)
  useEffect(() => {
    if (window.ghostbrain?.onRemoteMessage) {
      const unsub = window.ghostbrain.onRemoteMessage((remoteMsg: any) => {
        if (!remoteMsg || !remoteMsg.id) return;
        setMessages((prev) => {
          const items = mapCitations(remoteMsg.citations);
          const incomingText = typeof remoteMsg.content === 'string' ? remoteMsg.content : '';
          const incomingChunks: RetrievedChunk[] = items.map((c) => ({
            filename: c.fileName,
            type: 'document',
            score: c.score,
            scoreMetric: `Score: ${c.score.toFixed(3)}`,
            snippet: c.text || ''
          }));
          const existingIdx = prev.findIndex((m) => m.id === remoteMsg.id);

          if (existingIdx !== -1) {
            const existing = prev[existingIdx];
            const nextText =
              incomingText.length > 0 || !existing.text ? incomingText : existing.text;
            const nextItems = items.length > 0 ? items : existing.citationItems || [];
            const nextDocs = items.length > 0 ? items.map((c) => c.relPath) : existing.sourceDocs || [];
            const nextChunks = incomingChunks.length > 0 ? incomingChunks : existing.chunks || [];
            const nextThoughts =
              Array.isArray(remoteMsg.thoughts) && remoteMsg.thoughts.length > 0
                ? remoteMsg.thoughts
                : existing.thoughts;

            const updated = [...prev];
            updated[existingIdx] = {
              ...existing,
              sender: remoteMsg.role === 'user' ? 'user' : existing.sender,
              text: nextText,
              thoughts: nextThoughts,
              sourceDocs: nextDocs,
              citationItems: nextItems,
              chunks: nextChunks,
              liveProgress: nextText.length > 0 ? null : existing.liveProgress
            };
            return updated;
          }

          return [
            ...prev,
            {
              id: remoteMsg.id,
              sender: remoteMsg.role === 'user' ? 'user' : 'assistant',
              text: incomingText,
              thoughts: remoteMsg.thoughts,
              sourceDocs: items.map((c) => c.relPath),
              citationItems: items,
              chunks: incomingChunks
            }
          ];
        });
      });
      return () => unsub?.();
    }
  }, []);

  const handleCopy = async (id: string, text: string, isDraft = false) => {
    const ok = await copyTextToClipboard(text);
    if (!ok) return;
    if (isDraft) {
      setCopiedDraftId(id);
      setTimeout(() => setCopiedDraftId((curr) => (curr === id ? null : curr)), 1800);
    } else {
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
    }
  };

  const handleStopStream = () => {
    streamRunIdRef.current++;
    activeStreamCleanup.current?.();
    activeStreamCleanup.current = null;
    const stoppedId = activeAssistantIdRef.current;
    activeAssistantIdRef.current = null;
    setIsRunning(false);
    if (stoppedId) {
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === stoppedId
            ? {
                ...msg,
                text: msg.text || 'Generation stopped before a response completed.',
                liveProgress: null
              }
            : msg
        )
      );
    }
  };

  const handleClearHistory = async () => {
    try {
      if (!window.ghostbrain?.clearChatHistory) throw new Error('Bridge unavailable');
      const cleared = await window.ghostbrain.clearChatHistory();
      if (!cleared) throw new Error('Clear failed');
      setMessages([]);
      setClearError('');
      setClearOpen(false);
    } catch {
      setClearError('Could not clear the saved conversation. Please try again.');
    }
  };

  const handleRunPrompt = async (
    queryText?: string,
    overrideFocus?: { scope?: 'active_file' | 'all_folders'; activeFilePath?: string | null }
  ) => {
    const textToSend = typeof queryText === 'string' ? queryText : promptInput;
    if (!textToSend.trim() || isRunning) return;

    const effectiveFile =
      overrideFocus?.activeFilePath !== undefined ? overrideFocus.activeFilePath : activeFilePath;
    const effectiveScope: 'active_file' | 'all_folders' =
      overrideFocus?.scope || (effectiveFile ? scope : 'all_folders');

    const runId = ++streamRunIdRef.current;
    const userMsgId = `user-${Date.now()}`;
    const assistantMsgId = `assistant-${Date.now()}`;
    activeAssistantIdRef.current = assistantMsgId;
    activeThoughtsRef.current = [];
    activeProgressTraceRef.current = [];

    if (window.ghostbrain?.saveChatMessage) {
      window.ghostbrain
        .saveChatMessage({
          id: userMsgId,
          role: 'user',
          content: textToSend.trim(),
          createdAt: Date.now()
        })
        .catch(console.error);
    }

    setMessages((prev) => [
      ...prev,
      { id: userMsgId, sender: 'user', text: textToSend.trim() },
      {
        id: assistantMsgId,
        sender: 'assistant',
        text: '',
        thoughts: [],
        chunks: [],
        liveProgress: {
          streamId: '',
          stage: 'searching',
          label:
            effectiveScope === 'active_file' && effectiveFile
              ? `Searching ${sourceName(effectiveFile)}…`
              : 'Searching files…',
          timestamp: Date.now()
        },
        lastProgressTrace: ['searching']
      }
    ]);
    setPromptInput('');
    setIsRunning(true);

    const startTime = Date.now();

    if (window.ghostbrain?.ask) {
      let accumulatedText = '';

      const unsubProgress = window.ghostbrain.onRagProgress?.((prog: RagProgressEvent) => {
        if (runId !== streamRunIdRef.current || !prog?.stage) return;
        const label =
          prog.stage === 'reading_sources' && typeof prog.matchCount === 'number'
            ? `Found ${prog.matchCount} matching section${prog.matchCount === 1 ? '' : 's'}`
            : prog.label || (prog.stage === 'searching' ? 'Searching files…' : 'Writing answer…');
        if (!activeProgressTraceRef.current.includes(prog.stage)) {
          activeProgressTraceRef.current = [...activeProgressTraceRef.current, prog.stage];
        }
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantMsgId
              ? {
                  ...msg,
                  liveProgress: { ...prog, label },
                  lastProgressTrace: [...activeProgressTraceRef.current]
                }
              : msg
          )
        );
      });

      const unsubToken = window.ghostbrain.onChatToken((payload: ChatTokenPayload) => {
        if (runId !== streamRunIdRef.current) return;
        accumulatedText += payload.delta;
        setMessages((prev) =>
          prev.map((msg) => (msg.id === assistantMsgId ? { ...msg, text: accumulatedText } : msg))
        );
      });

      const unsubDone = window.ghostbrain.onChatDone((payload: ChatDonePayload & { intent?: string; confidence?: string }) => {
        if (runId !== streamRunIdRef.current) return;
        const elapsed = Date.now() - startTime;
        const items = mapCitations(Array.isArray(payload.citations) ? payload.citations : []);
        const gatedDocs = items.map((c) => c.relPath);
        const gatedChunks: RetrievedChunk[] = items.map((c) => ({
          filename: c.fileName,
          type: 'document',
          score: c.score,
          scoreMetric: `RRF Score: ${c.score.toFixed(3)}`,
          snippet: c.text || ''
        }));

        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantMsgId
              ? {
                  ...msg,
                  inferenceTime: `${payload.latencyMs || elapsed}ms response time`,
                  sourceDocs: gatedDocs,
                  citationItems: items,
                  chunks: gatedChunks,
                  intent: payload.intent,
                  confidence: payload.confidence,
                  liveProgress: null,
                  lastProgressTrace: [...activeProgressTraceRef.current]
                }
              : msg
          )
        );
        activeAssistantIdRef.current = null;
        activeStreamCleanup.current = null;
        setIsRunning(false);

        if (window.ghostbrain?.saveChatMessage) {
          window.ghostbrain
            .saveChatMessage({
              id: assistantMsgId,
              role: 'assistant',
              content: accumulatedText,
              thoughts: activeThoughtsRef.current,
              citations: payload.citations,
              createdAt: Date.now()
            })
            .catch(console.error);
        }

        unsubProgress?.();
        unsubToken();
        unsubDone();
      });

      activeStreamCleanup.current = () => {
        unsubProgress?.();
        unsubToken();
        unsubDone();
      };

      try {
        await window.ghostbrain.ask({
          query: textToSend.trim(),
          ...(effectiveFile ? { activeFilePath: effectiveFile } : {}),
          scope: effectiveScope
        } as any);
      } catch (err: any) {
        if (runId !== streamRunIdRef.current) return;
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantMsgId
              ? {
                  ...msg,
                  text: accumulatedText,
                  liveProgress: null,
                  error: toUserSafeError(err, 'chat')
                }
              : msg
          )
        );
        activeAssistantIdRef.current = null;
        activeStreamCleanup.current = null;
        setIsRunning(false);
        unsubProgress?.();
        unsubToken();
        unsubDone();
      }
    } else {
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === assistantMsgId
            ? { ...msg, liveProgress: null, error: toUserSafeError('unavailable', 'chat') }
            : msg
        )
      );
      activeAssistantIdRef.current = null;
      setIsRunning(false);
    }
  };

  return (
    <main className="gb-assistant" data-purpose="main-chat-viewport">
      <header className="gb-assistant-header">
        <div>
          <h1>Assistant</h1>
          <p>Your private workspace</p>
        </div>
        <div className="gb-assistant-tools">
          <Badge tone={hasLocalModel ? 'success' : 'info'}>
            {modelChecked ? (hasLocalModel ? 'Local AI ready' : 'Search only') : 'Checking model…'}
          </Badge>
          {contextToggle}
        </div>
      </header>

      <div className="gb-conversation" data-purpose="conversation-stream" aria-label="Conversation" tabIndex={0}>
        <div className="gb-conversation-inner">
          {messages.length === 0 ? (
            <section className="gb-assistant-welcome">
              <Brand />
              <h2>
                Good to see you <span>again.</span>
              </h2>
              <p>
                Ask a question, find something in your knowledge,
                <br />
                or continue where you left off.
              </p>
              <div className="gb-welcome-actions">
                <button onClick={onAddFolder}>
                  <FolderPlus size={22} />
                  <strong>Add a folder</strong>
                  <span>Make local files searchable</span>
                </button>
                <button
                  onClick={() =>
                    document.querySelector<HTMLTextAreaElement>('[aria-label="Ask GhostBrain"]')?.focus()
                  }
                >
                  <Search size={22} />
                  <strong>Search knowledge</strong>
                  <span>Find answers in your sources</span>
                </button>
                <button onClick={handleOpenSettingsTab}>
                  <Cpu size={22} />
                  <strong>Manage your AI</strong>
                  <span>Choose a local model</span>
                </button>
              </div>
              <p className="gb-index-note">
                {indexedChunks
                  ? `${indexedChunks.toLocaleString()} searchable section${indexedChunks === 1 ? '' : 's'} available.`
                  : 'No searchable sections yet. Add a folder to search your knowledge.'}
              </p>
              {indexedChunks > 0 && (
                <div className="gb-starters" aria-label="Suggested prompts">
                  {STARTER_PROMPTS.map((starter) => (
                    <Button
                      key={starter}
                      variant="secondary"
                      onClick={() => {
                        setPromptInput(starter);
                        document.querySelector<HTMLTextAreaElement>('[aria-label="Ask GhostBrain"]')?.focus();
                      }}
                    >
                      {starter}
                      <ArrowRight size={14} />
                    </Button>
                  ))}
                </div>
              )}
            </section>
          ) : (
            messages.map((msg, index) => {
              const prevUserMsg =
                msg.sender === 'assistant'
                  ? messages.slice(0, index).reverse().find((item) => item.sender === 'user')
                  : undefined;
              const showCopyDraft =
                msg.sender === 'assistant' && Boolean(msg.text) && isDraftMessage(msg, prevUserMsg?.text);
              const citationsToRender: CitationItem[] =
                msg.citationItems && msg.citationItems.length > 0
                  ? msg.citationItems.slice(0, 4)
                  : (msg.sourceDocs || []).filter(Boolean).slice(0, 4).map((doc, idx) => ({
                      tag: `[S${idx + 1}]`,
                      relPath: doc,
                      fileName: sourceName(doc),
                      sectionOrPage: null,
                      score: 0
                    }));

              return (
                <article
                  key={msg.id}
                  className={`gb-message gb-message-${msg.sender}`}
                  data-purpose={`message-bubble-${msg.id}`}
                  data-last-progress={(msg.lastProgressTrace || []).join(',')}
                >
                  {msg.sender === 'user' ? (
                    <div className="gb-user-message">{msg.text}</div>
                  ) : (
                    <div className="gb-response-card">
                      <header>
                        <strong>{isSearchResponse(msg.text) ? 'Search results' : 'GhostBrain'}</strong>
                        <div className="gb-row" style={{ gap: '8px' }}>
                          {showCopyDraft && (
                            <Button
                              variant="primary"
                              data-purpose="copy-draft-btn"
                              onClick={() => void handleCopy(msg.id, readableMessage(msg.text, msg.sourceDocs), true)}
                            >
                              {copiedDraftId === msg.id ? <Check size={14} /> : <Copy size={14} />}
                              {copiedDraftId === msg.id ? 'Copied!' : 'Copy Draft'}
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            disabled={!msg.text}
                            onClick={() => void handleCopy(msg.id, readableMessage(msg.text, msg.sourceDocs))}
                          >
                            {copiedId === msg.id ? <Check size={14} /> : <Copy size={14} />}
                            {copiedId === msg.id ? 'Copied!' : 'Copy'}
                          </Button>
                        </div>
                      </header>

                      {msg.liveProgress && (
                        <div
                          className="gb-search-disclosure"
                          role="status"
                          data-purpose="rag-progress-status"
                          style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                        >
                          <Sparkles size={13} />
                          <span>{msg.liveProgress.label}</span>
                        </div>
                      )}

                      {isSearchResponse(msg.text) && (
                        <p className="gb-search-disclosure">Retrieved excerpts · not an AI-generated answer</p>
                      )}

                      {msg.error && (
                        <UserErrorBanner
                          error={msg.error}
                          onAction={() => {
                            if (msg.error?.code === 'MODEL_OUT_OF_MEMORY') {
                              handleOpenSettingsTab();
                            } else if (prevUserMsg) {
                              void handleRunPrompt(prevUserMsg.text);
                            }
                          }}
                        />
                      )}

                      {msg.text ? (
                        <MessageContent
                          text={msg.text}
                          paths={msg.sourceDocs}
                          citations={citationsToRender}
                          onCitationClick={onCitationClick}
                        />
                      ) : (
                        !msg.error && !msg.liveProgress && (
                          <p role="status" className="gb-muted">
                            Working on your request…
                          </p>
                        )
                      )}

                      {citationsToRender.length > 0 && (
                        <div className="gb-citations" aria-label="Sources">
                          {citationsToRender.map((cite, idx) => (
                            <Button
                              key={`${cite.relPath}-${idx}`}
                              variant="secondary"
                              data-purpose="citation-pill"
                              data-citation-tag={cite.tag}
                              onClick={() =>
                                onCitationClick?.({ path: cite.relPath, excerpt: cite.text })
                              }
                            >
                              {cite.tag} {cite.fileName}
                              {cite.sectionOrPage ? ` · ${cite.sectionOrPage}` : ''}
                            </Button>
                          ))}
                        </div>
                      )}

                      {msg.chunks?.length || msg.inferenceTime ? (
                        <details className="gb-retrieval-details">
                          <summary>Retrieval details</summary>
                          {msg.inferenceTime && <p>{msg.inferenceTime}</p>}
                          {msg.chunks?.map((chunk, i) => (
                            <p key={i}>
                              {chunk.filename} · {chunk.scoreMetric}
                            </p>
                          ))}
                        </details>
                      ) : null}
                    </div>
                  )}
                </article>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      <div className="gb-assistant-bottom">
        {modelChecked && !hasLocalModel && !isBannerDismissed && (
          <ModelSetupBanner onSetup={handleOpenSettingsTab} onDismiss={() => setIsBannerDismissed(true)} />
        )}

        {/* Open-File Focus Scope Pill & Contextual Office Action Chips (hidden when no file is open) */}
        {activeFilePath && (
          <div
            className="gb-composer-wrap"
            data-purpose="focus-scope-bar"
            style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '8px' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              {scope === 'active_file' ? (
                <div
                  className="gb-scope-pill"
                  data-purpose="scope-this-file-btn"
                  data-variant="primary"
                >
                  <FileText size={13} aria-hidden="true" />
                  <span>
                    Scoped to: <strong>{sourceName(activeFilePath)}</strong>
                  </span>
                  <button
                    type="button"
                    className="gb-scope-pill-dismiss"
                    data-purpose="scope-all-folders-btn"
                    aria-label="Clear file scope and search all folders"
                    title="Search all folders instead"
                    onClick={() => setScope('all_folders')}
                  >
                    <X size={12} aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <Button
                  variant="secondary"
                  data-purpose="scope-this-file-btn"
                  style={{ minHeight: '30px', padding: '0 10px', fontSize: '12px' }}
                  onClick={() => setScope('active_file')}
                >
                  <FileText size={13} /> Focus: {sourceName(activeFilePath)}
                </Button>
              )}

              <div
                data-purpose="office-action-chips"
                style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}
              >
                {OFFICE_ACTION_CHIPS.map((chip) => (
                  <Button
                    key={chip}
                    variant="secondary"
                    data-purpose="office-action-chip"
                    disabled={isRunning}
                    style={{ minHeight: '30px', padding: '0 10px', fontSize: '12px' }}
                    onClick={() =>
                      void handleRunPrompt(chip, { scope: 'active_file', activeFilePath })
                    }
                  >
                    {chip}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        )}

        <Composer
          value={promptInput}
          onChange={setPromptInput}
          onSubmit={() => void handleRunPrompt()}
          onStop={handleStopStream}
          busy={isRunning}
          modelReady={hasLocalModel}
        />
        {messages.length > 0 && (
          <div className="gb-chat-actions">
            <Button variant="ghost" disabled={isRunning} onClick={() => setClearOpen(true)}>
              Clear conversation
            </Button>
          </div>
        )}
      </div>

      <Dialog
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        title="Clear this conversation?"
        description="This archives the conversation and clears it from the timeline. Your original files are not changed."
      >
        <div className="gb-row">
          <Button variant="secondary" onClick={() => setClearOpen(false)}>
            Keep conversation
          </Button>
          <Button variant="danger" onClick={() => void handleClearHistory()}>
            Clear saved conversation
          </Button>
        </div>
        {clearError && <p role="alert">{clearError}</p>}
      </Dialog>
    </main>
  );
};
