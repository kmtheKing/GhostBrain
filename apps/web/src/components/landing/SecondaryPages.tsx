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
  R2_INSTALLER_SIZE_MB,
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
      Search and cite across everyday office formats with zero cloud uploads. Editable formats automatically create a <code>.bak</code> safety copy before saving.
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
 * SECURITY PAGE (/security) — 3-Column Explainer + Visual Architecture SVG
 * ========================================================================= */
export const SecurityPageView: React.FC<NavigateProps> = ({ onNavigate }) => {
  return (
    <div className="sp-page">
      <BreadcrumbNav onNavigate={onNavigate} />
      <div className="wrap">
        <div className="sp-hero-block">
          <span className="section-kicker">Security &amp; Local Isolation</span>
          <h1 className="sp-h1">Your folders. Your rules.</h1>
          <p className="sp-lead">
            GhostBrain operates strictly inside the folder boundaries you select. Your files, search index, and conversation history remain on your physical Windows drive.
          </p>
        </div>

        <ConnectivityExplainer />

        {/* VISUAL SECURITY PROOF & DATA FLOW ARCHITECTURE DIAGRAM */}
        <section className="sp-section">
          <span className="section-kicker">Visual Security Proof</span>
          <h2 className="sp-h2">Data flow &amp; air-gap boundary diagram.</h2>
          <p className="sp-lead-sm">
            Every core workflow terminates inside the local PC boundary on the left. Only if you explicitly enable phone pairing does locked ciphertext travel across the optional dotted path.
          </p>

          <div className="sp-arch-box">
            <svg
              width="960"
              height="310"
              viewBox="0 0 960 310"
              className="sp-arch-svg"
              role="img"
              aria-label="Architecture diagram showing local folders flowing to the local AI engine and encrypted SQLite database inside an air-gapped PC boundary sending 0 bytes to the cloud, plus an optional separate dotted end-to-end encrypted relay path to your phone"
            >
              {/* PC Boundary */}
              <rect x="16" y="18" width="530" height="274" rx="16" className="arch-boundary" />
              <text x="38" y="46" className="arch-kicker">ON YOUR WINDOWS PC · AIR-GAPPED BOUNDARY</text>

              {/* Node 1: Local Folders */}
              <rect x="40" y="76" width="186" height="92" rx="12" className="arch-node" />
              <text x="133" y="108" textAnchor="middle" className="arch-title">Your Local Folders</text>
              <text x="133" y="128" textAnchor="middle" className="arch-sub">.docx · .xlsx · .pdf · .md</text>
              <text x="133" y="148" textAnchor="middle" className="arch-muted">Files never leave folder</text>

              {/* Arrow 1 -> 2 */}
              <line x1="226" y1="122" x2="278" y2="122" className="arch-arrow" />
              <polygon points="274,116 286,122 274,128" className="arch-arrowhead" />

              {/* Node 2: Local AI + Encrypted SQLite */}
              <rect x="288" y="70" width="234" height="104" rx="12" className="arch-node-strong" />
              <text x="405" y="102" textAnchor="middle" className="arch-title-light">Local AI Engine</text>
              <text x="405" y="122" textAnchor="middle" className="arch-sub-light">&amp; Encrypted SQLite Index</text>
              <text x="405" y="144" textAnchor="middle" className="arch-mono-pop">%APPDATA%\GhostBrain\data</text>
              <text x="405" y="160" textAnchor="middle" className="arch-muted-light">Auto .bak before edits</text>

              {/* Bottom Local Guarantee bar */}
              <rect x="40" y="206" width="482" height="58" rx="10" className="arch-floor" />
              <text x="281" y="232" textAnchor="middle" className="arch-title">Offline Desktop Processing (Default)</text>
              <text x="281" y="250" textAnchor="middle" className="arch-muted">Works in Airplane Mode · 2 GB OS RAM Safety Floor · Zero Telemetry</text>

              {/* Air-Gap Firewall Wall */}
              <line x1="572" y1="22" x2="572" y2="288" className="arch-wall" />
              <rect x="546" y="74" width="52" height="30" rx="6" className="arch-wall-badge" />
              <text x="572" y="93" textAnchor="middle" className="arch-wall-txt">0 B</text>

              {/* Top Blocked Cloud Box */}
              <rect x="634" y="42" width="308" height="92" rx="12" className="arch-node-dead" />
              <text x="788" y="78" textAnchor="middle" className="arch-title-dim">External Cloud / Third-Party AI</text>
              <text x="788" y="99" textAnchor="middle" className="arch-muted-dim">Blocked by Default Air-Gap Boundary</text>
              <text x="788" y="118" textAnchor="middle" className="arch-mono-pop">0 Bytes Uploaded</text>

              {/* Blocked line */}
              <line x1="522" y1="88" x2="628" y2="88" className="arch-blocked-line" />

              {/* Optional Dotted E2EE Remote Path */}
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

        <div className="sp-grid-3 mt-6">
          <article className="sp-card">
            <FolderLock className="w-5 h-5 sp-ico" aria-hidden="true" />
            <h3>Folder Sandbox</h3>
            <p>
              GhostBrain never scans your whole drive. It reads only the specific folders you add to Knowledge, and you can remove any folder anytime.
            </p>
          </article>
          <article className="sp-card">
            <ShieldCheck className="w-5 h-5 sp-ico" aria-hidden="true" />
            <h3>Offline License Keys</h3>
            <p>
              Works 100% offline — instant license key, zero phone-home, and no always-online account tracking how you work.
            </p>
          </article>
          <article className="sp-card">
            <Phone className="w-5 h-5 sp-ico" aria-hidden="true" />
            <h3>Instant Revoke Control</h3>
            <p>
              Desktop initiates every phone pairing with explicit Device Approval. Revoke access with one click from your PC whenever you choose.
            </p>
          </article>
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
            <span>Download GhostBrain (v{R2_INSTALLER_VERSION})</span>
          </a>
          <a
            href="/remote"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/remote');
            }}
            className="btn"
          >
            <Lock className="w-4 h-4" aria-hidden="true" />
            <span>Open Mobile Companion</span>
          </a>
        </div>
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

        {/* Platform Download Cards */}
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

        {/* SmartScreen Tip */}
        <div className="sp-tip-box">
          <ShieldAlert className="w-5 h-5 sp-ico shrink-0" aria-hidden="true" />
          <p>
            <strong>Windows SmartScreen first-run tip:</strong> If Windows shows &ldquo;Windows protected your PC&rdquo;, verify the SHA-256 hash above in PowerShell (
            <code>Get-FileHash &quot;{R2_INSTALLER_FILENAME}&quot; -Algorithm SHA256</code>
            ), then click <strong>More info &rarr; Run anyway</strong>. Installing to another drive? Pick a subfolder like <code>D:\GhostBrain</code>.
          </p>
        </div>

        {/* 4-STEP VISUAL INSTALLATION & FIRST-RUN WALKTHROUGH */}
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

        {/* PRACTICAL FAQ, TROUBLESHOOTING & SUPPORT HELP CENTER */}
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
              href="/claim"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/claim');
              }}
              className="btn primary"
            >
              <span>Claim Your License Key</span>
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
 * Merchant of Record (Dodo Payments) disclosure lives strictly here.
 * ========================================================================= */
