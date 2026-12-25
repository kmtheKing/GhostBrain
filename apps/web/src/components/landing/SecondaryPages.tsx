import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Database,
  Download,
  FileCode2,
  FileSpreadsheet,
  FileText,
  FileType,
  FolderLock,
  HardDrive,
  Lock,
  Monitor,
  Phone,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  CONNECTIVITY_MODES,
  HARDWARE_PROFILES,
  HELP_CENTER_FAQS,
  INSTALL_WALKTHROUGH_STEPS,
  PLATFORM_DOWNLOADS,
  R2_INSTALLER_FILENAME,
  R2_INSTALLER_SHA256,
  R2_INSTALLER_VERSION,
  SUPPORTED_FORMATS,
  SiteRoute,
  TRUST_QUOTE,
} from './siteData';

interface NavigateProps {
  onNavigate: (route: SiteRoute | string) => void;
}

export const BreadcrumbNav: React.FC<{
  onNavigate: (route: SiteRoute) => void;
}> = ({ onNavigate }) => {
  return (
    <div className="sp-breadcrumb-bar">
      <div className="wrap">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="gb-breadcrumb-btn"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Overview</span>
        </button>
      </div>
    </div>
  );
};

/* Shared Format Strip (Dark Obsidian styling for Secondary Pages) */
const DarkSupportedFormats: React.FC = () => (
  <section className="sp-section">
    <span className="section-kicker">Supported Document Formats</span>
    <h2 className="sp-h2">Drop in the files you already use.</h2>
    <p className="sp-lead-sm">
      Search and cite across everyday office formats with zero cloud uploads. Editable formats write an automatic sibling <code>.bak</code> backup before every save.
    </p>
    <div className="fmt-grid is-dark">
      {SUPPORTED_FORMATS.map((fmt) => {
        const Icon =
          fmt.id === 'excel'
            ? FileSpreadsheet
            : fmt.id === 'pdf'
            ? FileType
            : fmt.id === 'markdown'
            ? FileCode2
            : fmt.id === 'data'
            ? Database
            : FileText;
        return (
          <div key={fmt.id} className="fmt-item is-dark">
            <div className="fmt-item-top">
              <Icon className="w-4 h-4 fmt-ico" aria-hidden="true" />
              <strong>{fmt.title}</strong>
              <span className="fmt-ext">{fmt.extensions}</span>
            </div>
            <p>{fmt.capability}</p>
          </div>
        );
      })}
    </div>
  </section>
);

/* Shared 3-Column Connectivity Explainer + Trust Quote */
const ConnectivityExplainer: React.FC = () => (
  <section className="sp-section">
    <span className="section-kicker">How Your Data Moves</span>
    <h2 className="sp-h2">Offline desktop. Local index. Optional encrypted phone window.</h2>
    <div className="sp-grid-3">
      {CONNECTIVITY_MODES.map((mode) => (
        <article
          key={mode.id}
          className={`sp-card ${mode.id === 'offline' ? 'is-accent' : ''}`}
        >
          <span className="sp-badge">{mode.badge}</span>
          <h3>{mode.title}</h3>
          <p>{mode.body}</p>
        </article>
      ))}
    </div>
    <blockquote className="sp-trust-quote">
      &ldquo;{TRUST_QUOTE}&rdquo;
    </blockquote>
  </section>
);

/* =========================================================================
 * HARDWARE CALCULATOR & CAPABILITY PAGE (/hardware)
 * ========================================================================= */
