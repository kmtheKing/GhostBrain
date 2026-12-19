import { useState, type FormEvent } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Cpu,
  ExternalLink,
  FileText,
  HardDrive,
  Library,
  Lock,
  MessageSquare,
  Monitor,
  MoreHorizontal,
  Phone,
  RefreshCw,
  Search,
  Send,
  Shield,
  Sliders,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { Alert, Button, Dialog, Drawer, EmptyState } from '../../ui';
import { useRelayClient } from '../../hooks/useRelayClient';
import { citationName, formatQuickNotePayload, readableRemoteMessage } from './remote-presentation';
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

export function MobileRemote({
  onOpenConnectModal,
  initialPairingError = null,
  onClearPairingError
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
  const [showSampleMetrics, setShowSampleMetrics] = useState(false);
  const [previewGpu, setPreviewGpu] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [noteStatus, setNoteStatus] = useState('');

  const connected = remote.status === 'connected';
  const connecting = remote.status === 'connecting' || remote.status === 'handshaking';

  const statusLabel = connected
    ? 'Desktop connected'
    : remote.status === 'connecting'
    ? 'Connecting to desktop…'
    : remote.status === 'handshaking'
    ? 'Verifying identity…'
    : remote.status === 'error'
    ? 'Connection error'
    : remote.paired
    ? 'Desktop offline'
    : 'Not paired';

  const statusBadge = connected
    ? 'ONLINE'
    : remote.paired
    ? 'OFFLINE'
    : 'NOT PAIRED';

  // Citations received in timeline
  const citations = remote.timeline.flatMap((message) => message.citations || []);
  const unique = citations.filter(
    (citation, index) =>
      citations.findIndex(
        (other) =>
          citationName(other) === citationName(citation) &&
          other?.chunkId === citation?.chunkId
      ) === index
  );

  // Sample document citation for demonstration when no active session
  const sampleCitation = {
    file: 'Studio agreement.docx',
    relPath: 'Contracts/Studio agreement.docx',
    headingPath: 'Section 8.1 · Confidentiality',
    snippet:
      'Both parties agree to keep project documentation and proprietary materials confidential for three years from the effective date. Neither party shall disclose proprietary information without prior written approval.',
    line: 82,
  };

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
    if (!noteBody.trim() || !connected || remote.isStreaming) return;
    try {
      setError(null);
      setNoteStatus('');
      await remote.sendQuery(formatQuickNotePayload(noteTitle, noteBody));
      setNoteTitle('');
      setNoteBody('');
      setNoteOpen(false);
      setNoteStatus('Note sent securely to your PC.');
      setTimeout(() => setNoteStatus(''), 4000);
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

  // Telemetry resolution
  const hasLiveTelemetry = Boolean(remote.telemetry);
  const telemetry = remote.telemetry;
  const cpuPct = telemetry
    ? Math.round(telemetry.cpuLoad)
    : showSampleMetrics
    ? 24
    : null;
  const totalRamGb = telemetry
    ? (telemetry.totalRamMB / 1024).toFixed(1)
    : showSampleMetrics
    ? '16.0'
    : null;
  const usedRamGb = telemetry
    ? (telemetry.usedRamMB / 1024).toFixed(1)
    : showSampleMetrics
    ? '6.4'
    : null;
  const ramPct =
    telemetry && telemetry.totalRamMB > 0
      ? Math.round((telemetry.usedRamMB / telemetry.totalRamMB) * 100)
      : showSampleMetrics
      ? 40
      : null;

  const sourceExcerpt = source && (source.snippet || source.text || source.excerpt || source.content);

  return (
    <div className="remote-v4 bg-[#FBFAF7] text-[#222820] min-h-screen flex flex-col justify-center items-center">
      <div className="remote-stage w-full min-h-screen flex items-center justify-center p-0 sm:p-6 bg-radial-gradient">
        {/* Mobile Phone Simulation Viewport */}
        <div className="remote-phone w-full sm:w-[390px] min-h-[100vh] sm:min-h-[800px] sm:max-h-[92vh] bg-[#FBFAF7] text-[#222820] flex flex-col overflow-hidden sm:rounded-[25px] sm:border border-[#695B63] shadow-2xl relative">
          {/* Top Header */}
          <header className="remote-phone-head flex items-center justify-between px-4 py-3 bg-[#FFFDF8] border-b border-[#DCDED5] min-h-[62px]">
            <div className="remote-phone-brand flex items-center gap-2 font-bold text-base text-[#222820]">
              <img
                src="/assets/logo.png"
                alt="GhostBrain brand mark"
                width={26}
                height={26}
                className="w-6 h-6 object-contain"
              />
              <span>GhostBrain</span>
            </div>

            <button
              type="button"
              onClick={() => setSection('devices')}
              className="remote-mobile-state border border-[#D4E0D1] bg-[#E9EEE6] text-[#34563F] px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:bg-[#DDE6DA] transition"
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>{statusBadge}</span>
            </button>
          </header>

          {/* Active Tab Screen Content Area */}
          <div className="remote-content-scroll flex-1 p-4 overflow-y-auto flex flex-col">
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
                    if (err.code === 'REMOTE_PAIRING_EXPIRED') {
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
              <div className="flex-1 flex flex-col justify-between">
                <div>
                  <div className="pb-3 border-b border-[#DCDED5] mb-3 flex items-center justify-between">
                    <div>
                      <h2 className="text-xl font-bold text-[#222820]">Chat</h2>
                      <p className="text-xs text-[#565F53]">
                        {connected
                          ? 'Grounded answers from your desktop files'
                          : 'Sample conversation preview'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {connected && (
                        <button
                          type="button"
                          data-purpose="open-note-capture-btn"
                          onClick={() => {
                            setNoteOpen((v) => !v);
                            setNoteStatus('');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#E5EEE3] text-[#2F513B] border border-[#D4E1D4] text-[11px] font-semibold hover:bg-[#DAE7D8] transition cursor-pointer"
                        >
                          <Send className="w-3 h-3" />
                          <span>Send Note to PC</span>
                        </button>
                      )}
                      {connected && remote.timeline.length > 0 && (
                        <button
                          type="button"
                          disabled={remote.isStreaming}
                          onClick={() => setConfirm('clear')}
                          className="text-xs text-[#565F53] hover:text-[#222820] underline"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  {noteStatus && (
                    <div role="status" className="mb-3 px-3 py-2 rounded-lg bg-[#E5EEE3] border border-[#D4E1D4] text-[#2F513B] text-xs font-medium">
                      {noteStatus}
                    </div>
                  )}

                  {connected && noteOpen && (
                    <form
                      data-purpose="note-capture-form"
                      onSubmit={sendNoteToPc}
                      className="mb-3 p-3 rounded-xl bg-[#FFFDF9] border border-[#D4E1D4] space-y-2 shadow-sm"
                    >
                      <input
                        type="text"
                        value={noteTitle}
                        onChange={(e) => setNoteTitle(e.target.value)}
                        placeholder="Note title (optional)"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#FBFAF7] border border-[#DCDED5] text-xs outline-none"
                      />
                      <textarea
                        rows={3}
                        data-purpose="note-capture-input"
                        value={noteBody}
                        onChange={(e) => setNoteBody(e.target.value)}
                        placeholder="Type a note to save as .md inside your PC watched folder…"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#FBFAF7] border border-[#DCDED5] text-xs outline-none resize-none"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setNoteOpen(false)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#DCDED5] text-xs text-[#565F53] cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          data-purpose="send-note-to-pc-btn"
                          disabled={!noteBody.trim() || remote.isStreaming}
                          className="px-3 py-1.5 rounded-lg bg-[#2F513B] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          Send Note to PC
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Connected Timeline */}
                  {connected && remote.timeline.length > 0 ? (
                    <div className="space-y-3 mb-4">
                      {remote.timeline.map((msg) => (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${
                            msg.role === 'user' ? 'items-end' : 'items-start'
                          }`}
                        >
                          {msg.role === 'user' ? (
                            <div className="bg-[#E6EEE4] text-[#263B29] border border-[#D3E1D0] px-3.5 py-2 rounded-xl rounded-tr-sm text-xs font-medium max-w-[88%] leading-relaxed">
                              {readableRemoteMessage(msg.content, msg.citations)}
                            </div>
                          ) : (
                            <div className="bg-[#FFFDF9] text-[#222820] border border-[#DCDED5] p-3 rounded-xl rounded-tl-sm text-xs max-w-[92%] space-y-2 shadow-sm">
                              <div className="flex items-center gap-1.5 font-bold text-[#2F513B]">
                                <Sparkles className="w-3 h-3 text-[#2F513B]" />
                                <span>GhostBrain</span>
                              </div>
                              <p className="leading-relaxed">
                                {readableRemoteMessage(msg.content, msg.citations)}
                              </p>
                              {msg.citations && msg.citations.length > 0 && (
                                <div className="pt-2 border-t border-[#E5EEE3] flex flex-wrap gap-1.5">
                                  {msg.citations.map((cite, idx) => (
                                    <button
                                      key={idx}
                                      type="button"
                                      onClick={() => setSource(cite)}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#E5EEE3] text-[#365C45] border border-[#D4E1D4] text-[11px] font-semibold hover:bg-[#DAE7D8] transition cursor-pointer"
                                    >
                                      <FileText className="w-3 h-3" />
                                      <span>{citationName(cite)}</span>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    /* Sample / Empty Chat Preview */
                    <div className="space-y-3 mb-4">
                      <div className="flex justify-end">
                        <div className="bg-[#E6EEE4] text-[#263B29] border border-[#D3E1D0] px-3.5 py-2 rounded-xl rounded-tr-sm text-xs font-medium max-w-[88%]">
                          How long does the confidentiality clause last?
                        </div>
                      </div>

                      <div className="bg-[#FFFDF9] text-[#222820] border border-[#DCDED5] p-3.5 rounded-xl text-xs space-y-2 shadow-sm">
                        <div className="flex items-center gap-1.5 font-bold text-[#2F513B]">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>GhostBrain</span>
                        </div>
                        <p className="leading-relaxed">
                          The confidentiality clause lasts <strong>three years</strong> from the agreement’s effective date.
                        </p>
                        <button
                          type="button"
                          onClick={() => setSource(sampleCitation)}
                          className="w-full flex items-center justify-between p-2 rounded-lg bg-[#E5EEE3] text-[#365C45] border border-[#D4E1D4] text-left hover:bg-[#DAE7D8] transition cursor-pointer mt-1"
                        >
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 shrink-0" />
                            <div>
                              <div className="font-bold text-xs">Studio agreement.docx</div>
                              <div className="text-[10px] text-[#565F53]">Section 8.1 · Read passage</div>
                            </div>
                          </div>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {!connected && (
                        <div className="p-3 rounded-lg bg-[#F0F0EB] border border-[#DCDED5] text-xs text-[#565F53] text-center mt-4">
                          <span>{remote.paired ? 'Desktop is currently offline.' : 'Desktop not yet paired.'} </span>
                          <button
                            type="button"
                            onClick={() => (remote.paired ? void reconnect() : onOpenConnectModal())}
                            className="text-[#2F513B] font-bold underline cursor-pointer"
                          >
                            {remote.paired ? 'Reconnect' : 'Connect now'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Pinned Bottom Touch Composer */}
                <form
                  className="remote-pinned-composer mt-auto flex items-center gap-2 p-2 rounded-2xl bg-[#FFFDF9] border border-[#C9D3C4] shadow-sm focus-within:border-[#2F513B] focus-within:ring-2 focus-within:ring-[#2F513B]/15 transition"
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
                        ? 'Ask about your files…'
                        : 'Pair PC to query files…'
                    }
                    className="flex-1 min-w-0 bg-transparent px-2.5 py-1.5 text-sm text-[#222820] placeholder:text-[#6B7468] outline-none disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={!input.trim() || !connected || remote.isStreaming}
                    className="send-btn shrink-0 w-10 h-10 rounded-xl bg-[#2F513B] text-white flex items-center justify-center shadow-sm hover:bg-[#3D684C] disabled:bg-[#D4DBD0] disabled:text-[#7E877B] disabled:cursor-not-allowed transition cursor-pointer"
                    aria-label="Send message"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                </form>
              </div>
            )}

            {/* TAB 2: KNOWLEDGE */}
            {section === 'knowledge' && (
              <div className="flex-1 flex flex-col">
                <div className="pb-3 border-b border-[#DCDED5] mb-3">
                  <h2 className="text-xl font-bold text-[#222820]">Knowledge</h2>
                  <p className="text-xs text-[#565F53]">
                    Sources received from your authenticated desktop responses.
                  </p>
                </div>

                <div className="mb-3">
                  <input
                    type="text"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    placeholder="Filter received sources…"
                    className="w-full px-3 py-2 rounded-lg bg-[#FFFDF9] border border-[#DCDED5] text-xs outline-none"
                  />
                </div>

                <div className="space-y-2 flex-1 overflow-y-auto">
                  {unique.length > 0 ? (
                    unique
                      .filter((c) =>
                        citationName(c).toLowerCase().includes(filter.toLowerCase())
                      )
                      .map((cite, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-lg bg-[#FFFDF9] border border-[#DCDED5] flex items-center justify-between"
                        >
                          <div className="flex items-center gap-2.5">
                            <FileText className="w-4 h-4 text-[#2F513B]" />
                            <div>
                              <div className="text-xs font-bold text-[#222820]">
                                {citationName(cite)}
                              </div>
                              <div className="text-[10px] text-[#565F53]">
                                {cite.headingPath || `Line ${cite.line || 1}`}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSource(cite)}
                            className="px-2.5 py-1 rounded bg-[#E5EEE3] text-[#365C45] text-xs font-semibold hover:bg-[#DAE7D8] transition cursor-pointer"
                          >
                            Open
                          </button>
                        </div>
                      ))
                  ) : (
                    <div className="p-3 rounded-lg bg-[#FFFDF9] border border-[#DCDED5] flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <FileText className="w-4 h-4 text-[#2F513B]" />
                        <div>
                          <div className="text-xs font-bold text-[#222820]">
                            Studio agreement.docx
                          </div>
                          <div className="text-[10px] text-[#565F53]">
                            Section 8.1 · Sample citation
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSource(sampleCitation)}
                        className="px-2.5 py-1 rounded bg-[#E5EEE3] text-[#365C45] text-xs font-semibold hover:bg-[#DAE7D8] transition cursor-pointer"
                      >
                        Open
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: DEVICES */}
            {section === 'devices' && (
              <div className="space-y-4">
                <div className="pb-3 border-b border-[#DCDED5]">
                  <h2 className="text-xl font-bold text-[#222820]">Devices</h2>
                  <p className="text-xs text-[#565F53]">
                    Manage your phone pairing and desktop session status.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#FFFDF9] border border-[#DCDED5] space-y-3 text-xs">
                  <div className="flex items-center justify-between pb-2 border-b border-[#EAECE4]">
                    <span className="text-[#565F53]">Session Status</span>
                    <span className="font-semibold text-[#222820]">{statusLabel}</span>
                  </div>
                  <div className="flex items-center justify-between pb-2 border-b border-[#EAECE4]">
                    <span className="text-[#565F53]">Paired Identity</span>
                    <span className="font-semibold text-[#222820]">
                      {remote.paired ? 'Saved in browser' : 'None'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pb-2 border-b border-[#EAECE4]">
                    <span className="text-[#565F53]">Encryption Mode</span>
                    <span className="font-semibold text-[#2F513B]">Zero-Knowledge E2EE</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#565F53]">Desktop AI Readiness</span>
                    <span className="font-semibold text-[#222820]">
                      {telemetry?.isModelOnline
                        ? `Ready (${telemetry.activeModel || 'Local Model'})`
                        : telemetry
                        ? `Search Only (${telemetry.tier})`
                        : 'Awaiting Telemetry'}
                    </span>
                  </div>
                </div>

                <div className="space-y-2 pt-2">
                  {!remote.paired ? (
                    <button
                      type="button"
                      onClick={onOpenConnectModal}
                      className="w-full py-2.5 rounded-lg bg-[#2F513B] text-white text-xs font-semibold hover:bg-[#3D684C] transition cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Phone className="w-4 h-4" />
                      <span>Pair with Windows Desktop</span>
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
                          className="w-full py-2 rounded-lg border border-[#DCDED5] bg-[#FFFDF9] text-xs font-semibold text-[#565F53] hover:bg-[#F0F0EB] transition cursor-pointer"
                        >
                          Disconnect Session
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void reconnect()}
                          className="w-full py-2.5 rounded-lg bg-[#2F513B] text-white text-xs font-semibold hover:bg-[#3D684C] transition cursor-pointer"
                        >
                          Reconnect to Desktop
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setConfirm('forget')}
                        className="w-full py-2 rounded-lg border border-[#E5C4C4] text-xs font-semibold text-[#B91C1C] hover:bg-[#FDF2F2] transition cursor-pointer"
                      >
                        Forget Saved Pairing
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: SYSTEM (TELEMETRY DASHBOARD) */}
            {section === 'system' && (
              <div className="space-y-4">
                <div className="pb-3 border-b border-[#DCDED5]">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#565F53]">
                    Desktop Performance
                  </span>
                  <h2 className="text-xl font-bold text-[#222820] mt-0.5">System</h2>
                  <p className="text-xs text-[#565F53]">
                    {hasLiveTelemetry
                      ? 'Live host readings from paired Windows workstation.'
                      : showSampleMetrics
                      ? 'Illustrative readings from sample session.'
                      : 'CPU and RAM appear when desktop sends readings.'}
                  </p>
                </div>

                {/* CPU Card */}
                <div className="remote-metric-card p-3.5 rounded-xl bg-[#FFFDF9] border border-[#DCDED5] space-y-2 shadow-sm">
                  <div className="remote-metric-head flex items-center justify-between gap-2">
                    <div className="remote-metric-title flex items-center gap-2 text-xs font-semibold text-[#222820]">
                      <Cpu className="w-4 h-4 text-[#2F513B]" />
                      <span>CPU Load</span>
                    </div>
                    <span className="remote-metric-reading text-sm font-bold font-mono text-[#2F513B]">
                      {cpuPct !== null ? `${cpuPct}%` : '—'}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#565F53]">
                    {telemetry?.cpuModel || 'Processor load during background tasks'}
                  </div>
                  {cpuPct !== null && (
                    <div className="remote-metric-bar w-full h-2 rounded-full bg-[#E6E9E0] overflow-hidden">
                      <div
                        className="remote-metric-bar-fill h-full rounded-full bg-[#2F513B] transition-all duration-300"
                        style={{ width: `${Math.min(100, Math.max(0, cpuPct))}%` }}
                      />
                    </div>
                  )}
                </div>

                {/* RAM Allocation Card */}
                <div className="remote-metric-card p-3.5 rounded-xl bg-[#FFFDF9] border border-[#DCDED5] space-y-2 shadow-sm">
                  <div className="remote-metric-head flex items-center justify-between gap-2">
                    <div className="remote-metric-title flex items-center gap-2 text-xs font-semibold text-[#222820]">
                      <HardDrive className="w-4 h-4 text-[#2F513B]" />
                      <span>Host RAM Allocation</span>
                    </div>
                    <span className="remote-metric-reading text-sm font-bold font-mono text-[#2F513B]">
                      {usedRamGb ? `${usedRamGb} / ${totalRamGb} GB` : '—'}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#565F53]">
                    Guaranteed 2,048 MB OS safety floor reserve
                  </div>
                  {ramPct !== null && (
                    <div className="remote-metric-bar w-full h-2 rounded-full bg-[#E6E9E0] overflow-hidden">
                      <div
                        className="remote-metric-bar-fill h-full rounded-full bg-[#2F513B] transition-all duration-300"
                        style={{ width: `${Math.min(100, Math.max(0, ramPct))}%` }}
                      />
                    </div>
                  )}
                </div>

                {/* Conditional GPU Acceleration Card */}
                {(showSampleMetrics && previewGpu) ? (
                  <div className="remote-metric-card p-3.5 rounded-xl border border-[#6B806D] bg-[#F4F9F2] space-y-2 shadow-sm">
                    <div className="remote-metric-head flex items-center justify-between gap-2">
                      <div className="remote-metric-title flex items-center gap-2 text-xs font-semibold text-[#222820]">
                        <Activity className="w-4 h-4 text-[#2F513B]" />
                        <span>DirectML GPU Acceleration</span>
                      </div>
                      <span className="remote-metric-reading text-sm font-bold font-mono text-[#2F513B]">38%</span>
                    </div>
                    <div className="text-[11px] text-[#565F53]">
                      Active local hardware acceleration in use
                    </div>
                    <div className="remote-metric-bar w-full h-2 rounded-full bg-[#DCE6DA] overflow-hidden">
                      <div
                        className="remote-metric-bar-fill h-full rounded-full bg-[#2F513B] transition-all duration-300"
                        style={{ width: '38%' }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-lg bg-[#F0F0EB] border border-[#DCDED5] text-xs text-[#565F53] flex items-start gap-2">
                    <Monitor className="w-4 h-4 shrink-0 text-[#2F513B] mt-0.5" />
                    <span>
                      GPU usage is unavailable in current desktop telemetry. Card appears only while in use.
                    </span>
                  </div>
                )}

                {/* Preview / Sample Metrics Controls */}
                <div className="pt-2 border-t border-[#DCDED5] space-y-2">
                  <button
                    type="button"
                    onClick={() => setShowSampleMetrics(!showSampleMetrics)}
                    className="w-full py-2 rounded-lg border border-[#DCDED5] bg-[#FFFDF9] text-xs font-semibold text-[#565F53] hover:bg-[#F0F0EB] transition cursor-pointer"
                  >
                    {showSampleMetrics ? 'Hide Sample Readings' : 'Show Sample Readings'}
                  </button>

                  {showSampleMetrics && (
                    <label className="flex items-center gap-2 text-xs text-[#565F53] cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={previewGpu}
                        onChange={(e) => setPreviewGpu(e.target.checked)}
                        className="rounded border-[#DCDED5] text-[#2F513B]"
                      />
                      <span>Simulate DirectML GPU in use in sample</span>
                    </label>
                  )}
                </div>
              </div>
            )}

            {/* TAB 5: MORE */}
            {section === 'more' && (
              <div className="space-y-4">
                <div className="pb-3 border-b border-[#DCDED5]">
                  <h2 className="text-xl font-bold text-[#222820]">More</h2>
                  <p className="text-xs text-[#565F53]">
                    Preferences and companion security architecture.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#FFFDF9] border border-[#DCDED5] space-y-3 text-xs leading-relaxed">
                  <div className="flex items-center gap-2 font-bold text-[#222820] text-sm">
                    <Shield className="w-4 h-4 text-[#2F513B]" />
                    <span>Zero-Knowledge Relay</span>
                  </div>
                  <p className="text-[#565F53]">
                    Your desktop remains the host. This companion does not query any external cloud inference API.
                  </p>
                  <p className="text-[#565F53]">
                    All queries, answers, and citation excerpts travel inside AES-256-GCM encrypted envelopes.
                  </p>
                </div>

                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setSection('devices')}
                    className="w-full p-3 rounded-lg bg-[#FFFDF9] border border-[#DCDED5] text-xs font-semibold text-[#222820] flex items-center justify-between hover:bg-[#F0F0EB] transition cursor-pointer"
                  >
                    <span>Desktop Pairing Status</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#565F53]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('system')}
                    className="w-full p-3 rounded-lg bg-[#FFFDF9] border border-[#DCDED5] text-xs font-semibold text-[#222820] flex items-center justify-between hover:bg-[#F0F0EB] transition cursor-pointer"
                  >
                    <span>View Performance Telemetry</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#565F53]" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Strict 5-Tab Bottom Dock Navigation */}
          <nav
            className="remote-tabbar-5 grid grid-cols-5 gap-1 w-full bg-[#FFFDF8] border-t border-[#DCDED5] px-2 py-2 shrink-0"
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
                  className={`flex flex-col items-center justify-center gap-1 min-h-[48px] w-full px-1 py-1.5 rounded-xl text-[11px] leading-tight transition cursor-pointer ${
                    active
                      ? 'bg-[#E5EEE3] text-[#2F513B] font-semibold'
                      : 'text-[#565F53] hover:bg-[#F0F2EC] hover:text-[#222820] font-medium'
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
                  <FileText className="w-4 h-4 text-[#2F513B]" />
                  <span>{citationName(source)}</span>
                </div>
                {source.headingPath && (
                  <div className="text-xs font-semibold text-[#565F53]">
                    {source.headingPath}
                  </div>
                )}
                <blockquote className="p-3.5 rounded-lg bg-[#F8F7EF] border-l-4 border-[#2F513B] text-xs text-[#22281E] leading-relaxed">
                  {typeof sourceExcerpt === 'string' && sourceExcerpt.trim() ? (
                    sourceExcerpt.includes('three years from the effective date') ? (
                      <>
                        Both parties agree to keep project documentation and proprietary materials confidential for{' '}
                        <mark className="bg-[#E0EDDB] text-[#294333] px-1 py-0.5 rounded font-semibold">
                          three years from the effective date
                        </mark>
                        . Neither party shall disclose proprietary information without prior written approval.
                      </>
                    ) : (
                      sourceExcerpt
                    )
                  ) : (
                    'Open the source on your desktop to view the complete document.'
                  )}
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
                : 'This removes this browser’s saved pairing keys.'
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
    </div>
  );
}