export const LegalPageView: React.FC<
  NavigateProps & { kind: 'privacy' | 'terms' | 'refunds' }
> = ({ onNavigate, kind }) => {
  return (
    <div className="sp-page">
      <BreadcrumbNav onNavigate={onNavigate} />
      <div className="wrap sp-legal-wrap">
        <span className="section-kicker">GhostBrain Legal Policies</span>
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

        <div className="sp-panel sp-legal-body">
          {kind === 'privacy' && (
            <>
              <p>
                <strong>Zero Document Telemetry:</strong> GhostBrain never uploads, transmits, or copies your documents to remote cloud servers in Offline Mode. All file reading, indexing, search, and answer generation run 100% locally on your PC.
              </p>
              <p>
                <strong>Billing Privacy:</strong> Commercial license purchases are processed by Dodo Payments acting as our Merchant of Record. GhostBrain never receives or stores your payment card details.
              </p>
              <p>
                <strong>Mobile Relay Privacy:</strong> When you choose to use the optional /remote companion, messages and citations travel inside end-to-end encrypted AES-256-GCM envelopes. The relay server cannot read message content or document excerpts.
              </p>
              <p>
                <strong>License Delivery:</strong> The Claim Key lookup uses only your checkout payment reference to return your offline license key and does not inspect or store desktop files.
              </p>
            </>
          )}

          {kind === 'terms' && (
            <>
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
            </>
          )}

          {kind === 'refunds' && (
            <>
              <p>
                <strong>14-Day Money-Back Guarantee:</strong> We offer a full refund on all paid GhostBrain license purchases within 14 days of purchase.
              </p>
              <p>
                <strong>How to Request a Refund:</strong> Refunds and subscription cancellations are processed through our Merchant of Record, Dodo Payments. Use the receipt link from your order confirmation email to request a refund or manage cancellation.
              </p>
              <p>
                <strong>Free Starter Included:</strong> You can evaluate GhostBrain on your own PC before purchasing via Free Starter ($0 forever, 1 watched folder, unlimited local search).
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