export const HardwarePageView: React.FC<NavigateProps> = ({ onNavigate }) => {
  const [selectedIdx, setSelectedIdx] = useState(2);
  const activeHw = HARDWARE_PROFILES[selectedIdx] ?? HARDWARE_PROFILES[2];

  const totalRamMb = activeHw.ramGb * 1024;
  const osReservePct = Math.round((activeHw.osReserveMb / totalRamMb) * 100);
  const enginePct = Math.max(
    8,
    Math.round((activeHw.engineFootprintMb / totalRamMb) * 100)
  );
  const freeHeadroomPct = Math.max(0, 100 - osReservePct - enginePct);

  return (
    <div className="sp-page">
      <BreadcrumbNav onNavigate={onNavigate} />
      <div className="wrap">
        <div className="sp-hero-block">
          <span className="section-kicker">Hardware &amp; Memory Safety</span>
          <h1 className="sp-h1">
            Auto-tuned to your PC. Guaranteed 2 GB OS safety floor.
          </h1>
          <p className="sp-lead">
            GhostBrain measures your available system memory before launch and keeps 2,048 MB (2 GB) reserved so Windows, your browser, and office apps never slow down.
          </p>
        </div>

        <div className="sp-grid-3 mt-10">
          <article className="sp-card">
            <span className="sp-badge">Mode 01</span>
            <h3>Search Only</h3>
            <p>
              Find and open exact passages in under 20 ms with near-zero CPU overhead on any Windows laptop.
            </p>
            <div className="sp-card-foot">Min: 4 GB RAM · Unlimited Local Search</div>
          </article>

          <article className="sp-card">
            <span className="sp-badge">Mode 02</span>
            <h3>CPU Mode</h3>
            <p>
              Runs compact local language models on background CPU threads while keeping your desktop responsive.
            </p>
            <div className="sp-card-foot">Recommended: 8–16 GB System RAM</div>
          </article>

          <article className="sp-card is-accent">
            <span className="sp-badge is-pop">Mode 03 · Accelerated</span>
            <h3>GPU Acceleration</h3>
            <p>
              Supported graphics hardware speeds up local replies past 100 tokens/sec using native Windows DirectML.
            </p>
            <div className="sp-card-foot">DirectML Hardware Acceleration</div>
          </article>
        </div>

        <div className="sp-section">
          <h2 className="sp-h2">Interactive RAM Profile Selector</h2>
          <div className="sp-hw-grid">
            {HARDWARE_PROFILES.map((hw, idx) => (
              <button
                key={hw.id}
                type="button"
                aria-pressed={selectedIdx === idx}
                onClick={() => setSelectedIdx(idx)}
                className="gb-hw-card"
              >
                <div className="sp-hw-ram">{hw.ramGb} GB RAM</div>
                <div className="sp-hw-name">{hw.engineName}</div>
                <div className="sp-hw-speed">{hw.speed}</div>
              </button>
            ))}
          </div>

          <div className="sp-panel mt-6">
            <div className="sp-hw-detail-grid">
              <div>
                <div className="sp-hw-tags">
                  <span className="sp-badge is-pop">{activeHw.modeTag}</span>
                  <span className="sp-mono-muted">{activeHw.speed}</span>
                </div>
                <h3 className="sp-h3 mt-3">{activeHw.engineName}</h3>
                <p className="sp-body">{activeHw.description}</p>

                <div className="lab-mem-box mt-6">
                  <div className="lab-mem-meta">
                    <span>System RAM: {activeHw.ramGb} GB ({totalRamMb} MB)</span>
                    <span>2,048 MB OS Reserve Locked</span>
                  </div>
                  <div className="lab-mem-bar">
                    <span className="mem-seg-os" style={{ width: `${osReservePct}%` }} />
                    <span className="mem-seg-gb" style={{ width: `${enginePct}%` }} />
                    <span className="mem-seg-free" style={{ width: `${freeHeadroomPct}%` }} />
                  </div>
                  <div className="lab-mem-legend">
                    <span><i className="dot-os" /> OS Reserve ({osReservePct}%)</span>
                    <span><i className="dot-gb" /> GhostBrain ({enginePct}%)</span>
                    <span><i className="dot-free" /> Free Headroom ({freeHeadroomPct}%)</span>
                  </div>
                </div>
              </div>

              <div className="sp-specs-box">
                <div><span>Target Workload</span><strong>{activeHw.recommendedFor}</strong></div>
                <div><span>Context Window</span><strong>{activeHw.contextWindow}</strong></div>
                <div><span>GPU Acceleration</span><strong>DirectML Compatible</strong></div>
                <div><span>UI Responsiveness</span><strong>Worker Thread Isolated</strong></div>
              </div>
            </div>
          </div>
        </div>

        <div className="sp-cta-row">
          <a
            href="/download"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/download');
            }}
            className="btn primary"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Download for Windows (v{R2_INSTALLER_VERSION})</span>
          </a>
          <a
            href="/#pricing"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/#pricing');
            }}
            className="btn"
          >
            <span>Compare Plans</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * SECURITY POLICY PAGE (/security) — Synced with docs/PRIVACY_SECURITY_POLICIES.md
 * ========================================================================= */
