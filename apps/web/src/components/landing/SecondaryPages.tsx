import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Cpu,
  Database,
  Download,
  ExternalLink,
  FileCheck2,
  FolderLock,
  HardDrive,
  KeyRound,
  Lock,
  QrCode as QrCodeIcon,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  DODO_CHECKOUT_URLS,
  FAQ_ITEMS,
  HARDWARE_PROFILES,
  PRICING_TIERS,
  R2_INSTALLER_BYTES,
  R2_INSTALLER_FILENAME,
  R2_INSTALLER_SHA512,
  R2_INSTALLER_SIZE_MB,
  R2_INSTALLER_URL,
  R2_INSTALLER_VERSION,
  SiteRoute,
} from './siteData';

interface NavigateProps {
  onNavigate: (route: SiteRoute) => void;
}

export const BreadcrumbNav: React.FC<NavigateProps> = ({ onNavigate }) => {
  return (
    <div className="py-4 border-b border-[rgba(244,245,247,0.08)] mb-8">
      <div className="gb-shell">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 text-xs font-mono text-[#9CA3B2] hover:text-[#EF1A2D] cursor-pointer transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>&larr; Back to Overview</span>
        </button>
      </div>
    </div>
  );
};

/* =========================================================================
 * DEDICATED HARDWARE CALCULATOR PAGE VIEW (/hardware)
 * ========================================================================= */
export const HardwarePageView: React.FC<NavigateProps> = ({ onNavigate }) => {
  const [selectedIdx, setSelectedIdx] = useState(2); // 16 GB default
  const activeHw = HARDWARE_PROFILES[selectedIdx] ?? HARDWARE_PROFILES[2];

  const totalRamMb = activeHw.ramGb * 1024;
  const osReservePct = Math.round((activeHw.osReserveMb / totalRamMb) * 100);
  const enginePct = Math.max(8, Math.round((activeHw.engineFootprintMb / totalRamMb) * 100));
  const freeHeadroomPct = Math.max(0, 100 - osReservePct - enginePct);

  return (
    <div className="pb-24">
      <BreadcrumbNav onNavigate={onNavigate} />
      <div className="gb-shell">
        <div className="max-w-3xl">
          <span className="gb-crimson-pill">
            <span className="gb-diamond" />
            Hardware &amp; System Memory Architecture
          </span>
          <h1 className="gb-display-font text-3xl md:text-5xl font-bold text-[#F4F5F7] mt-4 tracking-tight">
            Auto-Tuned to Your Machine. Guaranteed 2 GB OS Safety Floor.
          </h1>
          <p className="text-[#9CA3B2] text-base md:text-lg mt-3 leading-relaxed">
            GhostBrain probes your available system memory before starting up and carves out a hard 2,048 MB (2 GB) OS safety reserve. Your operating system, browser, and office apps never starve for RAM.
          </p>
        </div>

        {/* Interactive RAM Tier Selector */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-10">
          {HARDWARE_PROFILES.map((hw, idx) => (
            <button
              key={hw.id}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className={`p-4 rounded-xl text-left border transition cursor-pointer ${
                selectedIdx === idx
                  ? 'bg-[rgba(239,26,45,0.15)] border-[#EF1A2D]'
                  : 'bg-[#11141C] border-[rgba(244,245,247,0.09)] hover:border-[rgba(244,245,247,0.22)]'
              }`}
            >
              <div className="font-mono text-xs text-[#EF1A2D] font-bold">
                {hw.ramGb} GB RAM
              </div>
              <div className="gb-display-font text-base font-bold text-[#F4F5F7] mt-1">
                {hw.engineName}
              </div>
              <div className="text-xs text-[#9CA3B2] mt-0.5">{hw.speed}</div>
            </button>
          ))}
        </div>

        {/* Selected Profile Detailed Specs Panel */}
        <div className="gb-panel p-6 md:p-8 mt-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="px-2.5 py-1 rounded bg-[#EF1A2D] text-white font-mono text-xs font-bold">
                  ACTIVE ENGINE PROFILE
                </span>
                <span className="font-mono text-xs text-[#9CA3B2]">
                  {activeHw.speed}
                </span>
              </div>
              <h2 className="gb-display-font text-2xl md:text-3xl font-bold text-[#F4F5F7] mt-3">
                {activeHw.engineName}
              </h2>
              <p className="text-sm text-[#9CA3B2] mt-2 leading-relaxed">
                {activeHw.description}
              </p>

              {/* Memory Budget Bar */}
              <div className="mt-8">
                <div className="flex items-center justify-between text-xs font-mono mb-2">
                  <span className="text-[#F4F5F7]">
                    Total System RAM: {activeHw.ramGb} GB ({totalRamMb} MB)
                  </span>
                  <span className="text-[#EF1A2D]">
                    2,048 MB OS Reserve Guaranteed
                  </span>
                </div>
                <div className="w-full h-4 rounded-full bg-[#06070A] border border-[rgba(244,245,247,0.12)] overflow-hidden flex">
                  <div
                    style={{ width: `${osReservePct}%` }}
                    className="bg-[#262C3A] h-full"
                    title="OS Safety Reserve"
                  />
                  <div
                    style={{ width: `${enginePct}%` }}
                    className="bg-[#EF1A2D] h-full"
                    title="GhostBrain Footprint"
                  />
                  <div
                    style={{ width: `${freeHeadroomPct}%` }}
                    className="bg-[#06070A] h-full"
                    title="Available App Headroom"
                  />
                </div>
                <div className="flex flex-wrap gap-5 mt-3 text-[11px] font-mono text-[#9CA3B2]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#262C3A] inline-block" />
                    OS Reserve: {activeHw.osReserveMb} MB
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#EF1A2D] inline-block" />
                    GhostBrain Memory: ~{activeHw.engineFootprintMb} MB
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm border border-[rgba(244,245,247,0.25)] inline-block" />
                    Available Headroom: {totalRamMb - activeHw.osReserveMb - activeHw.engineFootprintMb} MB
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 grid grid-cols-1 gap-3">
              <div className="p-4 rounded-xl bg-[#06070A] border border-[rgba(244,245,247,0.08)]">
                <span className="text-[11px] font-mono text-[#9CA3B2]">RECOMMENDED HARDWARE</span>
                <div className="text-sm font-semibold text-[#F4F5F7] mt-1">
                  {activeHw.recommendedFor}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#06070A] border border-[rgba(244,245,247,0.08)]">
                <span className="text-[11px] font-mono text-[#9CA3B2]">THROUGHPUT &amp; SPEED</span>
                <div className="text-sm font-semibold text-[#EF1A2D] mt-1">
                  {activeHw.speed}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#06070A] border border-[rgba(244,245,247,0.08)]">
                <span className="text-[11px] font-mono text-[#9CA3B2]">DOCUMENT REASONING CONTEXT</span>
                <div className="text-sm font-semibold text-[#F4F5F7] mt-1">
                  {activeHw.contextWindow}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 4-Profile Comparison Table */}
        <div className="mt-12">
          <h3 className="gb-display-font text-xl font-bold text-[#F4F5F7]">
            Side-by-Side Profile Comparison
          </h3>
          <div className="mt-4 overflow-x-auto gb-panel p-4 md:p-6">
            <table className="w-full text-left border-collapse text-xs md:text-sm">
              <thead>
                <tr className="border-b border-[rgba(244,245,247,0.12)] text-[#9CA3B2] font-mono text-xs">
                  <th className="py-3 pr-4">Profile</th>
                  <th className="py-3 pr-4">Min RAM</th>
                  <th className="py-3 pr-4">Engine Mode</th>
                  <th className="py-3 pr-4">OS Safety Reserve</th>
                  <th className="py-3">Best For</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(244,245,247,0.07)] text-[#F4F5F7]">
                {HARDWARE_PROFILES.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3.5 pr-4 font-mono font-bold text-[#EF1A2D]">
                      {p.ramGb} GB Tier
                    </td>
                    <td className="py-3.5 pr-4 font-mono">{p.ramGb} GB</td>
                    <td className="py-3.5 pr-4 font-medium">{p.engineName}</td>
                    <td className="py-3.5 pr-4 font-mono text-[#9CA3B2]">2,048 MB Floor</td>
                    <td className="py-3.5 text-[#9CA3B2]">{p.recommendedFor}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap gap-4">
          <a
            href={R2_INSTALLER_URL}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/download');
            }}
            className="gb-cta-primary"
          >
            <Download className="w-4 h-4" />
            Download GhostBrain Installer (.exe)
          </a>
          <button
            type="button"
            onClick={() => onNavigate('/pricing')}
            className="gb-cta-secondary"
          >
            <KeyRound className="w-4 h-4 text-[#EF1A2D]" />
            View Licensing &amp; Plans
          </button>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * PRICING PAGE & SECTION (/pricing)
 * ========================================================================= */
export const PricingAndActivationSection: React.FC<NavigateProps> = ({ onNavigate }) => {
  return (
    <section id="pricing" className="py-16 md:py-24 border-t border-[rgba(244,245,247,0.08)]">
      <div className="gb-shell">
        <div className="max-w-3xl">
          <span className="gb-crimson-pill">
            <span className="gb-diamond" />
            Transparent Pricing &amp; Offline Licensing
          </span>
          <h2 className="gb-display-font text-3xl md:text-5xl font-bold text-[#F4F5F7] mt-4 tracking-tight">
            Start Free Offline. Upgrade Only When You Need More Folders.
          </h2>
          <p className="text-[#9CA3B2] text-base md:text-lg mt-3">
            Every tier runs the complete local search and offline AI engine on your computer. Upgrade to Personal Pro or Clinic for unlimited watched folders and air-gap compliance.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 mt-10 items-stretch">
          {PRICING_TIERS.map((tier) => (
            <div
              key={tier.id}
              className={`${
                tier.featured ? 'gb-panel-crimson' : 'gb-panel'
              } p-6 flex flex-col justify-between`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs uppercase tracking-wider text-[#9CA3B2]">
                    {tier.name}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      tier.featured
                        ? 'bg-[#EF1A2D] text-white'
                        : 'bg-[#181C27] text-[#F4F5F7] border border-[rgba(244,245,247,0.12)]'
                    }`}
                  >
                    {tier.badge}
                  </span>
                </div>

                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="gb-display-font text-4xl font-extrabold text-[#F4F5F7]">
                    {tier.price}
                  </span>
                  <span className="text-sm text-[#9CA3B2] font-medium">{tier.period}</span>
                </div>
                <p className="text-xs font-mono text-[#9CA3B2] mt-1">{tier.billingNote}</p>

                <p className="text-sm text-[#F4F5F7] mt-4 leading-relaxed">{tier.description}</p>

                <ul className="mt-5 space-y-2.5 text-sm text-[#9CA3B2] list-none p-0">
                  {tier.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#EF1A2D] shrink-0 mt-0.5" />
                      <span className="text-[#F4F5F7] text-xs leading-relaxed">{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-7 pt-4 border-t border-[rgba(244,245,247,0.08)]">
                {tier.isDownload ? (
                  <a
                    href={tier.ctaHref}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('/download');
                    }}
                    className="gb-cta-secondary w-full text-sm"
                  >
                    <Download className="w-4 h-4 text-[#EF1A2D]" />
                    {tier.ctaLabel}
                  </a>
                ) : (
                  <a
                    href={tier.ctaHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={
                      tier.featured
                        ? 'gb-cta-primary w-full text-sm'
                        : 'gb-cta-secondary w-full text-sm'
                    }
                  >
                    <KeyRound className="w-4 h-4" />
                    {tier.ctaLabel}
                    <ExternalLink className="w-3.5 h-3.5 opacity-75" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* 4-Step Offline Activation Walkthrough */}
        <div className="gb-panel p-6 md:p-8 mt-12">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[rgba(244,245,247,0.08)] pb-5">
            <div>
              <span className="gb-crimson-pill">
                <span className="gb-diamond" />
                Offline Cryptographic Verification
              </span>
              <h3 className="gb-display-font text-2xl font-bold text-[#F4F5F7] mt-2">
                How 100% Offline Activation Works
              </h3>
              <p className="text-[#9CA3B2] text-sm mt-1 max-w-2xl">
                Zero license server heartbeats. Zero internet requirement. Your software license is mathematically verified directly on your computer.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-6">
            {[
              {
                step: '01',
                title: 'Checkout via Dodo',
                desc: 'Complete payment through our authorized Merchant of Record (cards, Apple Pay, UPI, local tax receipt).',
              },
              {
                step: '02',
                title: 'Instant Signed Key',
                desc: 'You receive a compact cryptographic token containing your entitlement.',
              },
              {
                step: '03',
                title: 'Paste in Desktop App',
                desc: 'Open GhostBrain Settings &rarr; License, paste your key, and click Activate.',
              },
              {
                step: '04',
                title: 'Verified in 1ms Offline',
                desc: 'The desktop app validates the signature mathematically. Works even on air-gapped computers.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-xl bg-[#06070A] border border-[rgba(244,245,247,0.09)] p-4 flex flex-col justify-between"
              >
                <div>
                  <div className="text-xs font-mono text-[#EF1A2D] font-bold">
                    STEP {item.step}
                  </div>
                  <h4 className="gb-display-font text-base font-bold text-[#F4F5F7] mt-2">
                    {item.title}
                  </h4>
                  <p className="text-xs text-[#9CA3B2] mt-1.5 leading-relaxed">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export const PricingPageView: React.FC<NavigateProps> = ({ onNavigate }) => {
  return (
    <div className="pb-16">
      <BreadcrumbNav onNavigate={onNavigate} />
      <PricingAndActivationSection onNavigate={onNavigate} />
      <section className="py-12 border-t border-[rgba(244,245,247,0.08)]">
        <div className="gb-shell">
          <h2 className="gb-display-font text-2xl font-bold text-[#F4F5F7]">
            Licensing &amp; Billing FAQ
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
            {FAQ_ITEMS.map((item) => (
              <div key={item.question} className="gb-panel p-5">
                <h3 className="gb-display-font text-base font-bold text-[#F4F5F7]">
                  {item.question}
                </h3>
                <p className="text-sm text-[#9CA3B2] mt-2 leading-relaxed">{item.answer}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

/* =========================================================================
 * SECURITY PAGE VIEW (/security)
 * ========================================================================= */
export const SecurityPageView: React.FC<NavigateProps> = ({ onNavigate }) => {
  return (
    <div className="pb-24">
      <BreadcrumbNav onNavigate={onNavigate} />
      <div className="gb-shell">
        <div className="max-w-3xl">
          <span className="gb-crimson-pill">
            <span className="gb-diamond" />
            Security &amp; Cryptographic Architecture
          </span>
          <h1 className="gb-display-font text-3xl md:text-5xl font-bold text-[#F4F5F7] mt-4 tracking-tight">
            Built from Day One for Absolute Local Privacy.
          </h1>
          <p className="text-[#9CA3B2] text-base md:text-lg mt-4 leading-relaxed">
            GhostBrain operates on a zero-trust model: your documents, financial data, and source code must never touch third-party cloud servers or unencrypted connections.
          </p>
        </div>

        {/* 3-Layer Defense in Depth */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-10">
          <div className="gb-panel p-6">
            <div className="flex items-center gap-2.5 text-[#EF1A2D] font-mono text-xs font-semibold">
              <FolderLock className="w-4 h-4" />
              <span>LAYER 01 · DIRECTORY CONTAINMENT</span>
            </div>
            <h3 className="gb-display-font text-lg font-bold text-[#F4F5F7] mt-3">
              Strict Path Authorization
            </h3>
            <p className="text-xs text-[#9CA3B2] mt-2 leading-relaxed">
              Before reading or saving any document, GhostBrain resolves the canonical system path and verifies it strictly resides inside a folder you authorized, preventing directory traversal and shortcut attacks.
            </p>
          </div>

          <div className="gb-panel p-6">
            <div className="flex items-center gap-2.5 text-[#EF1A2D] font-mono text-xs font-semibold">
              <Database className="w-4 h-4" />
              <span>LAYER 02 · LOCAL ENCRYPTION</span>
            </div>
            <h3 className="gb-display-font text-lg font-bold text-[#F4F5F7] mt-3">
              AES-256 Storage &amp; Hashing
            </h3>
            <p className="text-xs text-[#9CA3B2] mt-2 leading-relaxed">
              Documents are hashed locally to detect instant changes. Document indexes and metadata are stored exclusively on your hard drive, protected by AES-256 encryption on Clinic/Enterprise seats.
            </p>
          </div>

          <div className="gb-panel p-6">
            <div className="flex items-center gap-2.5 text-[#EF1A2D] font-mono text-xs font-semibold">
              <Lock className="w-4 h-4" />
              <span>LAYER 03 · AIR-GAP ENFORCEMENT</span>
            </div>
            <h3 className="gb-display-font text-lg font-bold text-[#F4F5F7] mt-3">
              Zero Outbound Sockets
            </h3>
            <p className="text-xs text-[#9CA3B2] mt-2 leading-relaxed">
              When running in Air-Gap mode, the application physically disables external network sockets at the operating system process boundary. No data can leave your machine.
            </p>
          </div>
        </div>

        {/* Mobile /remote Zero Knowledge Pairing */}
        <div className="gb-panel-crimson p-6 md:p-8 mt-10">
          <div className="flex items-center gap-2 text-xs font-mono text-[#EF1A2D] font-semibold">
            <QrCodeIcon className="w-4 h-4" />
            <span>OPTIONAL /REMOTE MOBILE COMPANION</span>
          </div>
          <h2 className="gb-display-font text-2xl font-bold text-[#F4F5F7] mt-2">
            End-to-End Encrypted Mobile Pairing
          </h2>
          <p className="text-sm text-[#9CA3B2] mt-2 leading-relaxed max-w-2xl">
            When you scan the desktop QR code from your phone, pairing keys are exchanged through the URL hash fragment—never sent over the web. Both devices derive a symmetric encryption key so the Cloudflare relay sees only encrypted ciphertext.
          </p>

          <div className="mt-6 flex flex-wrap gap-4">
            <button
              type="button"
              onClick={() => onNavigate('/remote')}
              className="gb-cta-primary text-xs"
            >
              <QrCodeIcon className="w-4 h-4" />
              Open /remote Mobile Companion
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/download')}
              className="gb-cta-secondary text-xs"
            >
              <Download className="w-4 h-4" />
              Download Desktop Installer
            </button>
          </div>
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

  const copyChecksum = () => {
    navigator.clipboard?.writeText(R2_INSTALLER_SHA512).catch(() => {});
    setCopiedSha(true);
    setTimeout(() => setCopiedSha(false), 2000);
  };

  return (
    <div className="pb-24">
      <BreadcrumbNav onNavigate={onNavigate} />
      <div className="gb-shell">
        <div className="max-w-3xl">
          <span className="gb-crimson-pill">
            <span className="gb-diamond" />
            {mode === 'download'
              ? `Official Windows Release · v${R2_INSTALLER_VERSION}`
              : '60-Second Quickstart Guide'}
          </span>
          <h1 className="gb-display-font text-3xl md:text-5xl font-bold text-[#F4F5F7] mt-4 tracking-tight">
            {mode === 'download'
              ? 'Download GhostBrain Desktop for Windows'
              : 'Quickstart: From Download to First Cited Answer'}
          </h1>
          <p className="text-[#9CA3B2] text-base md:text-lg mt-3 leading-relaxed">
            Includes the self-contained desktop engine, local search indexer, and sample quickstart workspace. No credit card or account required.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-8">
          <div className="lg:col-span-7 gb-panel-crimson p-6 md:p-8 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs uppercase text-[#EF1A2D] font-semibold">
                  WINDOWS 10 / 11 (64-BIT NSIS INSTALLER)
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#06070A] border border-[rgba(244,245,247,0.14)] font-mono text-xs text-[#F4F5F7]">
                  {R2_INSTALLER_SIZE_MB}
                </span>
              </div>

              <h2 className="gb-display-font text-2xl md:text-3xl font-bold text-[#F4F5F7] mt-3">
                {R2_INSTALLER_FILENAME}
              </h2>
              <p className="text-sm text-[#9CA3B2] mt-2 leading-relaxed">
                Includes the Free Starter tier ($0 forever for 1 watched folder). You can paste an offline license key at any time to unlock unlimited folders.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href={R2_INSTALLER_URL}
                  className="gb-cta-primary"
                  download={R2_INSTALLER_FILENAME}
                >
                  <Download className="w-4 h-4" />
                  Download {R2_INSTALLER_FILENAME}
                </a>
                <button
                  type="button"
                  onClick={() => onNavigate('/pricing')}
                  className="gb-cta-secondary"
                >
                  <KeyRound className="w-4 h-4 text-[#EF1A2D]" />
                  View Pro Plans
                </button>
              </div>
            </div>

            <div className="mt-8 pt-5 border-t border-[rgba(244,245,247,0.12)]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-[#9CA3B2]">
                  SHA-512 Checksum Verification
                </span>
                <button
                  type="button"
                  onClick={copyChecksum}
                  className="inline-flex items-center gap-1.5 font-mono text-xs text-[#F4F5F7] hover:text-[#EF1A2D] cursor-pointer"
                >
                  {copiedSha ? <Check className="w-3.5 h-3.5 text-[#EF1A2D]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedSha ? 'Copied SHA-512' : 'Copy Checksum'}
                </button>
              </div>
              <div className="mt-2 p-3 rounded-lg bg-[#06070A] border border-[rgba(244,245,247,0.1)] font-mono text-xs text-[#F4F5F7] break-all">
                {R2_INSTALLER_SHA512}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 gb-panel p-6 md:p-8 flex flex-col justify-between">
            <div>
              <span className="font-mono text-xs uppercase text-[#EF1A2D] font-semibold">
                SYSTEM REQUIREMENTS
              </span>
              <h3 className="gb-display-font text-xl font-bold text-[#F4F5F7] mt-2">
                Hardware Recommendations
              </h3>
              <ul className="mt-4 space-y-3 text-xs text-[#9CA3B2] list-none p-0">
                <li className="p-3 rounded-lg bg-[#06070A] border border-[rgba(244,245,247,0.08)]">
                  <strong className="text-[#F4F5F7] block">Operating System</strong>
                  Windows 10 or 11 (64-bit). macOS and Linux builds available for Enterprise teams.
                </li>
                <li className="p-3 rounded-lg bg-[#06070A] border border-[rgba(244,245,247,0.08)]">
                  <strong className="text-[#F4F5F7] block">Memory (RAM)</strong>
                  Minimum 4 GB RAM. Recommended 8 GB to 16 GB+ for high-speed document synthesis.
                </li>
                <li className="p-3 rounded-lg bg-[#06070A] border border-[rgba(244,245,247,0.08)]">
                  <strong className="text-[#F4F5F7] block">Storage Space</strong>
                  ~600 MB application disk space.
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* 3-Step Quickstart Guide */}
        <div className="gb-panel p-6 md:p-8 mt-10">
          <span className="font-mono text-xs text-[#EF1A2D] uppercase font-semibold">
            FIRST-RUN SETUP
          </span>
          <h2 className="gb-display-font text-2xl font-bold text-[#F4F5F7] mt-1">
            3 Simple Steps to Your First Cited Answer
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-6">
            <div className="p-5 rounded-xl bg-[#06070A] border border-[rgba(244,245,247,0.08)]">
              <span className="font-mono text-xs text-[#EF1A2D] font-bold">01 · RUN INSTALLER</span>
              <h3 className="gb-display-font text-lg font-bold text-[#F4F5F7] mt-2">
                Launch GhostBrain
              </h3>
              <p className="text-xs text-[#9CA3B2] mt-2 leading-relaxed">
                Launch the installer. GhostBrain tests your available memory, reserves 2 GB for your OS, and opens the clean desktop interface.
              </p>
            </div>
            <div className="p-5 rounded-xl bg-[#06070A] border border-[rgba(244,245,247,0.08)]">
              <span className="font-mono text-xs text-[#EF1A2D] font-bold">02 · ADD FOLDER</span>
              <h3 className="gb-display-font text-lg font-bold text-[#F4F5F7] mt-2">
                Pick Your Working Folder
              </h3>
              <p className="text-xs text-[#9CA3B2] mt-2 leading-relaxed">
                Choose any folder containing your .docx, .xlsx, or .pdf files. Files are indexed locally in seconds with zero cloud uploads.
              </p>
            </div>
            <div className="p-5 rounded-xl bg-[#06070A] border border-[rgba(244,245,247,0.08)]">
              <span className="font-mono text-xs text-[#EF1A2D] font-bold">03 · ASK WITH CITATIONS</span>
              <h3 className="gb-display-font text-lg font-bold text-[#F4F5F7] mt-2">
                Get Instant Grounded Answers
              </h3>
              <p className="text-xs text-[#9CA3B2] mt-2 leading-relaxed">
                Type any question. GhostBrain provides answers grounded in your files with exact paragraph citations you can click and preview.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * LEGAL PAGES VIEW (/privacy, /terms, /refunds)
 * ========================================================================= */
export const LegalPageView: React.FC<{
  kind: 'privacy' | 'terms' | 'refunds';
  onNavigate: (route: SiteRoute) => void;
}> = ({ kind, onNavigate }) => {
  return (
    <div className="pb-24">
      <BreadcrumbNav onNavigate={onNavigate} />
      <div className="gb-shell max-w-4xl">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[rgba(244,245,247,0.1)]">
          <div>
            <span className="gb-crimson-pill">
              <span className="gb-diamond" />
              Legal &amp; Compliance Documentation
            </span>
            <h1 className="gb-display-font text-3xl md:text-4xl font-bold text-[#F4F5F7] mt-3">
              {kind === 'privacy' && 'Privacy Policy (Zero Telemetry)'}
              {kind === 'terms' && 'Terms of Service & License Agreement'}
              {kind === 'refunds' && 'Refund & Cancellation Policy'}
            </h1>
            <p className="font-mono text-xs text-[#9CA3B2] mt-2">
              Vendor: GhostBrain (VinHub Labs) · Merchant of Record: Dodo Payments
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(['/privacy', '/terms', '/refunds'] as const).map((route) => (
              <button
                key={route}
                type="button"
                onClick={() => onNavigate(route)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold cursor-pointer border ${
                  `/${kind}` === route
                    ? 'bg-[#EF1A2D] text-white border-transparent'
                    : 'bg-[#11141C] text-[#9CA3B2] border-[rgba(244,245,247,0.1)] hover:text-[#F4F5F7]'
                }`}
              >
                {route.replace('/', '').toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="gb-panel p-6 md:p-10 mt-8 gb-legal-prose">
          {kind === 'privacy' && (
            <>
              <h2>1. Zero Telemetry &amp; Document Privacy</h2>
              <p>
                GhostBrain operates 100% locally on your computer. We do not collect, transmit, or store your documents, folder names, search queries, or generated answers. All data processing occurs on your workstation.
              </p>
              <h2>2. Payment Information &amp; Merchant of Record</h2>
              <p>
                When you purchase a license, payments are processed by our authorized Merchant of Record, <strong>Dodo Payments</strong>. Dodo Payments collects your billing details to process the transaction, comply with tax laws, and issue invoices. GhostBrain never stores your credit card number.
              </p>
              <h2>3. Offline License Verification</h2>
              <p>
                License activation keys are validated locally using an embedded cryptographic public key. No telemetry or heartbeat signals are sent to any server during activation or use.
              </p>
            </>
          )}

          {kind === 'terms' && (
            <>
              <h2>1. Agreement &amp; Merchant of Record Notice</h2>
              <p>
                These Terms govern your use of the GhostBrain desktop application provided by VinHub Labs. Payments and orders are conducted by our reseller and Merchant of Record, <strong>Dodo Payments</strong>.
              </p>
              <h2>2. License Tiers</h2>
              <p>
                - <strong>Free Starter:</strong> Permitted for personal use with up to 1 watched local folder.<br />
                - <strong>Personal Pro:</strong> Licensed for individual use across your personal workstations with unlimited watched folders.<br />
                - <strong>Clinic / Enterprise:</strong> Commercial license for organizations requiring air-gap compliance and encrypted local storage.
              </p>
              <h2>3. In-Place Editing &amp; Backups</h2>
              <p>
                When you edit documents using GhostBrain, automatic .bak backup copies are created in the same folder. You remain responsible for maintaining regular backups of your important data.
              </p>
            </>
          )}

          {kind === 'refunds' && (
            <>
              <h2>1. 14-Day Money-Back Guarantee</h2>
              <p>
                We want you to be completely confident using GhostBrain. All paid licenses purchased through Dodo Payments include a <strong>14-day, no-questions-asked full refund guarantee</strong>.
              </p>
              <h2>2. How to Request a Refund</h2>
              <p>
                Simply click the <em>Manage Subscription</em> link in your Dodo Payments receipt email, or email <strong>billing@ghostbrain.app</strong> with your order receipt within 14 calendar days of purchase. Refunds are returned to your original payment method within 3–5 business days.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
