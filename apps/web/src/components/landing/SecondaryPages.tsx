import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Download,
  FolderLock,
  Lock,
  Monitor,
  Phone,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  HARDWARE_PROFILES,
  PLATFORM_DOWNLOADS,
  R2_INSTALLER_FILENAME,
  R2_INSTALLER_SHA256,
  R2_INSTALLER_SIZE_MB,
  R2_INSTALLER_VERSION,
  SiteRoute,
} from './siteData';

interface NavigateProps {
  onNavigate: (route: SiteRoute | string) => void;
}

export const BreadcrumbNav: React.FC<{
  onNavigate: (route: SiteRoute) => void;
}> = ({ onNavigate }) => {
  return (
    <div className="py-4 border-b border-[#2D3D32] mb-8 bg-[#0F1411]">
      <div className="w-[min(1240px,calc(100%-32px))] mx-auto">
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

/* =========================================================================
 * HARDWARE CALCULATOR & CAPABILITY PAGE (/hardware)
 * ========================================================================= */
export const HardwarePageView: React.FC<NavigateProps> = ({ onNavigate }) => {
  const [selectedIdx, setSelectedIdx] = useState(2); // 16 GB default
  const activeHw = HARDWARE_PROFILES[selectedIdx] ?? HARDWARE_PROFILES[2];

  const totalRamMb = activeHw.ramGb * 1024;
  const osReservePct = Math.round((activeHw.osReserveMb / totalRamMb) * 100);
  const enginePct = Math.max(
    8,
    Math.round((activeHw.engineFootprintMb / totalRamMb) * 100)
  );
  const freeHeadroomPct = Math.max(0, 100 - osReservePct - enginePct);

  return (
    <div className="pb-24 bg-[#0F1411] text-[#F5F2EB]">
      <BreadcrumbNav onNavigate={onNavigate} />
      <div className="w-[min(1240px,calc(100%-32px))] mx-auto">
        <div className="max-w-3xl">
          <span className="section-kicker">
            Hardware &amp; System Memory Architecture
          </span>
          <h1 className="font-serif text-[clamp(36px,5vw,68px)] font-normal text-[#F5F2EB] tracking-[-0.04em] leading-[1.0] mt-3">
            Auto-tuned to your PC. Guaranteed 2 GB OS safety floor.
          </h1>
          <p className="text-[#BCC8BC] text-base md:text-lg mt-4 leading-relaxed">
            GhostBrain measures your available system memory before launch and reserves a dedicated 2,048 MB (2 GB) safety floor so Windows, your browser, and office apps never starve for RAM.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-10">
          <div className="p-6 rounded-xl border border-[#2D3D32] bg-[#161E19] flex flex-col justify-between">
            <div>
              <div className="font-mono text-xs uppercase tracking-wider text-[#9FB0A1] font-semibold">
                Mode 01
              </div>
              <h2 className="text-xl font-bold text-[#F5F2EB] mt-2">
                Search Only
              </h2>
              <p className="text-sm text-[#BCC8BC] mt-2 leading-relaxed">
                Find and open matching passages in under 20 ms with near-zero CPU overhead on any Windows laptop.
              </p>
            </div>
            <div className="mt-6 pt-3 border-t border-[#2D3D32] text-xs font-mono text-[#9FB0A1]">
              Minimum: 4 GB RAM · Unlimited Local Search
            </div>
          </div>

          <div className="p-6 rounded-xl border border-[#2D3D32] bg-[#161E19] flex flex-col justify-between">
            <div>
              <div className="font-mono text-xs uppercase tracking-wider text-[#9FB0A1] font-semibold">
                Mode 02
              </div>
              <h2 className="text-xl font-bold text-[#F5F2EB] mt-2">
                CPU Mode
              </h2>
              <p className="text-sm text-[#BCC8BC] mt-2 leading-relaxed">
                Runs compact local language models on CPU threads in the background while keeping your desktop responsive.
              </p>
            </div>
            <div className="mt-6 pt-3 border-t border-[#2D3D32] text-xs font-mono text-[#9FB0A1]">
              Recommended: 8–16 GB System RAM
            </div>
          </div>

          <div className="p-6 rounded-xl border border-[#4D7759] bg-[#1B2B20] flex flex-col justify-between">
            <div>
              <div className="font-mono text-xs uppercase tracking-wider text-[#86CFA0] font-semibold">
                Mode 03 · Hardware Accelerated
              </div>
              <h2 className="text-xl font-bold text-[#F5F2EB] mt-2">
                GPU Acceleration
              </h2>
              <p className="text-sm text-[#D6E3D7] mt-2 leading-relaxed">
                Supported GPUs accelerate local replies past 100 tokens/sec using native Windows DirectML pipelines.
              </p>
            </div>
            <div className="mt-6 pt-3 border-t border-[#3B5F46] text-xs font-mono text-[#86CFA0]">
              DirectML Hardware Acceleration
            </div>
          </div>
        </div>

        <div className="mt-14">
          <h2 className="text-xl font-bold text-[#F5F2EB] mb-4">
            Interactive RAM Profile Selector
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {HARDWARE_PROFILES.map((hw, idx) => (
              <button
                key={hw.id}
                type="button"
                aria-pressed={selectedIdx === idx}
                onClick={() => setSelectedIdx(idx)}
                className="gb-hw-card"
              >
                <div className="font-mono text-xs text-[#86CFA0] font-bold">
                  {hw.ramGb} GB RAM
                </div>
                <div className="text-base font-bold text-[#F5F2EB] mt-1">
                  {hw.engineName}
                </div>
                <div className="text-xs text-[#BCC8BC] mt-0.5">{hw.speed}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 md:p-8 rounded-xl border border-[#2D3D32] bg-[#161E19] mt-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="px-2.5 py-1 rounded bg-[#1F4E35] text-[#F5F2EB] font-mono text-xs font-bold">
                  {activeHw.modeTag}
                </span>
                <span className="font-mono text-xs text-[#BCC8BC]">
                  {activeHw.speed}
                </span>
              </div>
              <h2 className="text-2xl md:text-3xl font-bold text-[#F5F2EB] mt-3">
                {activeHw.engineName}
              </h2>
              <p className="text-sm text-[#BCC8BC] mt-2 leading-relaxed">
                {activeHw.description}
              </p>

              <div className="mt-8">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono mb-2">
                  <span className="text-[#F5F2EB]">
                    System RAM: {activeHw.ramGb} GB ({totalRamMb} MB)
                  </span>
                  <span className="text-[#86CFA0]">
                    2,048 MB OS Reserve Guaranteed
                  </span>
                </div>
                <div className="w-full h-4 rounded-full bg-[#0F1411] border border-[#2D3D32] overflow-hidden flex">
                  <div
                    style={{ width: `${osReservePct}%` }}
                    className="bg-[#435B4B] h-full"
                    title="OS Safety Reserve"
                  />
                  <div
                    style={{ width: `${enginePct}%` }}
                    className="bg-[#2D7A4F] h-full"
                    title="GhostBrain Footprint"
                  />
                  <div
                    style={{ width: `${freeHeadroomPct}%` }}
                    className="bg-[#0F1411] h-full"
                    title="Free System Headroom"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-5 mt-3 text-xs font-mono text-[#BCC8BC]">
                  <span className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded bg-[#435B4B]" />
                    OS Reserve: {activeHw.osReserveMb} MB ({osReservePct}%)
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded bg-[#2D7A4F]" />
                    GhostBrain: ~{activeHw.engineFootprintMb} MB ({enginePct}%)
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded bg-[#0F1411] border border-[#3B4F41]" />
                    Free Headroom: {freeHeadroomPct}%
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 p-5 rounded-xl bg-[#0F1411] border border-[#2D3D32] space-y-3 font-mono text-xs">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#223027]">
                <span className="text-[#BCC8BC]">Target Workload</span>
                <span className="text-[#F5F2EB] font-semibold text-right">
                  {activeHw.recommendedFor}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#223027]">
                <span className="text-[#BCC8BC]">Context Window</span>
                <span className="text-[#F5F2EB] font-semibold text-right">
                  {activeHw.contextWindow}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#223027]">
                <span className="text-[#BCC8BC]">GPU Acceleration</span>
                <span className="text-[#86CFA0] font-semibold">
                  DirectML Compatible
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#BCC8BC]">UI Responsiveness</span>
                <span className="text-[#86CFA0] font-semibold">
                  Background Worker Isolated
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-wrap items-center gap-4">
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
 * SECURITY PAGE (/security)
 * ========================================================================= */
export const SecurityPageView: React.FC<NavigateProps> = ({ onNavigate }) => {
  return (
    <div className="pb-24 bg-[#0F1411] text-[#F5F2EB]">
      <BreadcrumbNav onNavigate={onNavigate} />
      <div className="w-[min(1240px,calc(100%-32px))] mx-auto">
        <div className="max-w-3xl">
          <span className="section-kicker">
            Security &amp; Local Isolation Architecture
          </span>
          <h1 className="font-serif text-[clamp(36px,5vw,68px)] font-normal text-[#F5F2EB] tracking-[-0.04em] leading-[1.0] mt-3">
            Your folders. Your rules.
          </h1>
          <p className="text-[#BCC8BC] text-base md:text-lg mt-4 leading-relaxed">
            GhostBrain operates strictly inside the folder boundaries you select. Your files, search index, and conversation history stay on your physical Windows drive.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-10">
          <div className="p-6 rounded-xl border border-[#2D3D32] bg-[#161E19]">
            <div className="w-10 h-10 rounded-lg bg-[#1E3527] border border-[#3B5F46] flex items-center justify-center text-[#86CFA0] mb-4">
              <FolderLock className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-bold text-[#F5F2EB]">
              1. Local Folder Sandbox
            </h2>
            <p className="text-sm text-[#BCC8BC] mt-2 leading-relaxed">
              GhostBrain never scans your entire drive. It only reads the specific folders you add to Knowledge, and you can remove a folder anytime.
            </p>
          </div>

          <div className="p-6 rounded-xl border border-[#2D3D32] bg-[#161E19]">
            <div className="w-10 h-10 rounded-lg bg-[#1E3527] border border-[#3B5F46] flex items-center justify-center text-[#86CFA0] mb-4">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-bold text-[#F5F2EB]">
              2. 100% On-Device Processing
            </h2>
            <p className="text-sm text-[#BCC8BC] mt-2 leading-relaxed">
              Indexing, semantic search, and answer generation execute entirely inside your local desktop app. Zero telemetry leaves your machine.
            </p>
          </div>

          <div className="p-6 rounded-xl border border-[#2D3D32] bg-[#161E19]">
            <div className="w-10 h-10 rounded-lg bg-[#1E3527] border border-[#3B5F46] flex items-center justify-center text-[#86CFA0] mb-4">
              <Phone className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-bold text-[#F5F2EB]">
              3. Encrypted Phone Pairing
            </h2>
            <p className="text-sm text-[#BCC8BC] mt-2 leading-relaxed">
              Remote companion access starts only when you open Devices on your PC. Messages travel end-to-end encrypted — the relay only forwards locked packets.
            </p>
          </div>
        </div>

        <div className="p-6 md:p-8 rounded-xl border border-[#2D3D32] bg-[#161E19] mt-10">
          <h2 className="text-xl font-bold text-[#F5F2EB] mb-4">
            Offline Integrity &amp; Air-Gap Guarantees
          </h2>
          <div className="space-y-4 text-sm text-[#BCC8BC] leading-relaxed">
            <p>
              <strong className="text-[#F5F2EB]">Zero-Phone-Home Licensing:</strong>{' '}
              Works 100% offline — instant license key, zero phone-home. GhostBrain verifies your license locally on your PC without contacting an external server.
            </p>
            <p>
              <strong className="text-[#F5F2EB]">Encrypted Local Index:</strong>{' '}
              Your local knowledge database uses AES-256 protection on disk, keeping sensitive notes and contracts shielded from casual inspection.
            </p>
            <p>
              <strong className="text-[#F5F2EB]">Safe In-Place Editing:</strong>{' '}
              Whenever you save edits to a <code className="font-mono text-xs text-[#F5F2EB]">.docx</code> or{' '}
              <code className="font-mono text-xs text-[#F5F2EB]">.xlsx</code> file from GhostBrain, an automatic{' '}
              <code className="font-mono text-xs text-[#F5F2EB]">.bak</code> copy is written alongside the original first.
            </p>
            <p>
              <strong className="text-[#F5F2EB]">Verified Installer Hash:</strong>{' '}
              Every Windows build ships with a published SHA-256 checksum on the Download page so you can verify file integrity before launching.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap gap-4">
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
 * DOWNLOAD & QUICKSTART VIEW (/download, /quickstart)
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
    <div className="pb-24 bg-[#0F1411] text-[#F5F2EB]">
      <BreadcrumbNav onNavigate={onNavigate} />
      <div className="w-[min(1240px,calc(100%-32px))] mx-auto">
        <div className="max-w-3xl">
          <span className="section-kicker">
            {mode === 'download'
              ? `Official Release · v${R2_INSTALLER_VERSION}`
              : '60-Second Quickstart Guide'}
          </span>
          <h1 className="font-serif text-[clamp(36px,5vw,68px)] font-normal text-[#F5F2EB] tracking-[-0.04em] leading-[1.0] mt-3">
            {mode === 'download'
              ? 'Bring your first folder.'
              : 'Ask your first question.'}
          </h1>
          <p className="text-[#BCC8BC] text-base md:text-lg mt-4 leading-relaxed">
            {mode === 'download'
              ? 'Free Starter includes 1 watched folder, unlimited local search, and cited answers for $0 forever. No account or credit card required.'
              : 'Install GhostBrain on Windows, point it at a folder you already know, and verify every answer straight from the source passage.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-10">
          {PLATFORM_DOWNLOADS.map((platform) => (
            <div
              key={platform.id}
              className={`p-6 md:p-8 rounded-xl border flex flex-col justify-between ${
                platform.status === 'available'
                  ? 'border-[#4D7759] bg-[#1B2B20]'
                  : 'border-[#2D3D32] bg-[#161E19]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 text-base font-bold text-[#F5F2EB]">
                    <Monitor
                      className="w-5 h-5 text-[#86CFA0]"
                      aria-hidden="true"
                    />
                    <span>{platform.name}</span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-mono text-xs font-semibold ${
                      platform.status === 'available'
                        ? 'bg-[#1F4E35] text-[#C8F0D6]'
                        : 'bg-[#0F1411] text-[#BCC8BC] border border-[#2D3D32]'
                    }`}
                  >
                    {platform.status === 'available'
                      ? `v${R2_INSTALLER_VERSION} Ready`
                      : 'Coming Soon'}
                  </span>
                </div>

                <div className="mt-3 font-mono text-xs text-[#BCC8BC]">
                  Architecture: {platform.architecture}
                </div>

                {platform.status === 'available' ? (
                  <div className="mt-4 space-y-2.5">
                    <p className="text-sm text-[#D6E3D7] leading-relaxed">
                      Free Starter: 1 watched folder · Unlimited local search · $0 forever. Self-contained Windows installer with zero cloud setup.
                    </p>
                    <div className="text-xs font-mono text-[#86CFA0]">
                      {platform.filename} · {platform.size}
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 text-sm text-[#BCC8BC] leading-relaxed">
                    Native macOS Universal build (Apple Silicon and Intel) is currently in development.
                  </div>
                )}
              </div>

              <div className="mt-8 pt-4 border-t border-[#3B5F46]">
                {platform.status === 'available' ? (
                  <div className="space-y-3">
                    <a
                      href={platform.downloadUrl}
                      download={platform.filename}
                      className="btn primary w-full"
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                      <span>Download for Windows — Free</span>
                    </a>

                    <div className="p-3 rounded-lg bg-[#0F1411] border border-[#2D3D32]">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#BCC8BC] mb-1.5">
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
                      <code className="block font-mono text-[11px] text-[#DCE5DD] break-all select-all">
                        {R2_INSTALLER_SHA256}
                      </code>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="btn w-full opacity-60 cursor-not-allowed"
                  >
                    macOS Build in Progress
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Windows SmartScreen First-Run Tip */}
        <div className="mt-6 p-4 md:p-5 rounded-xl border border-[#385240] bg-[#141D17] flex items-start gap-3">
          <ShieldAlert
            className="w-5 h-5 text-[#86CFA0] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="text-sm text-[#BCC8BC] leading-relaxed">
            <strong className="text-[#F5F2EB]">
              Windows SmartScreen first-run tip:
            </strong>{' '}
            Because GhostBrain v{R2_INSTALLER_VERSION} is a new independent Windows release, SmartScreen may show &ldquo;Windows protected your PC&rdquo;. Verify the SHA-256 hash above in PowerShell (<code className="font-mono text-xs text-[#F5F2EB]">Get-FileHash &quot;{R2_INSTALLER_FILENAME}&quot; -Algorithm SHA256</code>), then click{' '}
            <strong className="text-[#F5F2EB]">More info &rarr; Run anyway</strong>.
          </div>
        </div>

        <div className="p-6 md:p-8 rounded-xl border border-[#2D3D32] bg-[#161E19] mt-10">
          <span className="section-kicker">3-Step Offline Setup</span>
          <h2 className="text-2xl font-bold text-[#F5F2EB] mt-2">
            Up and running in under a minute
          </h2>
          <ol className="start-list mt-6">
            <li>
              <b>1. Install GhostBrain on Windows</b>
              <p>
                Run <code className="font-mono text-xs text-[#F5F2EB]">{R2_INSTALLER_FILENAME}</code>. No administrator rights and no account sign-up required.
              </p>
            </li>
            <li>
              <b>2. Add your first local folder</b>
              <p>
                Drop a folder of contracts, notes, or spreadsheets into Knowledge. Indexing runs 100% locally on your PC.
              </p>
            </li>
            <li>
              <b>3. Unlock Pro anytime with an offline key</b>
              <p>
                Upgrading later? Paste your instant license key into{' '}
                <strong className="text-[#F5F2EB]">Settings &rarr; License &amp; Plan</strong>.{' '}
                <a
                  href="/claim"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/claim');
                  }}
                  className="gb-link-sage"
                >
                  Already purchased? Claim your key &rarr;
                </a>
              </p>
            </li>
          </ol>
        </div>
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
    <div className="pb-24 bg-[#0F1411] text-[#F5F2EB]">
      <BreadcrumbNav onNavigate={onNavigate} />
      <div className="w-[min(820px,calc(100%-32px))] mx-auto">
        <span className="section-kicker">GhostBrain Legal Policies</span>
        <h1 className="font-serif text-[clamp(36px,5vw,60px)] font-normal text-[#F5F2EB] tracking-[-0.04em] leading-[1.02] mt-3">
          {kind === 'privacy'
            ? 'Privacy Policy'
            : kind === 'terms'
            ? 'Terms of Service'
            : '14-Day Refund Policy'}
        </h1>

        <div className="flex flex-wrap gap-2 mt-6">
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

        <div className="p-6 md:p-8 rounded-xl border border-[#2D3D32] bg-[#161E19] mt-6 space-y-5 text-sm text-[#BCC8BC] leading-relaxed">
          {kind === 'privacy' && (
            <>
              <p>
                <strong className="text-[#F5F2EB]">Zero Document Telemetry:</strong>{' '}
                GhostBrain never uploads, transmits, or copies your documents to remote cloud servers in Offline Mode. All file reading, indexing, search, and answer generation run 100% locally on your PC.
              </p>
              <p>
                <strong className="text-[#F5F2EB]">Billing Privacy:</strong>{' '}
                Commercial license purchases are processed by Dodo Payments acting as our Merchant of Record. GhostBrain never receives or stores your payment card details.
              </p>
              <p>
                <strong className="text-[#F5F2EB]">Mobile Relay Privacy:</strong>{' '}
                When you choose to use the optional /remote companion, messages and citations travel inside end-to-end encrypted AES-256-GCM envelopes. The relay server cannot read message content or document excerpts.
              </p>
              <p>
                <strong className="text-[#F5F2EB]">License Delivery:</strong>{' '}
                The Claim Key lookup uses only your checkout payment reference to return your offline license key and does not inspect or store desktop files.
              </p>
            </>
          )}

          {kind === 'terms' && (
            <>
              <p>
                <strong className="text-[#F5F2EB]">License Grant:</strong>{' '}
                Free Starter is licensed at $0 forever for 1 watched folder with unlimited local search. Paid licenses unlock additional features for the duration specified at purchase.
              </p>
              <p>
                <strong className="text-[#F5F2EB]">Merchant of Record:</strong>{' '}
                Paid orders, invoicing, tax compliance, and subscription billing are handled by Dodo Payments acting as our Merchant of Record.
              </p>
              <p>
                <strong className="text-[#F5F2EB]">Your Data Ownership:</strong>{' '}
                GhostBrain executes locally on your hardware. You retain 100% ownership and control over your source files, local indexes, and generated outputs.
              </p>
              <p>
                <strong className="text-[#F5F2EB]">Offline Verification:</strong>{' '}
                Paid desktop licenses verify locally without requiring an ongoing internet connection or always-online account login.
              </p>
            </>
          )}

          {kind === 'refunds' && (
            <>
              <p>
                <strong className="text-[#F5F2EB]">14-Day Money-Back Guarantee:</strong>{' '}
                We offer a full refund on all paid GhostBrain license purchases within 14 days of purchase.
              </p>
              <p>
                <strong className="text-[#F5F2EB]">How to Request a Refund:</strong>{' '}
                Refunds and subscription cancellations are processed through our Merchant of Record, Dodo Payments. Use the receipt link from your order confirmation email to request a refund or manage cancellation.
              </p>
              <p>
                <strong className="text-[#F5F2EB]">Free Starter Included:</strong>{' '}
                You can evaluate GhostBrain on your own PC before purchasing via Free Starter ($0 forever, 1 watched folder, unlimited local search).
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