export const SecurityPageView: React.FC<NavigateProps> = ({ onNavigate }) => {
  const [copiedSha, setCopiedSha] = useState(false);

  const copyHash = async () => {
    try {
      await navigator.clipboard.writeText(R2_INSTALLER_SHA256);
      setCopiedSha(true);
      window.setTimeout(() => setCopiedSha(false), 2200);
    } catch {
      setCopiedSha(false);
    }
  };

  return (
    <div className="sp-page">
      <BreadcrumbNav onNavigate={onNavigate} />
      <div className="wrap">
        <div className="sp-hero-block">
          <span className="section-kicker">
            Security Policy &amp; Architecture Disclosure · v1.0
          </span>
          <h1 className="sp-h1">Your folders. Your rules.</h1>
          <p className="sp-lead">
            GhostBrain v0.1.2 is built on local-first isolation and zero-knowledge remote transport. Below is an honest, codebase-verified disclosure of our safeguards, cryptography, threat model, and known boundaries.
          </p>
        </div>

        <ConnectivityExplainer />

        {/* VISUAL SECURITY PROOF & DATA FLOW ARCHITECTURE DIAGRAM */}
        <section className="sp-section">
          <span className="section-kicker">Visual Security Proof</span>
          <h2 className="sp-h2">Data flow &amp; air-gap boundary diagram.</h2>
          <p className="sp-lead-sm">
            Every core workflow executes inside your Windows PC boundary. Only when you explicitly pair and approve a phone does locked ciphertext traverse the optional dotted relay path.
          </p>

          <div className="sp-arch-box">
            <svg
              width="960"
              height="310"
              viewBox="0 0 960 310"
              className="sp-arch-svg"
              role="img"
              aria-label="Architecture diagram showing local folders flowing to the local AI engine and local SQLite index protected by Windows login/BitLocker plus Windows DPAPI keys inside an air-gapped PC boundary sending 0 bytes to cloud AI, plus an optional separate dotted end-to-end encrypted relay path to your phone"
            >
              <rect x="16" y="18" width="530" height="274" rx="16" className="arch-boundary" />
              <text x="38" y="46" className="arch-kicker">ON YOUR WINDOWS PC · AIR-GAPPED BOUNDARY</text>

              <rect x="40" y="76" width="186" height="92" rx="12" className="arch-node" />
              <text x="133" y="108" textAnchor="middle" className="arch-title">Your Local Folders</text>
              <text x="133" y="128" textAnchor="middle" className="arch-sub">.docx · .xlsx · .pdf · .md</text>
              <text x="133" y="148" textAnchor="middle" className="arch-muted">Files never leave folder</text>

              <line x1="226" y1="122" x2="278" y2="122" className="arch-arrow" />
              <polygon points="274,116 286,122 274,128" className="arch-arrowhead" />

              <rect x="288" y="70" width="234" height="104" rx="12" className="arch-node-strong" />
              <text x="405" y="99" textAnchor="middle" className="arch-title-light">Local AI Engine &amp; SQLite</text>
              <text x="405" y="118" textAnchor="middle" className="arch-sub-light">Windows Login / BitLocker</text>
              <text x="405" y="138" textAnchor="middle" className="arch-mono-pop">DPAPI for Keys &amp; License</text>
              <text x="405" y="157" textAnchor="middle" className="arch-muted-light">Sibling .bak before every save</text>

              <rect x="40" y="206" width="482" height="58" rx="10" className="arch-floor" />
              <text x="281" y="232" textAnchor="middle" className="arch-title">Offline Desktop Processing (Default)</text>
              <text x="281" y="250" textAnchor="middle" className="arch-muted">Works in Airplane Mode · 2 GB OS RAM Safety Floor · Zero Telemetry</text>

              <line x1="572" y1="22" x2="572" y2="288" className="arch-wall" />
              <rect x="546" y="74" width="52" height="30" rx="6" className="arch-wall-badge" />
              <text x="572" y="93" textAnchor="middle" className="arch-wall-txt">0 B</text>

              <rect x="634" y="42" width="308" height="92" rx="12" className="arch-node-dead" />
              <text x="788" y="78" textAnchor="middle" className="arch-title-dim">External Cloud / Third-Party AI</text>
              <text x="788" y="99" textAnchor="middle" className="arch-muted-dim">Blocked by Default Boundary</text>
              <text x="788" y="118" textAnchor="middle" className="arch-mono-pop">0 Bytes Uploaded</text>

              <line x1="522" y1="88" x2="628" y2="88" className="arch-blocked-line" />

              <path d="M522 152 L600 152 L600 228 L634 228" className="arch-dotted" />
              <rect x="634" y="182" width="144" height="92" rx="12" className="arch-node-relay" />
              <text x="706" y="212" textAnchor="middle" className="arch-title-light">Blind Relay</text>
              <text x="706" y="230" textAnchor="middle" className="arch-sub-light">Ciphertext Only</text>
              <text x="706" y="248" textAnchor="middle" className="arch-mono-soft">X25519 +</text>
              <text x="706" y="262" textAnchor="middle" className="arch-mono-soft">AES-256-GCM</text>

              <line x1="778" y1="228" x2="816" y2="228" className="arch-dotted" />

              <rect x="818" y="182" width="124" height="92" rx="12" className="arch-node-relay" />
              <text x="880" y="216" textAnchor="middle" className="arch-title-light">Your Phone</text>
              <text x="880" y="235" textAnchor="middle" className="arch-sub-light">Live Window</text>
              <text x="880" y="254" textAnchor="middle" className="arch-muted-light">0 files stored</text>

              <text x="788" y="166" textAnchor="middle" className="arch-opt-label">OPTIONAL · DEVICE APPROVAL REQUIRED</text>
            </svg>
          </div>
        </section>

        {/* WHAT THE BLIND RELAY CAN & CANNOT SEE MATRIX */}
        <section className="sp-section">
          <span className="section-kicker">Remote Relay Transparency</span>
          <h2 className="sp-h2">What the blind relay can &amp; cannot see.</h2>
          <div className="cmp-wrap sp-dark-table-wrap" role="region" aria-label="Blind relay visibility matrix" tabIndex={0}>
            <table className="sp-table">
              <thead>
                <tr>
                  <th scope="col">Data Type</th>
                  <th scope="col">Visible to Relay / Cloudflare Edge?</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Document contents, PDFs, Word/Excel files, <code>.bak</code> backups</th>
                  <td><strong className="sp-no">No</strong> — never leave your PC (except cited excerpts inside E2EE replies)</td>
                </tr>
                <tr>
                  <th scope="row">Plaintext chat questions, AI answers, citations, Quick Notes</th>
                  <td><strong className="sp-no">No</strong> — end-to-end encrypted via AES-256-GCM</td>
                </tr>
                <tr>
                  <th scope="row">Plaintext 8-character pairing code (<code>GB-XXXX-XXXX</code>)</th>
                  <td><strong className="sp-no">No</strong> — only SHA-256 <code>codeHash</code> (≤10 min TTL) for manual lookup</td>
                </tr>
                <tr>
                  <th scope="row">Private identity keys or session decryption keys</th>
                  <td><strong className="sp-no">No</strong> — never leave user devices</td>
                </tr>
                <tr>
                  <th scope="row">Random <code>sessionId</code>, device fingerprint, role, online status, IP address, frame size/timing</th>
                  <td><strong className="sp-yes">Yes</strong> — transient transport metadata needed to route WebSocket connections and enforce rate limits</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* VERIFIED CRYPTO STACK & HARDENING */}
        <section className="sp-section">
          <span className="section-kicker">Verified Cryptography &amp; Hardening</span>
          <h2 className="sp-h2">Built with standard, auditable primitives.</h2>
          <div className="sp-grid-3 mt-6">
            <article className="sp-card">
              <FolderLock className="w-5 h-5 sp-ico" aria-hidden="true" />
              <h3>Desktop &amp; Filesystem</h3>
              <p>
                Electron renderer uses <code>sandbox: true</code>, <code>contextIsolation: true</code>, <code>nodeIntegration: false</code>, strict CSP, and default-denied permissions. <code>path-authorizer.ts</code> blocks traversal, symlinks/junctions, alternate data streams, and hardlinks; <code>safe-write.js</code> uses atomic <code>.tmp</code> + <code>fsync</code> + sibling <code>.bak</code> backups.
              </p>
            </article>
            <article className="sp-card">
              <Phone className="w-5 h-5 sp-ico" aria-hidden="true" />
              <h3>/remote E2EE Protocol</h3>
              <p>
                Ephemeral <strong>X25519</strong> ECDH, mutually signed with <strong>Ed25519</strong>, deriving directional keys via <strong>HKDF-SHA256</strong> for <strong>AES-256-GCM</strong> (nonce-after-tag). Pairing uses <strong>PBKDF2-HMAC-SHA256 (600,000 iterations)</strong>, transcript HMAC-SHA256, 5-min desktop code expiry, 3-strike lockout, and instant revoke.
              </p>
            </article>
            <article className="sp-card">
              <ShieldCheck className="w-5 h-5 sp-ico" aria-hidden="true" />
              <h3>Offline Licensing &amp; Keys</h3>
              <p>
                Paid keys verify offline using <strong>Ed25519</strong> public-key signatures with zero recurring phone-home. Webhook minting uses HMAC-SHA256 with a 5-min replay window and 7-day <code>/claim</code> TTL. Local secrets use Windows DPAPI (<code>safeStorage</code>).
              </p>
            </article>
          </div>
        </section>

        {/* THREAT MODEL & KNOWN BOUNDARIES */}
        <section className="sp-section">
          <span className="section-kicker">Threat Model &amp; Honest Boundaries</span>
          <h2 className="sp-h2">What GhostBrain protects — and what relies on Windows.</h2>
          <div className="pg-boundary-grid">
            <article className="pg-boundary-card is-local">
              <div className="pg-boundary-head">
                <Check className="w-5 h-5 sp-ico" aria-hidden="true" />
                <h3>Protected By GhostBrain</h3>
              </div>
              <ul>
                <li><Check className="w-4 h-4" aria-hidden="true" /><span>Cloud AI data leakage (documents &amp; prompts stay local)</span></li>
                <li><Check className="w-4 h-4" aria-hidden="true" /><span>Zero telemetry, analytics SDKs, or silent crash uploads</span></li>
                <li><Check className="w-4 h-4" aria-hidden="true" /><span>Compromised/curious relay (active traffic is AES-256-GCM ciphertext)</span></li>
                <li><Check className="w-4 h-4" aria-hidden="true" /><span>Folder-escape, symlink, hardlink &amp; partial-write corruption</span></li>
                <li><Check className="w-4 h-4" aria-hidden="true" /><span>Forged or tampered offline license keys</span></li>
              </ul>
            </article>
            <article className="pg-boundary-card">
              <div className="pg-boundary-head">
                <ShieldAlert className="w-5 h-5 sp-ico" aria-hidden="true" />
                <h3>Shared Responsibilities &amp; Limits</h3>
              </div>
              <ul>
                <li><ArrowRight className="w-4 h-4" aria-hidden="true" /><span><strong>Local SQLite file at rest:</strong> <code>brain.sqlite</code> in v0.1.2 does not yet use a SQLCipher key pragma — enable <strong>Windows BitLocker</strong> on sensitive laptops.</span></li>
                <li><ArrowRight className="w-4 h-4" aria-hidden="true" /><span><strong>OS malware / unlocked PC:</strong> Cannot protect against malware or physical access inside an unlocked Windows account.</span></li>
                <li><ArrowRight className="w-4 h-4" aria-hidden="true" /><span><strong>Lost paired phone:</strong> Keep screen locks enabled and click <strong>Revoke access</strong> promptly.</span></li>
                <li><ArrowRight className="w-4 h-4" aria-hidden="true" /><span><strong>AI accuracy:</strong> Always verify critical facts by clicking <code>[S1]</code> citations.</span></li>
                <li><ArrowRight className="w-4 h-4" aria-hidden="true" /><span><strong>Certifications:</strong> No formal HIPAA, SOC 2 Type II, ISO 27001, or third-party pentest report yet.</span></li>
              </ul>
            </article>
          </div>
        </section>

        {/* SHA-256 VERIFICATION & VULNERABILITY DISCLOSURE */}
        <section className="sp-section">
          <span className="section-kicker">Installer Integrity &amp; Disclosure</span>
          <h2 className="sp-h2">Verify your download &amp; report vulnerabilities privately.</h2>
          <div className="sp-panel">
            <div className="sp-hash-head">
              <span>{R2_INSTALLER_FILENAME} · SHA-256 Checksum</span>
              <button type="button" onClick={copyHash} className="gb-copy-hash-btn">
                {copiedSha ? <Check className="w-3 h-3" aria-hidden="true" /> : <Copy className="w-3 h-3" aria-hidden="true" />}
                <span>{copiedSha ? 'Copied' : 'Copy Hash'}</span>
              </button>
            </div>
            <code className="sp-code-line">{R2_INSTALLER_SHA256}</code>
            <code className="sp-code-line is-cmd">
              Get-FileHash &quot;{R2_INSTALLER_FILENAME}&quot; -Algorithm SHA256
            </code>
          </div>

          <div className="sp-panel mt-5 sp-disclosure">
            <h3>Responsible Vulnerability Disclosure (Private Only)</h3>
            <p>
              Please do <strong>not</strong> open public issues for security vulnerabilities. Report privately via{' '}
              <a
                href="https://github.com/kmtheKing/GhostBrain/security/advisories/new"
                target="_blank"
                rel="noopener noreferrer"
                className="gb-link-sage"
              >
                GitHub Private Security Advisory
              </a>
              . Good-faith researchers are covered by our Safe Harbor policy.
            </p>
            <div className="sp-sla-row">
              <span><strong>72h</strong> initial response</span>
              <span><strong>7 days</strong> triage</span>
              <span><strong>30 days</strong> critical fix target</span>
              <span><strong>90 days</strong> coordinated disclosure</span>
            </div>
            <p className="sp-small-muted">
              Machine-readable policy:{' '}
              <a href="/.well-known/security.txt" className="gb-link-sage">
                /.well-known/security.txt
              </a>{' '}
              (RFC 9116).
            </p>
          </div>

          <div className="sp-cta-row">
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/privacy');
              }}
              className="btn primary"
            >
              <span>Read Privacy Policy</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </a>
            <a
              href="/download"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/download');
              }}
              className="btn"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download v{R2_INSTALLER_VERSION}</span>
            </a>
          </div>
        </section>
      </div>
    </div>
  );
};

