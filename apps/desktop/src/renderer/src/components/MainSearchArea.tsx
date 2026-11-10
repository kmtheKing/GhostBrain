import React, { useState, useRef, useEffect } from 'react';
import { Search, FolderPlus, Check, Copy, ArrowRight, Cpu } from 'lucide-react';
import {Brand,Button,Badge,Dialog} from '../../../../../web/src/ui';
import {Composer} from './Composer';
import {ModelSetupBanner} from './ModelSetupBanner';
import {MessageContent,readableMessage,isSearchResponse,sourceName} from './MessageContent';
import './assistant.css';
import type { ChatTokenPayload, ChatDonePayload } from '@ghostbrain/shared-types';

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
  chunks?: RetrievedChunk[];
  inferenceTime?: string;
  error?: string;
}

interface MainSearchAreaProps {
  onCitationClick?: (citation: string) => void;
  onOpenSettings?: () => void;
  onAddFolder: () => void;
  contextToggle?: React.ReactNode;
  indexedChunks: number;
}

export const MainSearchArea: React.FC<MainSearchAreaProps> = ({ onCitationClick, onOpenSettings, onAddFolder, contextToggle, indexedChunks }) => {
  const [modelChecked,setModelChecked]=useState(false);
  const [clearOpen,setClearOpen]=useState(false);
  const [clearError,setClearError]=useState('');
  const activeStreamCleanup=useRef<(()=>void)|null>(null);
  useEffect(()=>()=>activeStreamCleanup.current?.(),[]);
  const [promptInput, setPromptInput] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [hasLocalModel, setHasLocalModel] = useState<boolean>(false);

  const [isBannerDismissed, setIsBannerDismissed] = useState<boolean>(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const checkModel = async () => {
      if (window.ghostbrain?.getSystemTelemetry) {
        try {
          const sys = await window.ghostbrain.getSystemTelemetry();
          setHasLocalModel(Boolean(sys.isModelOnline));
          setModelChecked(true);
        } catch {}
      }

    };
    checkModel();
    const interval = setInterval(checkModel, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleOpenSettingsTab = () => {
    if (onOpenSettings) {
      onOpenSettings();
    } else {
      const btn = document.querySelector('[data-purpose="settings-trigger"]') as HTMLButtonElement | null;
      if (btn) {
        btn.click();
      }
    }
    window.dispatchEvent(new CustomEvent('ghostbrain:open-settings', { detail: { tab: 'llm' } }));
  };

  // Full continuous conversation stream loaded from SQLite
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const activeThoughtsRef = useRef<string[]>([]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
  };

  useEffect(() => {
    if(messages.length) scrollToBottom();
  }, [messages, isRunning]);

  // Auto-load continuous chat timeline on app boot
  useEffect(() => {
    if (window.ghostbrain?.getChatHistory) {
      window.ghostbrain.getChatHistory().then((history: any[]) => {
        if (Array.isArray(history) && history.length > 0) {
          setMessages(
            history.map((h) => ({
              id: h.id,
              sender: h.role === 'user' ? 'user' : 'assistant',
              text: h.content,
              thoughts: h.thoughts,
              toolCalls: h.toolCalls,
              sourceDocs: h.citations?.map((c: any) => c.relPath || c.docPath),
              chunks: h.citations?.map((c: any) => ({
                filename: (c.relPath || c.docPath || 'document').split(/[/\\]/).pop(),
                type: 'document',
                score: Number((c.score || 0).toFixed(3)),
                scoreMetric: `Score: ${(c.score || 0).toFixed(3)}`,
                snippet: c.text || ''
              }))
            }))
          );
        }
      }).catch(console.error);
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
            updated[lastIdx] = {
              ...target,
              thoughts: [...currentThoughts, step]
            };
          }
          return updated;
        });
      });
      return () => unsub?.();
    }
  }, []);

  // Listen to incoming remote messages from web remote
  useEffect(() => {
    if (window.ghostbrain?.onRemoteMessage) {
      const unsub = window.ghostbrain.onRemoteMessage((remoteMsg: any) => {
        if (!remoteMsg || !remoteMsg.id) return;
        setMessages((prev) => {
          if (prev.some((m) => m.id === remoteMsg.id)) return prev;
          return [
            ...prev,
            {
              id: remoteMsg.id,
              sender: remoteMsg.role === 'user' ? 'user' : 'assistant',
              text: remoteMsg.content,
              thoughts: remoteMsg.thoughts,
              sourceDocs: remoteMsg.citations?.map((c: any) => c.relPath || c.docPath),
              chunks: remoteMsg.citations?.map((c: any) => ({
                filename: (c.relPath || c.docPath || 'document').split(/[/\\]/).pop(),
                type: 'document',
                score: Number((c.score || 0).toFixed(3)),
                scoreMetric: `Score: ${(c.score || 0).toFixed(3)}`,
                snippet: c.text || ''
              }))
            }
          ];
        });
      });
      return () => unsub?.();
    }
  }, []);

  const handleCopy = async (id: string, text: string) => {
    try { await navigator.clipboard.writeText(text); } catch { return; }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleClearHistory = async () => {
    try {
      if (!window.ghostbrain?.clearChatHistory) throw new Error('Bridge unavailable');
      const cleared=await window.ghostbrain.clearChatHistory();
      if(!cleared)throw new Error('Clear failed');
      setMessages([]);setClearError('');setClearOpen(false);
    } catch {setClearError('Could not clear the saved conversation. Please try again.');}
  };

  const handleRunPrompt = async (queryText?: string) => {
    const textToSend = typeof queryText === 'string' ? queryText : promptInput;
    if (!textToSend.trim() || isRunning) return;

    const userMsgId = `user-${Date.now()}`;
    const assistantMsgId = `assistant-${Date.now()}`;
    activeThoughtsRef.current = [];

    // Save user message to SQLite immediately
    if (window.ghostbrain?.saveChatMessage) {
      window.ghostbrain.saveChatMessage({
        id: userMsgId,
        role: 'user',
        content: textToSend.trim(),
        createdAt: Date.now()
      }).catch(console.error);
    }

    setMessages((prev) => [
      ...prev,
      {
        id: userMsgId,
        sender: 'user',
        text: textToSend.trim()
      },
      {
        id: assistantMsgId,
        sender: 'assistant',
        text: '',
        thoughts: [],
        chunks: []
      }
    ]);
    setPromptInput('');
    setIsRunning(true);

    const startTime = Date.now();

    // Stream AI response via WorkerManager off-main-thread RAG Worker (which performs intent-gated context retrieval)
    if (window.ghostbrain?.ask) {
      let accumulatedText = '';

      const unsubToken = window.ghostbrain.onChatToken((payload: ChatTokenPayload) => {
        accumulatedText += payload.delta;
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantMsgId ? { ...msg, text: accumulatedText } : msg
          )
        );
      });

      const unsubDone = window.ghostbrain.onChatDone((payload: ChatDonePayload) => {
        const elapsed = Date.now() - startTime;
        const citations = Array.isArray(payload.citations) ? payload.citations : [];
        const gatedDocs = citations.map((c: any) => c.relPath || c.docPath).filter(Boolean);
        const gatedChunks: RetrievedChunk[] = citations.map((c: any) => ({
          filename: (c.relPath || c.docPath || 'document').split(/[/\\]/).pop() || 'document',
          type: 'document',
          score: Number((c.score || 0).toFixed(3)),
          scoreMetric: `RRF Score: ${(c.score || 0).toFixed(3)}`,
          snippet: c.text || ''
        }));

        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantMsgId
              ? {
                  ...msg,
                  inferenceTime: `${payload.latencyMs || elapsed}ms response time`,
                  sourceDocs: gatedDocs,
                  chunks: gatedChunks
                }
              : msg
          )
        );
        setIsRunning(false);

        // Persist completed assistant message to SQLite
        if (window.ghostbrain?.saveChatMessage) {
          window.ghostbrain.saveChatMessage({
            id: assistantMsgId,
            role: 'assistant',
            content: accumulatedText,
            thoughts: activeThoughtsRef.current,
            citations: payload.citations,
            createdAt: Date.now()
          }).catch(console.error);
        }

        unsubToken();
        unsubDone();
      });

      activeStreamCleanup.current=()=>{unsubToken();unsubDone()};
      try {
        await window.ghostbrain.ask({ query: textToSend.trim() });
      } catch (err: any) {
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantMsgId
              ? {
                  ...msg,
                  text: accumulatedText,
                  error: err instanceof Error ? err.message : String(err)
                }
              : msg
          )
        );
        setIsRunning(false);
        unsubToken();
        unsubDone();
      }
    } else {
      setMessages(prev => prev.map(msg => msg.id === assistantMsgId
        ? { ...msg, error: 'Desktop engine connection unavailable. Restart GhostBrain to restore the IPC bridge.' }
        : msg));
      setIsRunning(false);
    }
  };

  return (
    <main className="gb-assistant" data-purpose="main-chat-viewport">
      <header className="gb-assistant-header"><div><h1>Assistant</h1><p>Your private workspace</p></div><div className="gb-assistant-tools"><Badge tone={hasLocalModel?'success':'info'}>{modelChecked?(hasLocalModel?'Local model ready':'Search only'):'Checking model…'}</Badge>{contextToggle}</div></header>
      <div className="gb-conversation" data-purpose="conversation-stream" aria-label="Conversation" tabIndex={0}>
        <div className="gb-conversation-inner">
        {messages.length===0?<section className="gb-assistant-welcome"><Brand/><h2>Good to see you <span>again.</span></h2><p>Ask a question, find something in your knowledge,<br/>or continue where you left off.</p><div className="gb-welcome-actions">
          <button onClick={onAddFolder}><FolderPlus size={22}/><strong>Add a folder</strong><span>Make local files searchable</span></button>
          <button onClick={()=>document.querySelector<HTMLTextAreaElement>('[aria-label="Ask GhostBrain"]')?.focus()}><Search size={22}/><strong>Search knowledge</strong><span>Find answers in your sources</span></button>
          <button onClick={handleOpenSettingsTab}><Cpu size={22}/><strong>Manage your AI</strong><span>Choose a local model</span></button>
        </div><p className="gb-index-note">{indexedChunks===null?'Checking your knowledge…':indexedChunks?`${indexedChunks} searchable section${indexedChunks===1?'':'s'} available.`:'No searchable sections yet. Add a folder to search your knowledge.'}</p>
        {indexedChunks!==null&&indexedChunks>0&&<div className="gb-starters" aria-label="Suggested searches">{['Find project notes','Search for a code identifier'].map(starter=><Button key={starter} variant="secondary" onClick={()=>{setPromptInput(starter);document.querySelector<HTMLTextAreaElement>('[aria-label="Ask GhostBrain"]')?.focus()}}>{starter}<ArrowRight size={14}/></Button>)}</div>}</section>:
          messages.map((msg,index)=><article key={msg.id} className={`gb-message gb-message-${msg.sender}`} data-purpose={`message-bubble-${msg.id}`}>
            {msg.sender==='user'?<div className="gb-user-message">{msg.text}</div>:<div className="gb-response-card"><header><strong>{isSearchResponse(msg.text)?'Search results':'GhostBrain'}</strong><Button variant="ghost" disabled={!msg.text} onClick={()=>handleCopy(msg.id,readableMessage(msg.text,msg.sourceDocs))}>{copiedId===msg.id?<Check size={14}/>:<Copy size={14}/>} {copiedId===msg.id?'Copied':'Copy'}</Button></header>
              {isSearchResponse(msg.text)&&<p className="gb-search-disclosure">Retrieved excerpts · not an AI-generated answer</p>}
              {msg.error&&<div className="gb-message-error" role="alert"><strong>Couldn’t complete this request.</strong><p>Check your local model and knowledge sources, then try again.</p><Button variant="secondary" disabled={isRunning} onClick={()=>{const question=messages.slice(0,index).reverse().find(item=>item.sender==='user');if(question)void handleRunPrompt(question.text)}}>Retry question</Button></div>}
              {msg.text?<MessageContent text={msg.text} paths={msg.sourceDocs}/>:!msg.error&&<p role="status" className="gb-muted">Working on your request…</p>}
              {!!msg.sourceDocs?.filter(Boolean).length&&<div className="gb-citations" aria-label="Sources">{msg.sourceDocs.filter(Boolean).map((doc,idx)=><Button key={`${doc}-${idx}`} variant="secondary" onClick={()=>onCitationClick?.(doc)}>[S{idx+1}] {sourceName(doc)}</Button>)}</div>}
              {(msg.chunks?.length||msg.inferenceTime)?<details className="gb-retrieval-details"><summary>Retrieval details</summary>{msg.inferenceTime&&<p>{msg.inferenceTime}</p>}{msg.chunks?.map((chunk,i)=><p key={i}>{chunk.filename} · {chunk.scoreMetric}</p>)}</details>:null}
            </div>}
          </article>)}
        <div ref={messagesEndRef}/>
        </div>
      </div>
      <div className="gb-assistant-bottom">
        {modelChecked&&!hasLocalModel&&!isBannerDismissed&&<ModelSetupBanner onSetup={handleOpenSettingsTab} onDismiss={()=>setIsBannerDismissed(true)}/>}
        <Composer value={promptInput} onChange={setPromptInput} onSubmit={()=>void handleRunPrompt()} busy={isRunning} modelReady={hasLocalModel}/>
        {messages.length>0&&<div className="gb-chat-actions"><Button variant="ghost" disabled={isRunning} onClick={()=>setClearOpen(true)}>Clear conversation</Button></div>}
      </div>
      <Dialog open={clearOpen} onClose={()=>setClearOpen(false)} title="Clear this conversation?" description="This archives the conversation and clears it from the timeline. Your original files are not changed."><div className="gb-row"><Button variant="secondary" onClick={()=>setClearOpen(false)}>Keep conversation</Button><Button variant="danger" onClick={()=>void handleClearHistory()}>Clear saved conversation</Button></div>{clearError&&<p role="alert">{clearError}</p>}</Dialog>
    </main>
  );
};



