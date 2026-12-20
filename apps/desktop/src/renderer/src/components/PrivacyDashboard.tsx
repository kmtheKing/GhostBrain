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
  Check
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

export function PrivacyDashboard({
  active = true,
  onManageDevices,
  onOpenResetData,
  titleAs = 'h2'
}: PrivacyDashboardProps) {
  const [system, setSystem] = useState<SystemTelemetry | null>(null);
  const [relayConnected, setRelayConnected] = useState<boolean | null>(null);
  const [relayPeers, setRelayPeers] = useState(0);
  const [watchedFolders, setWatchedFolders] = useState<WatchedFolder[] | null>(null);
  const [pairedDevices, setPairedDevices] = useState<PairedDeviceRecord[] | null>(null);
  const [copiedPath, setCopiedPath] = useState(false);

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
      setRelayPeers(Number(relay.peersCount || 0));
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
  const liveConnectedPeers = Math.max(
    relayPeers,
    activePairedDevices.filter(
      (d) =>
        d.status === 'active' ||
        d.status === 'syncing' ||
        Boolean(d.connectionType?.includes('Connected'))
    ).length
  );

  const localDataPath =
    system?.platform === 'darwin'
      ? '~/Library/Application Support/GhostBrain/data'
      : system?.platform === 'linux'
      ? '~/.config/GhostBrain/data'
      : '%APPDATA%\\GhostBrain\\data';

  const handleCopyPath = async () => {
    if (await copyTextToClipboard(localDataPath)) {
      setCopiedPath(true);
      setTimeout(() => setCopiedPath(false), 2000);
    }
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
            <p>Everything stays on your device. No cloud storage, no hidden tracking, and full offline readability.</p>
          </div>
        </div>
        <Badge tone="success">
          {relayConnected && liveConnectedPeers > 0 ? 'Private · Phone Linked' : 'Local-only · Private'}
        </Badge>
      </div>

      {/* 1. Live Privacy & Local Data Summary */}
      <div className="gb-settings-card">
        <div className="gb-row">
          <h3>Live Local Data Summary</h3>
          <Badge tone="success">0 bytes uploaded to cloud</Badge>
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
            <small>Searchable on this PC only</small>
          </div>
          <div className="gb-privacy-stat">
            <span>
              <Smartphone size={13} aria-hidden="true" /> Paired Devices
            </span>
            <strong>{pairedDevices === null ? '—' : activePairedDevices.length.toLocaleString()}</strong>
            <small>{liveConnectedPeers > 0 ? `${liveConnectedPeers} linked right now` : 'Remote access idle'}</small>
          </div>
          <div className="gb-privacy-stat is-accent">
            <span>
              <Lock size={13} aria-hidden="true" /> Cloud uploads
            </span>
            <strong>0 bytes</strong>
            <small>Documents &amp; chats stay local</small>
          </div>
        </div>
        <div className="gb-privacy-path-bar">
          <HardDrive size={15} aria-hidden="true" />
          <span>Local database location:</span>
          <code>{localDataPath}</code>
          <button type="button" className="gb-path-copy-btn" onClick={() => void handleCopyPath()}>
            {copiedPath ? (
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

      {/* 2. What Your Data Is Actually Used For */}
      <div className="gb-settings-card">
        <h3>What your data is actually used for</h3>
        <div className="gb-privacy-usage-grid">
          <article className="gb-privacy-usage-item">
            <span className="gb-privacy-item-icon" aria-hidden="true">
              <FileText size={16} />
            </span>
            <div>
              <h4>Local Documents</h4>
              <p>
                Indexed strictly on your PC for instant search and cited answers. Your files are never uploaded to any
                cloud server and never used to train AI models.
              </p>
            </div>
          </article>
          <article className="gb-privacy-usage-item">
            <span className="gb-privacy-item-icon" aria-hidden="true">
              <MessageSquare size={16} />
            </span>
            <div>
              <h4>Chat History &amp; Memory</h4>
              <p>
                Conversations are stored locally on your PC so your workspace works offline. Clear them anytime or wipe
                everything via Reset Application Data.
              </p>
            </div>
          </article>
          <article className="gb-privacy-usage-item">
            <span className="gb-privacy-item-icon" aria-hidden="true">
              <Save size={16} />
            </span>
            <div>
              <h4>Automatic .bak Backups</h4>
              <p>
                Before saving edits in Document Studio, GhostBrain creates a local <code>.bak</code> copy beside your
                file to protect against accidental data loss.
              </p>
            </div>
          </article>
          <article className="gb-privacy-usage-item">
            <span className="gb-privacy-item-icon" aria-hidden="true">
              <EyeOff size={16} />
            </span>
            <div>
              <h4>Zero Telemetry</h4>
              <p>
                No analytics SDKs, no behavioral usage tracking, no silent crash beacons, and no background tracking
                servers running on your computer.
              </p>
            </div>
          </article>
        </div>
      </div>

      {/* 3 & 4. Offline Architecture + Optional Remote Mobile Access */}
      <div className="gb-settings-grid">
        <div className="gb-settings-card">
          <div className="gb-row">
            <h3>
              <span className="gb-privacy-inline-heading">
                <WifiOff size={16} aria-hidden="true" /> How GhostBrain works without internet
              </span>
            </h3>
            <Badge tone="success">Airplane Mode ready</Badge>
          </div>
          <ul className="gb-privacy-checklist">
            <li>
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>
                <strong>Local indexing &amp; hybrid search:</strong> Keyword and meaning search run inside your local
                database right on this device.
              </span>
            </li>
            <li>
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>
                <strong>On-device AI (Qwen3.5):</strong> Local answers are generated on your own CPU or GPU using
                downloaded <code>Qwen3.5</code> models — internet is only needed for initial downloads or updates.
              </span>
            </li>
            <li>
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>
                <strong>Offline license verification:</strong> Paid license keys are verified locally on your computer
                with zero phone-home DRM, so your plan works even completely offline.
              </span>
            </li>
          </ul>
        </div>

        <div className="gb-settings-card">
          <div className="gb-row">
            <h3>
              <span className="gb-privacy-inline-heading">
                <Smartphone size={16} aria-hidden="true" /> Optional remote mobile access (/remote)
              </span>
            </h3>
            <Badge tone={activePairedDevices.length > 0 ? 'success' : undefined}>
              {activePairedDevices.length > 0 ? `${activePairedDevices.length} paired` : 'Inactive by default'}
            </Badge>
          </div>
          <ul className="gb-privacy-checklist">
            <li>
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>
                <strong>Inactive until you opt in:</strong> Remote access does nothing unless you explicitly scan a QR
                code or complete Device Approval on this computer.
              </span>
            </li>
            <li>
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>
                <strong>Direct end-to-end encryption:</strong> Questions and answers are encrypted directly between your
                phone and this desktop.
              </span>
            </li>
            <li>
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>
                <strong>Zero-knowledge relay &amp; instant revoke:</strong> The Remote Connectivity Service only passes
                unreadable ciphertext and stores zero files or chats. Revoking a device cuts access immediately.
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

      {/* 5. Full In-App Privacy Policy (Readable 100% Offline) */}
      <div className="gb-settings-card" data-purpose="offline-privacy-policy">
        <div className="gb-row">
          <h3>Privacy Policy (Offline Edition)</h3>
          <Badge>Readable 100% offline</Badge>
        </div>
        <p className="gb-muted">
          Plain-English summary of how GhostBrain Desktop handles your data. Available anytime without an internet
          connection.
        </p>

        <div className="gb-privacy-policy-list">
          <details className="gb-privacy-accordion" open>
            <summary>1. Data Ownership &amp; Local Processing</summary>
            <p>
              You retain 100% ownership and control over your files, folder indexes, notes, and conversations.
              GhostBrain processes your documents exclusively on your own computer to build search indexes, generate
              answers with your selected local AI model, and let you edit files in Document Studio. GhostBrain only
              accesses folders that you explicitly add.
            </p>
          </details>
          <details className="gb-privacy-accordion">
            <summary>2. Zero Cloud Storage</summary>
            <p>
              GhostBrain does not operate a cloud document drive or central chat archive. Neither your source files,
              extracted text chunks, embeddings, nor conversation histories are stored on GhostBrain servers. When
              optional mobile remote pairing is used, the Remote Connectivity Service transiently forwards end-to-end
              encrypted ciphertext between your paired devices and retains zero message or document content.
            </p>
          </details>
          <details className="gb-privacy-accordion">
            <summary>3. Billing Privacy</summary>
            <p>
              If you choose to upgrade from Free Starter, checkout happens externally in your browser through our
              payment processor. GhostBrain Desktop never sees, collects, or stores your credit card number or billing
              address. After purchase, only your signed offline license key (<code>GB1…</code>) is verified locally
              inside the app without continuous online check-ins.
            </p>
          </details>
          <details className="gb-privacy-accordion">
            <summary>4. Security Controls</summary>
            <p>
              The desktop interface runs in a sandboxed renderer process isolated from raw filesystem APIs. Document
              reads and writes are restricted strictly to your approved folders, blocking path traversal and unsafe
              links. Edits create automatic local <code>.bak</code> backups before saving. Optional mobile connections
              require explicit Device Approval and can be revoked instantly from Paired Devices.
            </p>
          </details>
          <details className="gb-privacy-accordion">
            <summary>5. Right to Delete &amp; Reset App Data</summary>
            <p>
              You can remove individual folders from Knowledge &amp; Documents, delete saved conversations from the
              Assistant, revoke paired devices, or purge all local application data at once (chat history, indexed
              chunks, and watched folder links) using <strong>Reset Application Data</strong> in Advanced settings.
              Resetting or removing indexes never deletes your original documents on disk.
            </p>
            <div style={{ marginTop: '0.65rem' }}>
              <Button variant="secondary" onClick={onOpenResetData}>
                <Trash2 size={14} aria-hidden="true" /> Open Reset App Data
              </Button>
            </div>
          </details>
        </div>
      </div>
    </section>
  );
}
