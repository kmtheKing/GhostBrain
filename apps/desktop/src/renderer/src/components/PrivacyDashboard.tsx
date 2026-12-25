import { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  HardDrive,
  FileText,
  MessageSquare,
  Save,
  EyeOff,
  WifiOff,
  Smartphone,
  Lock,
  Trash2,
  FolderOpen,
  Database,
  CheckCircle2,
  Copy,
  Check,
  Globe,
  AlertTriangle,
  ExternalLink,
  ShieldAlert
} from 'lucide-react';
import type { PairedDeviceRecord, SystemTelemetry, WatchedFolder } from '@ghostbrain/shared-types';
import { Badge, Button } from '../../../../../web/src/ui';
import { copyTextToClipboard } from '../lib/clipboard';

interface PrivacyDashboardProps {
  active?: boolean;
  onManageDevices: () => void;
  onOpenResetData: () => void;
  titleAs?: 'h1' | 'h2';
}

const ADVISORY_URL = 'https://github.com/kmtheKing/GhostBrain/security/advisories/new';

export function PrivacyDashboard({
  active = true,
  onManageDevices,
  onOpenResetData,
  titleAs = 'h2'
}: PrivacyDashboardProps) {
  const [system, setSystem] = useState<SystemTelemetry | null>(null);
  const [relayConnected, setRelayConnected] = useState<boolean | null>(null);
  const [activeSessions, setActiveSessions] = useState(0);
  const [watchedFolders, setWatchedFolders] = useState<WatchedFolder[] | null>(null);
  const [pairedDevices, setPairedDevices] = useState<PairedDeviceRecord[] | null>(null);
  const [copiedKey, setCopiedKey] = useState('');

  const loadSnapshot = useCallback(async () => {
    const bridge = window.ghostbrain as any;
    const [sys, relay, folders, historyOrDevices] = await Promise.all([
      window.ghostbrain?.getSystemTelemetry?.().catch(() => null) ?? Promise.resolve(null),
      window.ghostbrain?.getRelayStatus?.().catch(() => null) ?? Promise.resolve(null),
      window.ghostbrain?.listFolders?.().catch(() => null) ?? Promise.resolve(null),
      bridge?.getDeviceHistory
        ? bridge.getDeviceHistory().catch(() => null)
        : window.ghostbrain?.listPairedDevices?.().catch(() => null) ?? Promise.resolve(null)
    ]);
    if (sys) setSystem(sys);
    if (relay) {
      setRelayConnected(Boolean(relay.connected));
      setActiveSessions(typeof relay.activeSessions === 'number' ? relay.activeSessions : 0);
    }
    if (Array.isArray(folders)) setWatchedFolders(folders);
    if (historyOrDevices && !Array.isArray(historyOrDevices) && Array.isArray(historyOrDevices.devices)) {
      setPairedDevices(historyOrDevices.devices);
    } else if (Array.isArray(historyOrDevices)) {
      setPairedDevices(historyOrDevices);
    } else {
      setPairedDevices([]);
    }
  }, []);

  useEffect(() => {
    if (!active) return;
    void loadSnapshot();
  }, [active, loadSnapshot]);

  const totalIndexedChunks = (watchedFolders || []).reduce((sum, f) => sum + Number(f.chunkCount || 0), 0);
  const activePairedDevices = (pairedDevices || []).filter((d) => d.status !== 'revoked');
  const isPhoneLinkedLive = Boolean(relayConnected && activeSessions > 0);

  const localDataRoot =
    system?.platform === 'darwin'
      ? '~/Library/Application Support/GhostBrain'
      : system?.platform === 'linux'
      ? '~/.config/GhostBrain'
      : '%APPDATA%\\GhostBrain';
  const localDataPath = `${localDataRoot}${system?.platform === 'win32' || !system?.platform ? '\\data' : '/data'}`;

  const handleCopy = async (key: string, value: string) => {
    if (await copyTextToClipboard(value)) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((curr) => (curr === key ? '' : curr)), 2000);
    }
  };

  const handleOpenAdvisory = () => {
    try {
      window.open(ADVISORY_URL, '_blank', 'noopener,noreferrer');
    } catch {}
  };

  const Heading = titleAs;

  return (
    <section className="gb-privacy-section" data-purpose="privacy-security-tab">
      <div className="gb-privacy-hero">
        <div className="gb-privacy-hero-title">
          <span className="gb-privacy-shield" aria-hidden="true">
            <ShieldCheck size={22} />
          </span>
          <div>
            <Heading>Privacy &amp; Security</Heading>
            <p>
              Plain-English Privacy &amp; Security Policies aligned with GhostBrain Desktop v0.1.2 — readable 100%
              offline.
            </p>
          </div>
        </div>
        <Badge tone="success">
          {isPhoneLinkedLive ? 'Private · Phone Linked' : 'Private · Offline'}
        </Badge>
      </div>

      {/* 1. Live Privacy & Local Data Summary */}
      <div className="gb-settings-card">
        <div className="gb-row">
          <h3>Live Local Data Summary</h3>
          <Badge tone="success">0 bytes of documents uploaded</Badge>
        </div>
        <div className="gb-privacy-stats" data-purpose="privacy-live-stats">
          <div className="gb-privacy-stat">
            <span>
              <FolderOpen size={13} aria-hidden="true" /> Watched folders
            </span>
            <strong>{watchedFolders === null ? '—' : watchedFolders.length.toLocaleString()}</strong>
            <small>Explicitly added by you</small>
          </div>
          <div className="gb-privacy-stat">
            <span>
              <Database size={13} aria-hidden="true" /> Indexed chunks
            </span>
            <strong>{watchedFolders === null ? '—' : totalIndexedChunks.toLocaleString()}</strong>
            <small>Stored in local brain.sqlite</small>
          </div>
          <div className="gb-privacy-stat">
            <span>
              <Smartphone size={13} aria-hidden="true" /> Paired Devices
            </span>
            <strong>{pairedDevices === null ? '—' : activePairedDevices.length.toLocaleString()}</strong>
            <small>{isPhoneLinkedLive ? `${activeSessions} active session${activeSessions === 1 ? '' : 's'} now` : 'No phone connected right now'}</small>
          </div>
          <div className="gb-privacy-stat is-accent">
            <span>
              <Lock size={13} aria-hidden="true" /> Cloud document uploads
            </span>
            <strong>0 bytes</strong>
            <small>Files &amp; chats stay on your PC</small>
          </div>
        </div>
        <div className="gb-privacy-path-bar">
          <HardDrive size={15} aria-hidden="true" />
          <span>Local database location:</span>
          <code>{localDataPath}</code>
          <button type="button" className="gb-path-copy-btn" onClick={() => void handleCopy('data', localDataPath)}>
            {copiedKey === 'data' ? (
              <>
                <Check size={12} aria-hidden="true" /> Copied!
              </>
            ) : (
              <>
                <Copy size={12} aria-hidden="true" /> Copy
              </>
            )}
          </button>
        </div>
      </div>

      {/* 2. At a Glance: Stays on PC vs. Optional Network vs. Never Collected */}
      <div className="gb-settings-card">
        <h3>At a Glance</h3>
        <div className="gb-privacy-glance-grid">
          <article className="gb-privacy-glance-col is-local">
            <h4>
              <Lock size={14} aria-hidden="true" /> Always stays on your PC
            </h4>
            <p>
              Original files (<code>.docx</code>, <code>.xlsx</code>, <code>.pdf</code>, <code>.md</code>, <code>.txt</code>),
              <code>brain.sqlite</code> search index &amp; embeddings, chat history, sibling <code>.bak</code> backups,
              downloaded <code>Qwen3.5</code> models, local <code>activity-log.jsonl</code> (metadata only),{' '}
              <code>logs\app.log</code>, and your activated license key.
            </p>
          </article>
          <article className="gb-privacy-glance-col is-network">
            <h4>
              <Globe size={14} aria-hidden="true" /> Optional network connections
            </h4>
            <p>
              Optional AI model downloads (Hugging Face), passive update-availability check (no auto-download), standby
              Remote Connectivity Service (random ID + keepalives only until you pair a phone), and browser-only
              checkout / <code>/claim</code> visits.
            </p>
          </article>
          <article className="gb-privacy-glance-col is-never">
            <h4>
              <EyeOff size={14} aria-hidden="true" /> Never collected
            </h4>
            <p>
              Document contents, filenames, folder paths, search queries, AI prompts, AI answers, citations, embeddings,
              analytics, usage telemetry, ad trackers, crash-report beacons, or payment card numbers.
            </p>
          </article>
        </div>
      </div>

      {/* 3. Honest Network Inventory */}
      <div className="gb-settings-card">
        <div className="gb-row">
          <h3>
            <span className="gb-privacy-inline-heading">
              <Globe size={16} aria-hidden="true" /> Outbound Network Connections (Full Inventory)
            </span>
          </h3>
          <Badge tone="success">Zero telemetry SDKs</Badge>
        </div>
        <div className="gb-privacy-table-wrap">
          <table className="gb-privacy-table">
            <thead>
              <tr>
                <th>Connection</th>
                <th>When it happens</th>
                <th>What is sent</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>AI Model Downloads</strong>
                  <div className="gb-muted-small">huggingface.co</div>
                </td>
                <td>Only when you click Download inside AI Models.</td>
                <td>Standard HTTPS file request (IP &amp; user-agent). Zero documents or user data.</td>
              </tr>
              <tr>
                <td>
                  <strong>Remote Connectivity Service</strong>
                  <div className="gb-muted-small">ghostbrain-relay.kamalmoayed.workers.dev</div>
                </td>
                <td>Standby WebSocket when online so phone pairing is instant; data flows only after Device Approval.</td>
                <td>
                  Before pairing: random session ID, fingerprint &amp; keepalives. Pairing: SHA-256 hash of temp code
                  (&le;10 min TTL). After approval: <code>AES-256-GCM</code> ciphertext only.
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Update Availability Check</strong>
                  <div className="gb-muted-small">updates.ghostbrain.app</div>
                </td>
                <td>On app launch (<code>autoDownload</code> is off — fails silently when offline).</td>
                <td>Version metadata GET request only. No files, prompts, or license keys.</td>
              </tr>
              <tr>
                <td>
                  <strong>Browser-Only Checkout &amp; /claim</strong>
                  <div className="gb-muted-small">ghostbrain.kamalmoayed.workers.dev</div>
                </td>
                <td>Only when you open your browser to upgrade, download, or retrieve a key.</td>
                <td>Payment processed externally by Dodo Payments; <code>/claim</code> uses payment ID (7-day TTL).</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Local Storage, Backups & Honest Disk Encryption Note */}
      <div className="gb-settings-card">
        <h3>Local Storage &amp; Data Protection</h3>
        <div className="gb-privacy-usage-grid">
          <article className="gb-privacy-usage-item">
            <span className="gb-privacy-item-icon" aria-hidden="true">
              <FileText size={16} />
            </span>
            <div>
              <h4>Local Index &amp; Secrets</h4>
              <p>
                Sensitive credentials (your license key and relay private keys) are protected with Windows DPAPI (
                <code>safeStorage</code>). <code>brain.sqlite</code> itself does <strong>not</strong> currently apply a
                separate SQLCipher database password in v0.1.2.
              </p>
            </div>
          </article>
          <article className="gb-privacy-usage-item">
            <span className="gb-privacy-item-icon" aria-hidden="true">
              <Save size={16} />
            </span>
            <div>
              <h4>Sibling <code>.bak</code> Backup Files</h4>
              <p>
                When you save edits in Document Studio, GhostBrain writes atomically via a temp file and saves a single
                sibling backup copy (<code>&lt;filename&gt;.bak</code>) beside the original file (overwritten on later
                saves).
              </p>
            </div>
          </article>
          <article className="gb-privacy-usage-item">
            <span className="gb-privacy-item-icon" aria-hidden="true">
              <MessageSquare size={16} />
            </span>
            <div>
              <h4>Non-Sensitive Activity Log</h4>
              <p>
                <code>activity-log.jsonl</code> records workspace events locally (~500 entry cap). Search queries and
                remote phone note text are never written to the activity log.
              </p>
            </div>
          </article>
          <article className="gb-privacy-usage-item">
            <span className="gb-privacy-item-icon" aria-hidden="true">
              <AlertTriangle size={16} />
            </span>
            <div>
              <h4>Recommendation: Enable BitLocker</h4>
              <p>
                If you store confidential client, legal, financial, or medical files on a laptop, enable{' '}
                <strong>Windows BitLocker</strong> (or equivalent full-disk encryption) to protect{' '}
                <code>brain.sqlite</code> and your folders at rest.
              </p>
            </div>
          </article>
        </div>
      </div>

      {/* 5. Offline Operation & Optional Remote Mobile Access */}
      <div className="gb-settings-grid">
        <div className="gb-settings-card">
          <div className="gb-row">
            <h3>
              <span className="gb-privacy-inline-heading">
                <WifiOff size={16} aria-hidden="true" /> Offline &amp; Airplane Mode
              </span>
            </h3>
            <Badge tone="success">Zero cloud LLM</Badge>
          </div>
          <ul className="gb-privacy-checklist">
            <li>
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>
                <strong>Local search &amp; embeddings:</strong> SQLite FTS5 keyword search and local vector matching run
                directly on your computer.
              </span>
            </li>
            <li>
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>
                <strong>On-device AI (Qwen3.5):</strong> Downloaded <code>.gguf</code> models run on your own CPU or GPU
                with a 2.0 GB OS RAM safety reserve.
              </span>
            </li>
            <li>
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>
                <strong>Offline licensing:</strong> Paid <code>GB1…</code> keys are verified locally using Ed25519
                signatures without phone-home DRM.
              </span>
            </li>
          </ul>
        </div>

        <div className="gb-settings-card">
          <div className="gb-row">
            <h3>
              <span className="gb-privacy-inline-heading">
                <Smartphone size={16} aria-hidden="true" /> Optional Remote Access (/remote)
              </span>
            </h3>
            <Badge tone={isPhoneLinkedLive ? 'success' : undefined}>
              {isPhoneLinkedLive ? 'Phone Linked' : 'No active link'}
            </Badge>
          </div>
          <ul className="gb-privacy-checklist">
            <li>
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>
                <strong>Cryptographic Device Approval:</strong> Ephemeral X25519 + Ed25519 handshake with PBKDF2
                (600,000 rounds) and 3-strike pairing lockout.
              </span>
            </li>
            <li>
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>
                <strong>End-to-end encrypted relay:</strong> Directional <code>AES-256-GCM</code> envelopes; the relay
                cannot decrypt messages or read pairing codes.
              </span>
            </li>
            <li>
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>
                <strong>Regulated / ePHI notice:</strong> Do <strong>not</strong> send ePHI or patient-identifiable
                records over <code>/remote</code> unless a signed BAA is in place.
              </span>
            </li>
          </ul>
          <div>
            <Button variant="secondary" onClick={onManageDevices}>
              Manage Paired Devices
            </Button>
          </div>
        </div>
      </div>

      {/* 6. Full Offline Privacy Policy, Instant Reset & Responsible Disclosure */}
      <div className="gb-settings-card" data-purpose="offline-privacy-policy">
        <div className="gb-row">
          <h3>Privacy &amp; Security Policy (v1.0 · Offline Edition)</h3>
          <Badge>Effective Dec 20, 2026</Badge>
        </div>

        <div className="gb-privacy-policy-list">
          <details className="gb-privacy-accordion" open>
            <summary>1. Data Ownership, No Training &amp; Your Rights</summary>
            <p>
              You retain 100% ownership of your files, indexes, notes, and conversations. GhostBrain never uploads your
              documents to train AI models and does not sell or share personal information (GDPR / UK GDPR / CCPA-CPRA).
              GhostBrain accesses only folders you explicitly add in <strong>Knowledge &amp; Documents</strong>.
            </p>
          </details>
          <details className="gb-privacy-accordion">
            <summary>2. Certifications &amp; Security Boundaries</summary>
            <p>
              GhostBrain Desktop v0.1.2 runs in a sandboxed Electron renderer (<code>sandbox: true</code>,{' '}
              <code>contextIsolation: true</code>, strict CSP, path-traversal/symlink/hardlink blocking). It does{' '}
              <strong>not</strong> currently hold formal external HIPAA, SOC 2 Type II, ISO 27001, or HITRUST
              certifications, nor a published third-party cryptographic audit. Protect your Windows account with strong
              passwords and BitLocker full-disk encryption.
            </p>
          </details>
          <details className="gb-privacy-accordion">
            <summary>3. Instant Reset &amp; Complete Removal Guide</summary>
            <p>
              Use <strong>Reset App Data</strong> in Advanced settings to purge chat history, indexed chunks, watched
              folder links, paired devices, settings, and <code>activity-log.jsonl</code> in one click (original files
              and downloaded <code>.gguf</code> models are kept). To erase everything after uninstalling, delete{' '}
              <code>{localDataRoot}</code> manually.
            </p>
            <div className="gb-row" style={{ marginTop: '0.65rem' }}>
              <Button variant="secondary" onClick={onOpenResetData}>
                <Trash2 size={14} aria-hidden="true" /> Open Reset App Data
              </Button>
              {system?.platform === 'win32' || !system?.platform ? (
                <button
                  type="button"
                  className="gb-path-copy-btn"
                  style={{ marginLeft: 0 }}
                  onClick={() =>
                    void handleCopy(
                      'rmcmd',
                      'Remove-Item -LiteralPath "$env:APPDATA\\GhostBrain" -Recurse -Force'
                    )
                  }
                >
                  {copiedKey === 'rmcmd' ? (
                    <>
                      <Check size={12} aria-hidden="true" /> PowerShell command copied
                    </>
                  ) : (
                    <>
                      <Copy size={12} aria-hidden="true" /> Copy removal command
                    </>
                  )}
                </button>
              ) : null}
            </div>
          </details>
          <details className="gb-privacy-accordion">
            <summary>4. Responsible Vulnerability Disclosure</summary>
            <p>
              Found a security issue? Please report it privately via{' '}
              <strong>GitHub Private Security Advisory</strong> (never in public issues). Supported version:{' '}
              <code>v0.1.2</code>. Target initial acknowledgment: <strong>within 72 hours</strong>, triage within 7
              business days, and coordinated disclosure under good-faith safe harbor.
            </p>
            <div style={{ marginTop: '0.65rem' }}>
              <Button variant="secondary" onClick={handleOpenAdvisory}>
                <ShieldAlert size={14} aria-hidden="true" /> Report a Security Issue{' '}
                <ExternalLink size={13} aria-hidden="true" />
              </Button>
            </div>
          </details>
        </div>
      </div>
    </section>
  );
}