/* =========================================================================
 * DOWNLOAD & QUICKSTART / HELP CENTER VIEW (/download, /quickstart)
 * ========================================================================= */
export const DownloadAndQuickstartView: React.FC<
  NavigateProps & { mode: 'download' | 'quickstart' }
> = ({ onNavigate, mode }) => {
  const [copiedSha, setCopiedSha] = useState(false);

  const copyChecksum = async () => {
    try {
      await navigator.clipboard.writeText(R2_INSTALLER_SHA256);
      setCopiedSha(true);
      window.setTimeout(() => setCopiedSha(false), 2200);
    } catch {
      setCopiedSha(false);
    }
  };

  return (
    <div className="sp-page">
      <BreadcrumbNav onNavigate={onNavigate} />
      <div className="wrap">
        <div className="sp-hero-block">
          <span className="section-kicker">
            {mode === 'download'
              ? `Official Release · v${R2_INSTALLER_VERSION}`
              : 'Installation Guide & Help Center'}
          </span>
          <h1 className="sp-h1">
            {mode === 'download'
              ? 'Bring your first folder.'
              : 'Get started in minutes.'}
          </h1>
          <p className="sp-lead">
            {mode === 'download'
              ? 'Free Starter includes 1 watched folder, unlimited local search, and cited answers for $0 forever. No account or credit card required.'
              : 'A calm, plain-English walkthrough covering installation, the 4-step welcome setup, supported files, privacy modes, and troubleshooting.'}
          </p>
        </div>

        <div className="sp-dl-grid">
          {PLATFORM_DOWNLOADS.map((platform) => (
            <div
              key={platform.id}
              className={`sp-card sp-dl-card ${
                platform.status === 'available' ? 'is-accent' : ''
              }`}
            >
              <div>
                <div className="sp-dl-top">
                  <div className="sp-dl-title">
                    <Monitor className="w-5 h-5 sp-ico" aria-hidden="true" />
                    <span>{platform.name}</span>
                  </div>
                  <span
                    className={`sp-badge ${
                      platform.status === 'available' ? 'is-pop' : ''
                    }`}
                  >
                    {platform.status === 'available'
                      ? `v${R2_INSTALLER_VERSION} Ready`
                      : 'Coming Soon'}
                  </span>
                </div>

                <div className="sp-mono-muted mt-3">
                  Architecture: {platform.architecture}
                </div>

                {platform.status === 'available' ? (
                  <>
                    <p className="sp-body mt-4">
                      Free Starter: 1 watched folder · Unlimited local search · $0 forever. Self-contained Windows installer with zero cloud setup.
                    </p>
                    <div className="sp-mono-cream mt-2">
                      {platform.filename} · {platform.size}
                    </div>
                  </>
                ) : (
                  <p className="sp-body mt-4">
                    Native macOS Universal build (Apple Silicon and Intel) is currently in development.
                  </p>
                )}
              </div>

              <div className="sp-dl-foot">
                {platform.status === 'available' ? (
                  <>
                    <a
                      href={platform.downloadUrl}
                      download={platform.filename}
                      className="btn primary w-full"
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                      <span>Download for Windows — Free</span>
                    </a>
                    <div className="sp-hash-box">
                      <div className="sp-hash-head">
                        <span>SHA-256 Checksum</span>
                        <button
                          type="button"
                          onClick={copyChecksum}
                          className="gb-copy-hash-btn"
                        >
                          {copiedSha ? (
                            <>
                              <Check className="w-3 h-3" aria-hidden="true" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" aria-hidden="true" />
                              <span>Copy Hash</span>
                            </>
                          )}
                        </button>
                      </div>
                      <code>{R2_INSTALLER_SHA256}</code>
                    </div>
                  </>
                ) : (
                  <button type="button" disabled className="btn w-full">
                    macOS Build in Progress
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="sp-tip-box">
          <ShieldAlert className="w-5 h-5 sp-ico shrink-0" aria-hidden="true" />
          <p>
            <strong>Windows SmartScreen first-run tip:</strong> If Windows shows &ldquo;Windows protected your PC&rdquo;, verify the SHA-256 hash above in PowerShell (
            <code>Get-FileHash &quot;{R2_INSTALLER_FILENAME}&quot; -Algorithm SHA256</code>
            ), then click <strong>More info &rarr; Run anyway</strong>. Installing to another drive? Pick a subfolder like <code>D:\GhostBrain</code>.
          </p>
        </div>

        <section className="sp-section">
          <span className="section-kicker">4-Step Installation &amp; First-Run Walkthrough</span>
          <h2 className="sp-h2">From download to cited answers in minutes.</h2>
          <div className="sp-walkthrough">
            {INSTALL_WALKTHROUGH_STEPS.map((item) => (
              <article key={item.step} className="sp-step-card">
                <span className="sp-step-num">{item.step}</span>
                <h3>{item.title}</h3>
                <div className="sp-step-summary">{item.summary}</div>
                <p>{item.detail}</p>
              </article>
            ))}
          </div>
          <p className="sp-claim-hint">
            <HardDrive className="w-4 h-4 inline mr-1.5" aria-hidden="true" />
            Already bought a license?{' '}
            <a
              href="/claim"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/claim');
              }}
              className="gb-link-sage"
            >
              Claim your offline license key &rarr;
            </a>
          </p>
        </section>

        {mode === 'quickstart' && (
          <>
            <DarkSupportedFormats />
            <ConnectivityExplainer />
          </>
        )}

        <section className="sp-section" id="help">
          <span className="section-kicker">Help &amp; FAQ</span>
          <h2 className="sp-h2">Plain-English troubleshooting &amp; answers.</h2>
          <div className="sp-faq-list">
            {HELP_CENTER_FAQS.map((item, idx) => (
              <details key={item.question} open={idx === 0}>
                <summary>{item.question}</summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
          <div className="sp-cta-row">
            <a
              href="/docs"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/docs');
              }}
              className="btn primary"
            >
              <span>Browse Full Docs</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </a>
            <a
              href="/refunds"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/refunds');
              }}
              className="btn"
            >
              <span>14-Day Refund Policy</span>
            </a>
          </div>
        </section>
      </div>
    </div>
  );
};

/* =========================================================================
 * LEGAL POLICIES VIEW (/privacy, /terms, /refunds)
 * /privacy synced with docs/PRIVACY_SECURITY_POLICIES.md
 * Merchant of Record (Dodo Payments) disclosure lives strictly here.
 * ========================================================================= */
export const LegalPageView: React.FC<
  NavigateProps & { kind: 'privacy' | 'terms' | 'refunds' }
> = ({ onNavigate, kind }) => {
  return (
    <div className="sp-page">
      <BreadcrumbNav onNavigate={onNavigate} />
      <div className="wrap sp-legal-wrap">
        <span className="section-kicker">
          Effective December 20, 2026 · Aligned with Desktop v{R2_INSTALLER_VERSION}
        </span>
        <h1 className="sp-h1">
          {kind === 'privacy'
            ? 'Privacy Policy'
            : kind === 'terms'
            ? 'Terms of Service'
            : '14-Day Refund Policy'}
        </h1>

        <div className="sp-legal-tabs">
          {(
            [
              { id: 'privacy', label: 'Privacy', route: '/privacy' as SiteRoute },
              { id: 'terms', label: 'Terms', route: '/terms' as SiteRoute },
              { id: 'refunds', label: 'Refunds', route: '/refunds' as SiteRoute },
            ] as const
          ).map((tab) => (
            <a
              key={tab.id}
              href={tab.route}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(tab.route);
              }}
              aria-current={kind === tab.id ? 'page' : undefined}
              className="gb-legal-tab"
            >
              {tab.label}
            </a>
          ))}
        </div>

        {kind === 'privacy' && (
          <div className="sp-legal-sections">
            <p className="sp-lead-sm">
              GhostBrain is built on a simple rule: <strong>your files belong on your computer, not on someone else&apos;s cloud.</strong> Zero telemetry SDKs, zero analytics, and zero document uploads.
            </p>

            {/* At a Glance Table */}
            <div className="cmp-wrap sp-dark-table-wrap" role="region" aria-label="Privacy at a glance" tabIndex={0}>
              <table className="sp-table">
                <thead>
                  <tr>
                    <th scope="col">Category</th>
                    <th scope="col">What It Includes</th>
                    <th scope="col">Where It Lives</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Always on your PC</th>
                    <td>Original documents, local SQLite index (<code>brain.sqlite</code>), chat history, sibling <code>.bak</code> backups, downloaded <code>Qwen3.5</code> models, <code>activity-log.jsonl</code>, <code>app.log</code>, and your license key.</td>
                    <td>Your Windows drive (<code>%APPDATA%\GhostBrain</code>). Never uploaded.</td>
                  </tr>
                  <tr>
                    <th scope="row">Optional / relevant network</th>
                    <td>AI model downloads (<code>huggingface.co</code>), optional <code>/remote</code> encrypted relay, passive launch update check (<code>autoDownload = false</code>), website / checkout / <code>/claim</code>.</td>
                    <td>Direct HTTPS/WSS to the specific service listed below.</td>
                  </tr>
                  <tr>
                    <th scope="row">Never collected</th>
                    <td>Document contents, filenames, paths, queries, prompts, AI answers, citations, embeddings, analytics, tracking cookies, crash beacons, or card numbers.</td>
                    <td><strong>Nowhere.</strong></td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="sp-panel sp-legal-body">
              <h2>Exact Local Storage Breakdown (<code>%APPDATA%\GhostBrain</code>)</h2>
              <p>
                <strong><code>data\brain.sqlite</code></strong> (plus <code>-wal</code>/<code>-shm</code>): Local SQLite FTS5 keyword index, 256-dim vector embeddings, BLAKE3-256 content hashes, chat timeline, watched folders, paired devices, and DPAPI-protected keys/license. <em>Note:</em> v0.1.2 does not yet apply a SQLCipher password pragma to <code>brain.sqlite</code>; protect your drive with your Windows login and <strong>BitLocker</strong> full-disk encryption.
              </p>
              <p>
                <strong><code>models\</code></strong>: Optional local <code>Qwen3.5</code> <code>.gguf</code> weights downloaded at your request. <strong><code>activity-log.jsonl</code></strong> (~500 entries) &amp; <strong><code>logs\app.log</code></strong> (rotates at 5 MB) remain strictly on your PC.
              </p>
              <p>
                <strong>Sibling <code>.bak</code> backups:</strong> Saving an in-place edit creates an automatic sibling <code>&lt;filename&gt;.bak</code> backup beside the original file before every save. Your files are never uploaded to train any AI model.
              </p>
            </div>

            <div className="sp-panel sp-legal-body">
              <h2>Honest Outbound Network Connections</h2>
              <p>
                <strong>Model downloads (<code>huggingface.co</code>):</strong> Only when you click Download in AI Models (standard HTTPS IP/user-agent metadata, zero documents).
              </p>
              <p>
                <strong>Optional Remote Connectivity (<code>wss://ghostbrain-relay.kamalmoayed.workers.dev</code>):</strong> When online, Desktop keeps an idle standby WebSocket (<code>PING</code>/<code>PONG</code> every 25s with random session ID &amp; device fingerprint). No documents or chats travel until you pair and approve a phone; manual pairing sends only a SHA-256 code hash (≤10 min TTL), and approved traffic is AES-256-GCM ciphertext.
              </p>
              <p>
                <strong>Update check (<code>github.com/kmtheKing/GhostBrain/releases/latest/download</code>):</strong> On-demand check via GitHub Releases when you choose to check for updates (zero automatic boot checks or background downloads by default; fails silently offline).
              </p>
              <p>
                <strong>Developer-only fallback:</strong> Code retains an inactive <code>OPENROUTER_API_KEY</code> env-var path for developers only; packaged installs ship with no cloud AI key.
              </p>
            </div>

            <div className="sp-panel sp-legal-body">
              <h2>Subprocessors &amp; <code>/remote</code> Browser Storage</h2>
              <p>
                <strong>Cloudflare, Inc.</strong> (website hosting, blind Durable Object relay, 7-day <code>/claim</code> cache) · <strong>Dodo Payments</strong> (Merchant of Record — billing, taxes, refunds; GhostBrain never sees card numbers) · <strong>GitHub / Microsoft</strong> (Windows installer releases &amp; private security advisories) · <strong>Hugging Face, Inc.</strong> (optional public model weights) · <strong>Google Fonts</strong> (website typography only — not loaded in Desktop).
              </p>
              <p>
                On <code>/remote</code>, zero tracking cookies are set. Browser storage holds only your companion identity key (IndexedDB <code>ghostbrain_crypto_v2</code>), pinned desktop public key/fingerprint, and a temporary offline Quick Note outbox cleared on desktop acknowledgment.
              </p>
            </div>

            <div className="sp-panel sp-legal-body">
              <h2>Instant Deletion &amp; Your Rights (GDPR / CCPA / Global)</h2>
              <p>
                <strong>1-Click Reset:</strong> Open <strong>System → Settings → Advanced → Reset App Data… → Confirm Clean Reset</strong> to wipe local chats, index rows, paired devices, and activity logs while preserving original files and downloaded models. To erase everything after uninstalling, delete <code>%APPDATA%\GhostBrain</code>:
              </p>
              <code className="sp-code-line is-cmd">
                Remove-Item -LiteralPath &quot;$env:APPDATA\GhostBrain&quot; -Recurse -Force
              </code>
              <p>
                <strong>GDPR / UK GDPR &amp; CCPA/CPRA:</strong> You retain full rights of access, rectification, erasure, portability, objection, and complaint. GhostBrain <strong>does not sell or share</strong> personal information for cross-context behavioral advertising and performs no automated profiling. Contact us via our GitHub/order receipt channels for any request relating to temporary <code>/claim</code> (≤7 days) or billing records.
              </p>
              <p>
                <strong>Regulated Environments Notice:</strong> GhostBrain does <strong>not</strong> hold formal HIPAA, SOC 2 Type II, ISO 27001, HITRUST, or FedRAMP certifications and is not a certified medical device. <strong>Do not transmit patient-identifiable ePHI through the optional <code>/remote</code> relay unless a signed BAA is in place.</strong>
              </p>
            </div>
          </div>
        )}

        {kind === 'terms' && (
          <div className="sp-panel sp-legal-body">
            <p>
              <strong>License Grant:</strong> Free Starter is licensed at $0 forever for 1 watched folder with unlimited local search. Paid licenses unlock additional features for the duration specified at purchase.
            </p>
            <p>
              <strong>Merchant of Record:</strong> Paid orders, invoicing, tax compliance, and subscription billing are handled by Dodo Payments acting as our Merchant of Record.
            </p>
            <p>
              <strong>Your Data Ownership:</strong> GhostBrain executes locally on your hardware. You retain 100% ownership and control over your source files, local indexes, and generated outputs.
            </p>
            <p>
              <strong>Offline Verification:</strong> Paid desktop licenses verify locally without requiring an ongoing internet connection or always-online account login.
            </p>
          </div>
        )}

        {kind === 'refunds' && (
          <div className="sp-panel sp-legal-body">
            <p>
              <strong>14-Day Money-Back Guarantee:</strong> We offer a full refund on all paid GhostBrain license purchases within 14 days of purchase.
            </p>
            <p>
              <strong>How to Request a Refund:</strong> Refunds and subscription cancellations are processed through our Merchant of Record, Dodo Payments. Use the receipt link from your order confirmation email to request a refund or manage cancellation.
            </p>
            <p>
              <strong>Free Starter Included:</strong> You can evaluate GhostBrain on your own PC before purchasing via Free Starter ($0 forever, 1 watched folder, unlimited local search).
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
