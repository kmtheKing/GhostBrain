import { useState, type FormEvent } from 'react';
import {
  Activity,
  ArrowRight,
  ArrowUp,
  Clock,
  Cpu,
  FileText,
  HardDrive,
  Library,
  Lock,
  MessageSquare,
  Monitor,
  MoreHorizontal,
  Phone,
  Send,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import { Button, Dialog, Drawer, EmptyState } from '../../ui';
import { useRelayClient } from '../../hooks/useRelayClient';
import { relayClient } from '../../lib/relay-client';
import {
  citationName,
  formatQuickNotePayload,
  getRemoteStatusDisplay,
  readableRemoteMessage,
} from './remote-presentation';
import { UserErrorBanner } from '../common/UserErrorBanner';
import { logWebDiagnostic, toUserSafeError, type UserSafeError } from '../../lib/errors';

export type RemoteTab = 'chat' | 'knowledge' | 'devices' | 'system' | 'more';

export const REMOTE_TABS = [
  { id: 'chat', name: 'Chat', Icon: MessageSquare },
  { id: 'knowledge', name: 'Knowledge', Icon: Library },
  { id: 'devices', name: 'Devices', Icon: Monitor },
  { id: 'system', name: 'System', Icon: Cpu },
  { id: 'more', name: 'More', Icon: MoreHorizontal },
] as const;

const STATUS_PILL_STYLES = {
  connected: 'border-[#B8CCB6] bg-[#E2ECE0] text-[#1C3B28]',
  connecting: 'border-[#DFC996] bg-[#FAF3DF] text-[#5C410C]',
  offline: 'border-[#CFD5CB] bg-[#EFF1EB] text-[#333C31]',
  revoked: 'border-[#E5B4B4] bg-[#FEF2F2] text-[#991B1B]',
  unpaired: 'border-[#CFD5CB] bg-[#F1F2ED] text-[#333C31]',
} as const;

const STATUS_DOT_STYLES = {
  connected: 'bg-[#2E7D4A]',
  connecting: 'bg-[#B4831D] animate-pulse',
  offline: 'bg-[#7A8276]',
  revoked: 'bg-[#B91C1C]',
  unpaired: 'bg-[#8E968A]',
} as const;

export function MobileRemote({
  onOpenConnectModal,
  initialPairingError = null,
  onClearPairingError,
}: {
  onOpenConnectModal: () => void;
  initialPairingError?: UserSafeError | null;
  onClearPairingError?: () => void;
}) {
  const remote = useRelayClient({ autoConnect: true });
  const [section, setSection] = useState<RemoteTab>('chat');
  const [input, setInput] = useState('');
  const [filter, setFilter] = useState('');
  const [error, setError] = useState<UserSafeError | null>(null);
  const [source, setSource] = useState<any>(null);
  const [confirm, setConfirm] = useState<'clear' | 'forget' | null>(null);
  const [busy, setBusy] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [noteStatus, setNoteStatus] = useState('');

  const connected = remote.status === 'connected';
  const connecting = remote.status === 'connecting' || remote.status === 'handshaking';
  const statusDisplay = getRemoteStatusDisplay({
    status: remote.status,
    paired: remote.paired,
    revoked: remote.revoked,
  });

  // Deduplicated citations received from authenticated desktop answers
  const citations = remote.timeline.flatMap((message) => message.citations || []);
  const uniqueCitations = citations.filter(
    (citation, index) =>
      citations.findIndex(
        (other) =>
          citationName(other) === citationName(citation) &&
          other?.chunkId === citation?.chunkId
      ) === index
  );
  const filteredCitations = uniqueCitations.filter((c) =>
    citationName(c).toLowerCase().includes(filter.trim().toLowerCase())
  );

  const send = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!input.trim() || !connected || remote.isStreaming) return;
    try {
      await remote.sendQuery(input.trim());
      setInput('');
      setError(null);
    } catch (cause) {
      setError(logWebDiagnostic('remote:send', cause));
    }
  };

  const sendNoteToPc = async (event: FormEvent) => {
    event.preventDefault();
    if (!noteBody.trim() || !remote.paired) return;
    try {
      setError(null);
      setNoteStatus('');
      const payload = formatQuickNotePayload(noteTitle, noteBody);
      const outcome = await relayClient.sendOrQueueNote(noteTitle, noteBody, payload);
      setNoteTitle('');
      setNoteBody('');
      setNoteOpen(false);
      setNoteStatus(
        outcome === 'sent'
          ? 'Note sent securely to your PC.'
          : 'Note saved offline. It will sync automatically when your PC reconnects.'
      );
      setTimeout(() => setNoteStatus(''), 5000);
    } catch (cause) {
      setError(logWebDiagnostic('remote:send-note', cause));
    }
  };

  const reconnect = async () => {
    setError(null);
    onClearPairingError?.();
    try {
      await remote.connect();
    } catch (cause) {
      setError(logWebDiagnostic('remote:reconnect', cause));
    }
  };

  const finish = async () => {
    setBusy(true);
    setError(null);
    try {
      if (confirm === 'clear') {
        await remote.clearTimeline();
      } else {
        remote.forgetPairing();
        setSource(null);
        setInput('');
      }
      setConfirm(null);
    } catch (cause) {
      setError(logWebDiagnostic('remote:action', cause));
    } finally {
      setBusy(false);
    }
  };

  // Live telemetry from paired PC (no fake fallback values)
  const telemetry = remote.telemetry;
  const cpuPct = telemetry ? Math.round(telemetry.cpuLoad) : null;
  const totalRamGb = telemetry ? (telemetry.totalRamMB / 1024).toFixed(1) : null;
  const usedRamGb = telemetry ? (telemetry.usedRamMB / 1024).toFixed(1) : null;
  const ramPct =
    telemetry && telemetry.totalRamMB > 0
      ? Math.round((telemetry.usedRamMB / telemetry.totalRamMB) * 100)
      : null;
  const gpuTelemetry = telemetry?.gpu;
  const gpuVramGb =
    gpuTelemetry?.dedicatedVramMB && gpuTelemetry.dedicatedVramMB > 0
      ? (gpuTelemetry.dedicatedVramMB / 1024).toFixed(1)
      : null;

  const sourceExcerpt =
    source && (source.snippet || source.text || source.excerpt || source.content);

  return (
    <div className="remote-v4 h-[100dvh] w-full bg-[#F2F2EC] text-[#222820] flex flex-col overflow-hidden">
      {/* Responsive container: edge-to-edge on mobile, comfortable reading column on desktop */}
      <div className="w-full max-w-2xl lg:max-w-3xl mx-auto h-full bg-[#FBFAF7] md:border-x md:border-[#DCDED5] flex flex-col overflow-hidden">
        {/* Top Header */}
        <header className="flex items-center justify-between gap-3 px-4 sm:px-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 bg-[#FFFDF8] border-b border-[#DCDED5] shrink-0">
          <div className="flex items-center gap-2.5 font-bold text-base text-[#222820] min-w-0">
            <img
              src="/assets/logo.png"
              alt="GhostBrain brand mark"
              width={26}
              height={26}
              className="w-6 h-6 object-contain shrink-0"
            />
            <span className="truncate">GhostBrain</span>
          </div>

          <button
            type="button"
            onClick={() => setSection('devices')}
            className={`shrink-0 border px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${STATUS_PILL_STYLES[statusDisplay.tone]}`}
            aria-label={`Connection status: ${statusDisplay.badge}`}
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${STATUS_DOT_STYLES[statusDisplay.tone]}`}
              aria-hidden="true"
            />
            {remote.status === 'handshaking' && (
              <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
            )}
            <span>{statusDisplay.badge}</span>
          </button>
        </header>

        {/* Active Tab Screen Content Area */}
        <main className="flex-1 min-h-0 px-4 sm:px-6 py-4 overflow-y-auto flex flex-col">
          {(error || initialPairingError || remote.error) && (
            <div className="mb-3">
              <UserErrorBanner
                variant="light"
                error={
                  error ||
                  initialPairingError ||
                  toUserSafeError(remote.error, 'remote-relay')
                }
                onAction={(err) => {
                  if (err.code === 'REMOTE_PAIRING_EXPIRED' || remote.revoked) {
                    setError(null);
                    onClearPairingError?.();
                    onOpenConnectModal();
                  } else {
                    void reconnect();
                  }
                }}
                onDismiss={() => {
                  setError(null);
                  onClearPairingError?.();
                }}
              />
            </div>
          )}

          {/* TAB 1: CHAT */}
          {section === 'chat' && (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="pb-3 border-b border-[#DCDED5] mb-4 flex items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <h1 className="text-xl font-bold text-[#222820] tracking-tight">Chat</h1>
                  <p className="text-xs text-[#565F53]">
                    {connected
                      ? 'End-to-end encrypted answers from your desktop files.'
                      : remote.paired
                      ? statusDisplay.label
                      : 'Connect your phone to query your local GhostBrain library.'}
                  </p>
                </div>

                {remote.paired && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      data-purpose="open-note-capture-btn"
                      onClick={() => {
                        setNoteOpen((v) => !v);
                        setNoteStatus('');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E2ECE0] text-[#1C3B28] border border-[#B8CCB6] text-xs font-semibold hover:bg-[#D5E4D3] transition-colors cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Send Note</span>
                      {remote.queuedNotes.length > 0 && (
                        <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#23442F] text-white text-[10px] font-bold">
                          {remote.queuedNotes.length}
                        </span>
                      )}
                    </button>
                    {connected && remote.timeline.length > 0 && (
                      <button
                        type="button"
                        disabled={remote.isStreaming}
                        onClick={() => setConfirm('clear')}
                        className="text-xs text-[#565F53] hover:text-[#222820] underline cursor-pointer disabled:opacity-50"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                )}
              </div>

              {noteStatus && (
                <div
                  role="status"
                  className="mb-3 px-3 py-2 rounded-lg bg-[#E5EEE3] border border-[#D4E1D4] text-[#234730] text-xs font-medium"
                >
                  {noteStatus}
                </div>
              )}

              {remote.paired && noteOpen && (
                <form
                  data-purpose="note-capture-form"
                  onSubmit={sendNoteToPc}
                  className="mb-4 p-3.5 rounded-xl bg-[#FFFDF9] border border-[#D4E1D4] space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#222820]">
                      Send Note to PC
                    </span>
                    {!connected && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FAF4E4] border border-[#E6D6B0] text-[#6B4F14] text-[10px] font-semibold">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        Queues offline
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    placeholder="Note title (optional)"
                    className="w-full px-3 py-2 rounded-lg bg-[#FBFAF7] border border-[#DCDED5] text-[16px] text-[#222820] placeholder:text-[#6B7468] outline-none focus:border-[#2F513B]"
                  />
                  <textarea
                    rows={3}
                    data-purpose="note-capture-input"
                    value={noteBody}
                    onChange={(e) => setNoteBody(e.target.value)}
                    placeholder="Type a note to save as .md inside your PC watched folder…"
                    className="w-full px-3 py-2 rounded-lg bg-[#FBFAF7] border border-[#DCDED5] text-[16px] text-[#222820] placeholder:text-[#6B7468] outline-none focus:border-[#2F513B] resize-none"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setNoteOpen(false)}
                      className="px-3.5 py-2 rounded-lg border border-[#BFC9BC] bg-white text-xs font-semibold text-[#1F2A22] hover:bg-[#EEF2EC] cursor-pointer transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      data-purpose="send-note-to-pc-btn"
                      disabled={!noteBody.trim()}
                      className="px-4 py-2 rounded-lg bg-[#23442F] text-white text-xs font-semibold hover:bg-[#1B3524] disabled:bg-[#D8DFD6] disabled:text-[#4B5548] disabled:opacity-100 cursor-pointer transition-colors"
                    >
                      {connected && !remote.isStreaming ? 'Send Note to PC' : 'Queue Note'}
                    </button>
                  </div>
                </form>
              )}

              {/* Persistent Offline Outbox Queue */}
              {remote.queuedNotes.length > 0 && (
                <div className="mb-4 space-y-2" aria-label="Queued offline notes">
                  {remote.queuedNotes.map((note) => (
                    <div
                      key={note.id}
                      className="p-3 rounded-xl bg-[#FAF6EA] border border-[#E6D6B0] flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[#222820] truncate">
                            {note.title}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFFDF8] border border-[#DEC999] text-[#6B4F14] text-[10px] font-semibold">
                            <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>Queued · Will sync on reconnect</span>
                          </span>
                        </div>
                        <p className="text-xs text-[#565F53] line-clamp-2 break-words">
                          {note.body}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => relayClient.removeQueuedNote(note.id)}
                        className="shrink-0 p-1 rounded-md text-[#6B4F14] hover:bg-[#EFE5CA] transition-colors cursor-pointer"
                        aria-label={`Remove queued note ${note.title}`}
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Main Chat Body */}
              <div className="flex-1 overflow-y-auto pb-4">
                {!remote.paired ? (
                  /* Purposeful First-Run Pairing Card (no fake conversations) */
                  <section
                    aria-labelledby="pair-card-heading"
                    className="my-2 p-5 sm:p-6 rounded-2xl bg-[#FFFDF9] border border-[#DCDED5] space-y-5"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#E5EEE3] text-[#2F513B] flex items-center justify-center shrink-0">
                        <Shield className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div className="space-y-1">
                        <h2
                          id="pair-card-heading"
                          className="text-lg font-bold text-[#222820] tracking-tight"
                        >
                          {remote.revoked ? 'Re-pair with Your PC' : 'Pair with Your PC'}
                        </h2>
                        <p className="text-sm text-[#565F53] leading-relaxed">
                          {remote.revoked
                            ? 'This browser was revoked on your desktop. Create a fresh invitation code to reconnect.'
                            : 'Ask questions against your local files from anywhere over a zero-knowledge encrypted relay.'}
                        </p>
                      </div>
                    </div>

                    <ol className="space-y-3 border-t border-[#EAECE4] pt-4 text-sm text-[#222820]">
                      <li className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-[#E5EEE3] text-[#2F513B] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                          1
                        </span>
                        <span>
                          Open <strong>GhostBrain Desktop</strong> on your PC and make sure it is running.
                        </span>
                      </li>
                      <li className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-[#E5EEE3] text-[#2F513B] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                          2
                        </span>
                        <span>
                          Open <strong>Connected Devices</strong> and select <strong>Pair New Device</strong>.
                        </span>
                      </li>
                      <li className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-[#E5EEE3] text-[#2F513B] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                          3
                        </span>
                        <span>
                          Scan the QR code with your phone camera, or enter the{' '}
                          <span className="font-mono text-xs bg-[#F0F2EC] px-1.5 py-0.5 rounded border border-[#DCDED5]">
                            GB-XXXX-XXXX
                          </span>{' '}
                          code below.
                        </span>
                      </li>
                    </ol>

                    <div className="pt-1 flex flex-col sm:flex-row sm:items-center gap-3">
                      <button
                        type="button"
                        onClick={onOpenConnectModal}
                        className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#23442F] text-white text-sm font-semibold hover:bg-[#1B3524] transition-colors cursor-pointer shadow-sm"
                      >
                        <Phone className="w-4 h-4" aria-hidden="true" />
                        <span>Enter Pairing Code</span>
                      </button>
                      <span className="text-xs text-[#4C5549] flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-[#23442F] shrink-0" aria-hidden="true" />
                        Keys never leave your devices.
                      </span>
                    </div>
                  </section>
                ) : connected && remote.timeline.length > 0 ? (
                  <div className="space-y-3">
                    {remote.timeline.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          msg.role === 'user' ? 'items-end' : 'items-start'
                        }`}
                      >
                        {msg.role === 'user' ? (
                          <div className="bg-[#E6EEE4] text-[#263B29] border border-[#D3E1D0] px-3.5 py-2.5 rounded-2xl rounded-tr-sm text-sm font-medium max-w-[88%] leading-relaxed whitespace-pre-wrap break-words">
                            {readableRemoteMessage(msg.content, msg.citations)}
                          </div>
                        ) : (
                          <div className="bg-[#FFFDF9] text-[#222820] border border-[#DCDED5] p-3.5 rounded-2xl rounded-tl-sm text-sm max-w-[92%] space-y-2.5">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-[#2F513B]">
                              <Sparkles className="w-3.5 h-3.5 text-[#2F513B]" aria-hidden="true" />
                              <span>GhostBrain</span>
                            </div>
                            <p className="leading-relaxed whitespace-pre-wrap break-words">
                              {readableRemoteMessage(msg.content, msg.citations)}
                            </p>
                            {msg.citations && msg.citations.length > 0 && (
                              <div className="pt-2 border-t border-[#E5EEE3] flex flex-wrap gap-1.5">
                                {msg.citations.map((cite, idx) => (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() => setSource(cite)}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E5EEE3] text-[#2F513B] border border-[#D4E1D4] text-xs font-semibold hover:bg-[#DAE7D8] transition-colors cursor-pointer"
                                  >
                                    <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                    <span className="truncate max-w-[200px]">
                                      {citationName(cite)}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : connected ? (
                  <EmptyState title="Ready to search your PC">
                    Ask a question about your indexed documents below, or tap Send Note to save a markdown note into your watched folder.
                  </EmptyState>
                ) : connecting ? (
                  <div className="my-2 p-5 rounded-2xl bg-[#FFFDF9] border border-[#DCDED5] text-center space-y-2">
                    <div className="w-9 h-9 rounded-full bg-[#FAF4E4] text-[#8B6618] mx-auto flex items-center justify-center">
                      <Lock className="w-4 h-4 animate-pulse" aria-hidden="true" />
                    </div>
                    <h2 className="text-sm font-bold text-[#222820]">
                      {remote.status === 'handshaking'
                        ? 'Verifying end-to-end encryption…'
                        : 'Connecting to your PC…'}
                    </h2>
                    <p className="text-xs text-[#565F53]">
                      Establishing an authenticated AES-256-GCM session with your desktop.
                    </p>
                  </div>
                ) : (
                  <div className="my-2 p-5 rounded-2xl bg-[#FFFDF9] border border-[#DCDED5] text-center space-y-3">
                    <div className="w-9 h-9 rounded-full bg-[#F1F2EC] text-[#565F53] mx-auto flex items-center justify-center">
                      <Monitor className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <h2 className="text-sm font-bold text-[#222820]">PC Offline · Retrying</h2>
                      <p className="text-xs text-[#565F53] max-w-sm mx-auto">
                        We’ll reconnect automatically when GhostBrain Desktop comes back online. You can still draft a note and it will sync automatically.
                      </p>
                    </div>
                    <div className="flex items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void reconnect()}
                        className="px-4 py-2 rounded-lg bg-[#23442F] text-white text-xs font-semibold hover:bg-[#1B3524] transition-colors cursor-pointer"
                      >
                        Retry Now
                      </button>
                      <button
                        type="button"
                        onClick={() => setNoteOpen(true)}
                        className="px-4 py-2 rounded-lg border border-[#BFC9BC] bg-white text-[#1F2A22] text-xs font-semibold hover:bg-[#EEF2EC] transition-colors cursor-pointer"
                      >
                        Draft Offline Note
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Pinned Bottom Touch Composer (16px font prevents iOS Safari zoom) */}
              {remote.paired && (
                <form
                  className="mt-auto pt-2 shrink-0 flex items-center gap-2 p-2 rounded-2xl bg-[#FFFDF9] border border-[#C9D3C4] focus-within:border-[#2F513B] focus-within:ring-2 focus-within:ring-[#2F513B]/15 transition-colors"
                  onSubmit={send}
                >
                  <input
                    id="remote-question"
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    disabled={!connected || remote.isStreaming}
                    placeholder={
                      connected
                        ? 'Ask about your desktop files…'
                        : connecting
                        ? 'Verifying secure connection…'
                        : 'Waiting for PC to reconnect…'
                    }
                    className="flex-1 min-w-0 bg-transparent px-2.5 py-1.5 text-[16px] leading-snug text-[#222820] placeholder:text-[#6B7468] outline-none disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={!input.trim() || !connected || remote.isStreaming}
                    className="shrink-0 w-10 h-10 rounded-xl bg-[#23442F] text-white flex items-center justify-center hover:bg-[#1B3524] disabled:bg-[#D8DFD6] disabled:text-[#4B5548] disabled:opacity-100 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    aria-label="Send message"
                  >
                    <ArrowUp className="w-4 h-4" aria-hidden="true" />
                  </button>
                </form>
              )}
            </div>
          )}

          {/* TAB 2: KNOWLEDGE */}
          {section === 'knowledge' && (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="pb-3 border-b border-[#DCDED5] mb-3 shrink-0">
                <h1 className="text-xl font-bold text-[#222820] tracking-tight">Knowledge</h1>
                <p className="text-xs text-[#565F53]">
                  Citations returned from your authenticated desktop answers.
                </p>
              </div>

              {uniqueCitations.length > 0 && (
                <div className="mb-3 shrink-0">
                  <input
                    type="text"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    placeholder="Filter received sources…"
                    className="w-full px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#DCDED5] text-[16px] sm:text-sm text-[#222820] placeholder:text-[#6B7468] outline-none focus:border-[#2F513B]"
                  />
                </div>
              )}

              <div className="space-y-2 flex-1 overflow-y-auto">
                {filteredCitations.length > 0 ? (
                  filteredCitations.map((cite, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-[#FFFDF9] border border-[#DCDED5] flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText className="w-4 h-4 text-[#2F513B] shrink-0" aria-hidden="true" />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#222820] truncate">
                            {citationName(cite)}
                          </div>
                          <div className="text-xs text-[#565F53] truncate">
                            {cite.headingPath || `Line ${cite.line || 1}`}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSource(cite)}
                        className="shrink-0 px-3 py-1.5 rounded-lg bg-[#E2ECE0] text-[#1C3B28] border border-[#B8CCB6] text-xs font-semibold hover:bg-[#D5E4D3] transition-colors cursor-pointer"
                      >
                        Open
                      </button>
                    </div>
                  ))
                ) : uniqueCitations.length > 0 ? (
                  <EmptyState title="No matching sources">
                    Try clearing your filter to see all cited documents.
                  </EmptyState>
                ) : (
                  <EmptyState
                    title={remote.paired ? 'No cited sources yet' : 'Pair your PC to browse sources'}
                    action={
                      !remote.paired ? (
                        <Button onClick={onOpenConnectModal}>Enter Pairing Code</Button>
                      ) : undefined
                    }
                  >
                    {remote.paired
                      ? 'Documents referenced by GhostBrain answers will appear here automatically.'
                      : 'Once paired, every citation returned from your desktop files is collected here.'}
                  </EmptyState>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: DEVICES */}
          {section === 'devices' && (
            <div className="space-y-4">
              <div className="pb-3 border-b border-[#DCDED5]">
                <h1 className="text-xl font-bold text-[#222820] tracking-tight">Devices</h1>
                <p className="text-xs text-[#565F53]">
                  Manage your pairing keys and desktop session status.
                </p>
              </div>

              <dl className="divide-y divide-[#EAECE4] bg-[#FFFDF9] border border-[#DCDED5] rounded-xl px-4 text-sm">
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-[#565F53]">Session Status</dt>
                  <dd className="font-semibold text-[#222820] text-right">{statusDisplay.label}</dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-[#565F53]">Paired Identity</dt>
                  <dd className="font-semibold text-[#222820] text-right">
                    {remote.revoked
                      ? 'Revoked by desktop'
                      : remote.paired
                      ? 'Saved on this device'
                      : 'None'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-[#565F53]">Encryption Mode</dt>
                  <dd className="font-semibold text-[#2F513B] text-right">Zero-Knowledge E2EE</dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-[#565F53]">Desktop AI Readiness</dt>
                  <dd className="font-semibold text-[#222820] text-right">
                    {telemetry?.isModelOnline
                      ? `Ready (${telemetry.activeModel || 'Local Model'})`
                      : telemetry
                      ? `Search Only (${telemetry.tier})`
                      : 'Waiting for telemetry'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-[#565F53]">Queued Offline Notes</dt>
                  <dd className="font-semibold text-[#222820] text-right">
                    {remote.queuedNotes.length}
                  </dd>
                </div>
              </dl>

              <div className="space-y-2.5 pt-1">
                {!remote.paired ? (
                  <button
                    type="button"
                    onClick={onOpenConnectModal}
                    className="w-full py-3 rounded-xl bg-[#23442F] text-white text-sm font-semibold hover:bg-[#1B3524] transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-sm"
                  >
                    <Phone className="w-4 h-4" aria-hidden="true" />
                    <span>{remote.revoked ? 'Re-pair with Windows Desktop' : 'Pair with Windows Desktop'}</span>
                  </button>
                ) : (
                  <>
                    {connected ? (
                      <button
                        type="button"
                        onClick={() => {
                          remote.disconnect();
                          setSource(null);
                        }}
                        className="w-full py-2.5 rounded-xl border border-[#BFC9BC] bg-white text-sm font-semibold text-[#1F2A22] hover:bg-[#EEF2EC] transition-colors cursor-pointer"
                      >
                        Disconnect Session
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void reconnect()}
                        className="w-full py-3 rounded-xl bg-[#23442F] text-white text-sm font-semibold hover:bg-[#1B3524] transition-colors cursor-pointer shadow-sm"
                      >
                        {connecting ? 'Connecting…' : 'Reconnect to Desktop'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setConfirm('forget')}
                      className="w-full py-2.5 rounded-xl border border-[#E5B4B4] bg-[#FEF2F2] text-sm font-semibold text-[#991B1B] hover:bg-[#FDE2E2] transition-colors cursor-pointer"
                    >
                      Forget Saved Pairing
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: SYSTEM (LIVE TELEMETRY ONLY) */}
          {section === 'system' && (
            <div className="space-y-4">
              <div className="pb-3 border-b border-[#DCDED5]">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#565F53]">
                  Desktop Performance
                </span>
                <h1 className="text-xl font-bold text-[#222820] tracking-tight mt-0.5">System</h1>
                <p className="text-xs text-[#565F53]">
                  {telemetry
                    ? 'Live host readings from your paired Windows workstation.'
                    : 'Live CPU, RAM, and compute readings appear once your PC connects.'}
                </p>
              </div>

              {/* CPU Card */}
              <div className="p-4 rounded-xl bg-[#FFFDF9] border border-[#DCDED5] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#222820]">
                    <Cpu className="w-4 h-4 text-[#2F513B]" aria-hidden="true" />
                    <span>CPU Load</span>
                  </div>
                  <span className="text-sm font-bold font-mono text-[#2F513B]">
                    {cpuPct !== null ? `${cpuPct}%` : '—'}
                  </span>
                </div>
                <div className="text-xs text-[#565F53]">
                  {telemetry?.cpuModel
                    ? `${telemetry.cpuModel} · ${telemetry.cpuCores} cores`
                    : 'Processor load from your paired desktop.'}
                </div>
                {cpuPct !== null && (
                  <div className="w-full h-2 rounded-full bg-[#E6E9E0] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#2F513B] transition-[width] duration-300"
                      style={{ width: `${Math.min(100, Math.max(0, cpuPct))}%` }}
                    />
                  </div>
                )}
              </div>

              {/* RAM Allocation Card */}
              <div className="p-4 rounded-xl bg-[#FFFDF9] border border-[#DCDED5] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#222820]">
                    <HardDrive className="w-4 h-4 text-[#2F513B]" aria-hidden="true" />
                    <span>Host RAM Allocation</span>
                  </div>
                  <span className="text-sm font-bold font-mono text-[#2F513B]">
                    {usedRamGb && totalRamGb ? `${usedRamGb} / ${totalRamGb} GB` : '—'}
                  </span>
                </div>
                <div className="text-xs text-[#565F53]">
                  Guaranteed 2,048 MB OS safety floor reserve
                </div>
                {ramPct !== null && (
                  <div className="w-full h-2 rounded-full bg-[#E6E9E0] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#2F513B] transition-[width] duration-300"
                      style={{ width: `${Math.min(100, Math.max(0, ramPct))}%` }}
                    />
                  </div>
                )}
              </div>

              {/* Live GPU / Compute Acceleration Card */}
              <div
                className={`p-4 rounded-xl border space-y-1.5 ${
                  gpuTelemetry?.active
                    ? 'border-[#6B806D] bg-[#F4F9F2]'
                    : 'border-[#DCDED5] bg-[#FFFDF9]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#222820]">
                    <Activity className="w-4 h-4 text-[#2F513B]" aria-hidden="true" />
                    <span>Compute Backend</span>
                  </div>
                  <span className="text-xs font-bold font-mono uppercase text-[#2F513B]">
                    {telemetry
                      ? telemetry.computeBackend || (gpuTelemetry?.active ? gpuTelemetry.backend : 'cpu')
                      : '—'}
                  </span>
                </div>
                <div className="text-xs text-[#565F53]">
                  {gpuTelemetry?.active
                    ? `Hardware acceleration active${gpuTelemetry.device ? ` · ${gpuTelemetry.device}` : ''}${gpuVramGb ? ` (${gpuVramGb} GB VRAM)` : ''}`
                    : gpuTelemetry?.available
                    ? `GPU detected (${gpuTelemetry.device || gpuTelemetry.backend}) · Idle or running in CPU/search mode`
                    : telemetry
                    ? 'Running on host CPU (no dedicated GPU backend active).'
                    : 'Compute acceleration status appears once your PC connects.'}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: MORE */}
          {section === 'more' && (
            <div className="space-y-4">
              <div className="pb-3 border-b border-[#DCDED5]">
                <h1 className="text-xl font-bold text-[#222820] tracking-tight">More</h1>
                <p className="text-xs text-[#565F53]">
                  Companion privacy architecture and quick links.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#FFFDF9] border border-[#DCDED5] space-y-2.5 text-sm leading-relaxed">
                <div className="flex items-center gap-2 font-bold text-[#222820]">
                  <Shield className="w-4 h-4 text-[#2F513B]" aria-hidden="true" />
                  <span>Zero-Knowledge Relay</span>
                </div>
                <p className="text-xs text-[#565F53]">
                  Your desktop remains the sole host. This companion never calls external cloud LLM APIs.
                </p>
                <p className="text-xs text-[#565F53]">
                  All queries, answers, notes, and citation excerpts travel inside AES-256-GCM encrypted envelopes signed with pinned device keys.
                </p>
              </div>

              <div className="divide-y divide-[#EAECE4] bg-[#FFFDF9] border border-[#DCDED5] rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setSection('devices')}
                  className="w-full px-4 py-3.5 text-sm font-medium text-[#222820] flex items-center justify-between hover:bg-[#F0F0EB] transition-colors cursor-pointer"
                >
                  <span>Desktop Pairing Status</span>
                  <ArrowRight className="w-4 h-4 text-[#565F53]" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => setSection('system')}
                  className="w-full px-4 py-3.5 text-sm font-medium text-[#222820] flex items-center justify-between hover:bg-[#F0F0EB] transition-colors cursor-pointer"
                >
                  <span>View Performance Telemetry</span>
                  <ArrowRight className="w-4 h-4 text-[#565F53]" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </main>

        {/* Strict 5-Tab Bottom Dock Navigation with iOS safe-area inset */}
        <nav
          className="grid grid-cols-5 gap-1 w-full bg-[#FFFDF8] border-t border-[#DCDED5] px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shrink-0"
          aria-label="Companion Navigation"
        >
          {REMOTE_TABS.map(({ id, name, Icon }) => {
            const active = section === id;
            return (
              <button
                type="button"
                key={id}
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  setSource(null);
                  setSection(id);
                }}
                className={`flex flex-col items-center justify-center gap-1 min-h-[48px] w-full px-1 py-1.5 rounded-xl text-[11px] leading-tight transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#E2ECE0] text-[#1C3B28] font-semibold'
                    : 'text-[#4C5549] hover:bg-[#EEF2EC] hover:text-[#1F2A22] font-medium'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate max-w-full">{name}</span>
              </button>
            );
          })}
        </nav>

        {/* Citation Source Drawer */}
        <Drawer
          open={Boolean(source)}
          onClose={() => setSource(null)}
          title="Source Passage"
          description="Verified excerpt retrieved from your desktop files."
        >
          {source && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#2F513B]">
                <FileText className="w-4 h-4 text-[#2F513B]" aria-hidden="true" />
                <span>{citationName(source)}</span>
              </div>
              {source.headingPath && (
                <div className="text-xs font-semibold text-[#565F53]">
                  {source.headingPath}
                </div>
              )}
              <blockquote className="p-3.5 rounded-lg bg-[#F8F7EF] border-l-4 border-[#2F513B] text-xs text-[#22281E] leading-relaxed whitespace-pre-wrap">
                {typeof sourceExcerpt === 'string' && sourceExcerpt.trim()
                  ? sourceExcerpt
                  : 'Open this source on your desktop to view the complete document.'}
              </blockquote>
              <div className="text-[11px] text-[#565F53]">
                Matches the grounded reference stored on your desktop workstation.
              </div>
            </div>
          )}
        </Drawer>

        {/* Confirm Dialog */}
        <Dialog
          open={Boolean(confirm)}
          onClose={() => {
            if (!busy) setConfirm(null);
          }}
          title={confirm === 'clear' ? 'Clear shared history?' : 'Forget this pairing?'}
          description={
            confirm === 'clear'
              ? 'This requests the desktop to clear its shared conversation history.'
              : 'This removes this browser’s saved pairing keys and queued offline notes.'
          }
        >
          <div className="flex items-center justify-end gap-3 mt-4">
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => setConfirm(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => void finish()}
            >
              Confirm
            </Button>
          </div>
        </Dialog>
      </div>
    </div>
  );
}
