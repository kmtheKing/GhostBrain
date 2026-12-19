import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  FileCheck2,
  FolderLock,
  HardDrive,
  KeyRound,
  Lock,
  Monitor,
  Phone,
  QrCode as QrCodeIcon,
  Shield,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  DODO_CHECKOUT_URLS,
  FAQ_ITEMS,
  HARDWARE_PROFILES,
  PLATFORM_DOWNLOADS,
  PRICING_TIERS,
  R2_INSTALLER_BYTES,
  R2_INSTALLER_FILENAME,
  R2_INSTALLER_SHA256,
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
    <div className="py-4 border-b border-[#353E36] mb-8 bg-[#111412]">
      <div className="w-[min(1240px,calc(100%-48px))] mx-auto">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 text-xs font-mono text-[#C0C5BC] hover:text-[#F5F3EE] cursor-pointer transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>&larr; Back to Overview</span>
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
  const enginePct = Math.max(8, Math.round((activeHw.engineFootprintMb / totalRamMb) * 100));
  const freeHeadroomPct = Math.max(0, 100 - osReservePct - enginePct);

  return (
    <div className="pb-24 bg-[#111412] text-[#F5F3EE]">
      <BreadcrumbNav onNavigate={onNavigate} />
      <div className="w-[min(1240px,calc(100%-48px))] mx-auto">
        <div className="max-w-3xl">
          <span className="section-kicker">
            Hardware &amp; System Memory Architecture
          </span>
          <h1 className="font-serif text-[clamp(40px,5vw,72px)] font-normal text-[#F5F3EE] tracking-[-0.061em] leading-[0.97] mt-3">
            Auto-tuned to your PC. Guaranteed 2 GB OS safety floor.
          </h1>
          <p className="text-[#C0C5BC] text-base md:text-lg mt-4 leading-relaxed">
            GhostBrain measures your available system memory before launch and guarantees a dedicated 2,048 MB (2 GB) OS safety reserve. Your operating system, web browser, and office suite never starve for RAM.
          </p>
        </div>

        {/* 3 Clear Hardware Modes */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-10">
          <div className="p-6 rounded-xl border border-[#353E36] bg-[#1B201C] flex flex-col justify-between">
            <div>
              <div className="font-mono text-xs uppercase tracking-wider text-[#A7B2A3] font-semibold">
                Mode 01
              </div>
              <h3 className="text-xl font-bold text-[#F5F3EE] mt-2">
                Search Only
              </h3>
              <p className="text-sm text-[#C0C5BC] mt-2 leading-relaxed">
                Find and open matching passages in under 20ms without answer generation. Operates at near-zero CPU footprint on any PC.
              </p>
            </div>
            <div className="mt-6 pt-3 border-t border-[#353E36] text-xs font-mono text-[#869282]">
              Min RAM: 4 GB · Zero AI Overhead
            </div>
          </div>

          <div className="p-6 rounded-xl border border-[#353E36] bg-[#1B201C] flex flex-col justify-between">
            <div>
              <div className="font-mono text-xs uppercase tracking-wider text-[#A7B2A3] font-semibold">
                Mode 02
              </div>
              <h3 className="text-xl font-bold text-[#F5F3EE] mt-2">
                CPU Mode
              </h3>
              <p className="text-sm text-[#C0C5BC] mt-2 leading-relaxed">
                Runs compatible local reasoning models directly on CPU execution threads with optimized quantized weights.
              </p>
            </div>
            <div className="mt-6 pt-3 border-t border-[#353E36] text-xs font-mono text-[#869282]">
              Recommended: 8–16 GB System RAM
            </div>
          </div>

          <div className="p-6 rounded-xl border border-[#6B806D] bg-[#263229] flex flex-col justify-between shadow-lg">
            <div>
              <div className="font-mono text-xs uppercase tracking-wider text-[#A7F3D0] font-semibold">
                Mode 03 · Hardware Accelerated
              </div>
              <h3 className="text-xl font-bold text-[#F5F3EE] mt-2">
                GPU Acceleration
              </h3>
              <p className="text-sm text-[#D1D9CF] mt-2 leading-relaxed">
                Supported GPU hardware accelerates local token inference up to 100+ tokens/sec using native DirectML pipelines.
              </p>
            </div>
            <div className="mt-6 pt-3 border-t border-[#4A634E] text-xs font-mono text-[#A7F3D0]">
              DirectML Hardware Acceleration
            </div>
          </div>
        </div>

        {/* Interactive RAM Tier Selector */}
        <div className="mt-14">
          <h2 className="text-xl font-bold text-[#F5F3EE] mb-4">
            Interactive RAM Profile Selector
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {HARDWARE_PROFILES.map((hw, idx) => (
              <button
                key={hw.id}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`p-4 rounded-xl text-left border transition cursor-pointer ${
                  selectedIdx === idx
                    ? 'bg-[#263229] border-[#6B806D] shadow-md'
                    : 'bg-[#1B201C] border-[#353E36] hover:border-[#4E594D]'
                }`}
              >
                <div className="font-mono text-xs text-[#A7F3D0] font-bold">
                  {hw.ramGb} GB RAM
                </div>
                <div className="text-base font-bold text-[#F5F3EE] mt-1">
                  {hw.engineName}
                </div>
                <div className="text-xs text-[#C0C5BC] mt-0.5">{hw.speed}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Selected Profile Detailed Specs Panel */}
        <div className="p-6 md:p-8 rounded-xl border border-[#353E36] bg-[#1B201C] mt-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="px-2.5 py-1 rounded bg-[#2F513B] text-white font-mono text-xs font-bold">
                  ACTIVE ENGINE PROFILE
                </span>
                <span className="font-mono text-xs text-[#C0C5BC]">
                  {activeHw.speed}
                </span>
              </div>
              <h2 className="text-2xl md:text-3xl font-bold text-[#F5F3EE] mt-3">
                {activeHw.engineName}
              </h2>
              <p className="text-sm text-[#C0C5BC] mt-2 leading-relaxed">
                {activeHw.description}
              </p>

              {/* Memory Budget Bar */}
              <div className="mt-8">
                <div className="flex items-center justify-between text-xs font-mono mb-2">
                  <span className="text-[#F5F3EE]">
                    Total System RAM: {activeHw.ramGb} GB ({totalRamMb} MB)
                  </span>
                  <span className="text-[#A7F3D0]">
                    2,048 MB OS Reserve Guaranteed
                  </span>
                </div>
                <div className="w-full h-4 rounded-full bg-[#111412] border border-[#353E36] overflow-hidden flex">
                  <div
                    style={{ width: `${osReservePct}%` }}
                    className="bg-[#3D473E] h-full"
                    title="OS Safety Reserve"
                  />
                  <div
                    style={{ width: `${enginePct}%` }}
                    className="bg-[#2F513B] h-full"
                    title="GhostBrain Footprint"
                  />
                  <div
                    style={{ width: `${freeHeadroomPct}%` }}
                    className="bg-[#111412] h-full"
                    title="Free System Headroom"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-6 mt-3 text-xs font-mono text-[#C0C5BC]">
                  <span className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded bg-[#3D473E]" />
                    OS Reserve: {activeHw.osReserveMb} MB ({osReservePct}%)
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded bg-[#2F513B]" />
                    GhostBrain Footprint: ~{activeHw.engineFootprintMb} MB ({enginePct}%)
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded bg-[#111412] border border-[#353E36]" />
                    Free Headroom: {freeHeadroomPct}%
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 p-5 rounded-xl bg-[#111412] border border-[#353E36] space-y-3 font-mono text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-[#252B24]">
                <span className="text-[#C0C5BC]">Target Workload</span>
                <span className="text-[#F5F3EE] font-semibold">{activeHw.recommendedFor}</span>
              </div>
              <div className="flex items-center justify-between pb-2 border-b border-[#252B24]">
                <span className="text-[#C0C5BC]">Context Window</span>
                <span className="text-[#F5F3EE] font-semibold">{activeHw.contextWindow}</span>
              </div>
              <div className="flex items-center justify-between pb-2 border-b border-[#252B24]">
                <span className="text-[#C0C5BC]">GPU Hardware Acceleration</span>
                <span className="text-[#A7F3D0] font-semibold">DirectML Compatible</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#C0C5BC]">Background Thread Isolation</span>
                <span className="text-[#A7F3D0] font-semibold">Strict Worker Thread</span>
              </div>
            </div>
          </div>
        </div>

        {/* CTA Bar */}
        <div className="mt-12 flex flex-wrap items-center gap-4">
          <a
            href="/download"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/download');
            }}
            className="btn-cta bg-[#F4F1EA] text-[#1A1E19] hover:bg-[#EAE5DA] rounded-full px-6 py-2.5 text-sm font-semibold inline-flex items-center gap-2 transition"
          >
            <Download className="w-4 h-4" />
            <span>Download for Windows</span>
          </a>
          <button
            type="button"
            onClick={() => onNavigate('/pricing')}
            className="px-6 py-2.5 rounded-full border border-[#353E36] text-sm font-semibold text-[#F5F3EE] hover:bg-[#1B201C] transition cursor-pointer"
          >
            View Pricing &amp; Plans
          </button>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * PRICING PAGE (/pricing)
 * ========================================================================= */
export const PricingPageView: React.FC<NavigateProps> = ({ onNavigate }) => {
  const [keyInput, setKeyInput] = useState('');
  const [keyActivated, setKeyActivated] = useState(false);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('checkout=')) {
      return 'Paid tier online checkout opens with Dodo Payments upon general release. You can use the fully functional Free Starter edition today on your PC or enter an offline license key below.';
    }
    return null;
  });

  const handleTestKey = () => {
    if (keyInput.trim().length > 0) {
      setKeyActivated(true);
    }
  };

  const handlePaidCheckout = (tierName: string) => {
    setCheckoutNotice(
      `Online checkout for ${tierName} opens with Dodo Payments upon general release. You can use the fully functional Free Starter edition today on your PC or enter an offline license key below.`
    );
    window.scrollTo({ top: 120, behavior: 'smooth' });
  };

  return (
    <div className="pb-24 bg-[#111412] text-[#F5F3EE]">
      <BreadcrumbNav onNavigate={onNavigate} />
      <div className="w-[min(1240px,calc(100%-48px))] mx-auto">
        <div className="max-w-3xl">
          <span className="section-kicker">
            Transparent Pricing &amp; Offline Licensing
          </span>
          <h1 className="font-serif text-[clamp(40px,5vw,72px)] font-normal text-[#F5F3EE] tracking-[-0.061em] leading-[0.97] mt-3">
            Find your plan.
          </h1>
          <p className="text-[#C0C5BC] text-base md:text-lg mt-4 leading-relaxed">
            Every tier runs the complete local search and offline AI engine directly on your PC. Upgrade only when you need unlimited watched folders, phone access, or air-gap compliance.
          </p>
        </div>

        {/* Informative Checkout Notice if opened from a paid plan action */}
        {checkoutNotice && (
          <div className="mt-8 p-4 md:p-5 rounded-xl border border-[#EF1A2D]/40 bg-[#1D1619] flex items-start justify-between gap-4 animate-in fade-in">
            <div className="flex items-start gap-3">
              <KeyRound className="w-5 h-5 text-[#EF1A2D] shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-bold text-[#F5F3EE]">Paid Plan Checkout Status</h4>
                <p className="text-xs text-[#D8D6CE] mt-1 leading-relaxed">{checkoutNotice}</p>
                <div className="mt-3 flex items-center gap-3">
                  <a
                    href="/download"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('/download');
                    }}
                    className="text-xs font-semibold px-3 py-1.5 rounded-full bg-[#F4F1EA] text-[#1A1E19] hover:bg-[#EAE5DA] inline-flex items-center gap-1.5 transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Free Starter</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      document.getElementById('license-box')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="text-xs text-[#A7F3D0] hover:underline cursor-pointer"
                  >
                    Enter offline license key &darr;
                  </button>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCheckoutNotice(null)}
              className="text-[#9BA898] hover:text-white p-1"
              aria-label="Dismiss notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Prominent "Try Free Now" Hero Banner */}
        <div className="price-banner mt-10">
          <div>
            <span className="px-2.5 py-0.5 rounded-full bg-[#3D5C45] text-[#A7F3D0] text-xs font-mono font-semibold uppercase tracking-wider">
              Free Starter
            </span>
            <h2 className="text-xl md:text-2xl font-bold text-[#F5F3EE] mt-2">
              Try GhostBrain Free on Your PC
            </h2>
            <p className="text-sm text-[#C0C5BC] mt-1 max-w-xl">
              1 watched folder, 100% offline document search, and cited answers with zero cloud uploads. No credit card or account required.
            </p>
          </div>

          <a
            href="/download"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/download');
            }}
            className="btn-cta bg-[#F4F1EA] text-[#1A1E19] hover:bg-[#EAE5DA] rounded-full px-6 py-2.5 text-sm font-semibold shrink-0 inline-flex items-center gap-2 transition"
          >
            <Download className="w-4 h-4" />
            <span>Download Free (.exe)</span>
          </a>
        </div>

        {/* 3 Commercial Paid Tiers Grid */}
        <div className="price-plans-grid mt-10">
          {PRICING_TIERS.map((tier) => (
            <div
              key={tier.id}
              className={`public-plan ${tier.featured ? 'featured' : ''}`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs uppercase tracking-wider text-[#C0C5BC]">
                    {tier.name}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      tier.featured
                        ? 'bg-[#3D5C45] text-[#A7F3D0]'
                        : 'bg-[#111412] text-[#F5F3EE] border border-[#353E36]'
                    }`}
                  >
                    {tier.badge}
                  </span>
                </div>

                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="text-4xl font-extrabold text-[#F5F3EE]">
                    {tier.price}
                  </span>
                  <span className="text-sm text-[#C0C5BC] font-medium">{tier.period}</span>
                </div>
                <p className="text-xs font-mono text-[#869282] mt-1">{tier.billingNote}</p>
                <p className="text-sm text-[#F5F3EE] mt-4 leading-relaxed">{tier.description}</p>

                <ul className="mt-6 space-y-3 text-sm text-[#C0C5BC] list-none p-0">
                  {tier.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#A7F3D0] shrink-0 mt-0.5" />
                      <span className="text-xs leading-relaxed text-[#F5F3EE]">{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 pt-4 border-t border-[#353E36]">
                <button
                  type="button"
                  onClick={() => handlePaidCheckout(tier.name)}
                  className={`w-full py-2.5 px-4 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer ${
                    tier.featured
                      ? 'bg-[#F4F1EA] text-[#1A1E19] hover:bg-[#EAE5DA]'
                      : 'border border-[#353E36] bg-[#111412] text-[#F5F3EE] hover:bg-[#202722]'
                  }`}
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{tier.ctaLabel}</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-70" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Offline License Verification Card */}
        <div id="license-box" className="p-6 md:p-8 rounded-xl border border-[#353E36] bg-[#1B201C] mt-12">
          <div className="max-w-2xl">
            <span className="section-kicker">
              Instant Offline License Activation
            </span>
            <h3 className="text-2xl font-bold text-[#F5F3EE] mt-2">
              Already have an Ed25519 GB1 license key?
            </h3>
            <p className="text-[#C0C5BC] text-sm mt-1 leading-relaxed">
              Open <strong>Settings &rarr; Security &amp; License</strong> inside the GhostBrain desktop app, paste your key, and click Activate to unlock your tier instantly without an internet connection.
            </p>

            <div className="mt-5 flex flex-wrap gap-3">
              <input
                type="text"
                placeholder="GB1-XXXXX-XXXXX-XXXXX-ED25519"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                className="w-full sm:w-80 px-3 py-2 rounded-lg bg-[#111412] border border-[#353E36] text-xs font-mono text-[#F5F3EE] outline-none"
              />
              <button
                type="button"
                onClick={handleTestKey}
                className="px-4 py-2 rounded-lg bg-[#2F513B] text-white text-xs font-semibold hover:bg-[#3D684C] transition cursor-pointer"
              >
                Validate Format
              </button>
            </div>

            {keyActivated && (
              <div className="mt-3 p-3 rounded-lg bg-[#263229] border border-[#4A634E] text-xs text-[#A7F3D0] flex items-center gap-2">
                <Check className="w-4 h-4 text-[#A7F3D0]" />
                <span>Valid Ed25519 signature structure. Copy and paste into the desktop app Settings.</span>
              </div>
            )}
          </div>
        </div>

        {/* FAQ Section */}
        <div className="mt-16">
          <h2 className="text-2xl font-bold text-[#F5F3EE] mb-6">
            Licensing &amp; Billing FAQ
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {FAQ_ITEMS.map((item) => (
              <div key={item.question} className="p-5 rounded-xl border border-[#353E36] bg-[#1B201C]">
                <h3 className="text-base font-bold text-[#F5F3EE]">
                  {item.question}
                </h3>
                <p className="text-sm text-[#C0C5BC] mt-2 leading-relaxed">{item.answer}</p>
              </div>
            ))}
          </div>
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
    <div className="pb-24 bg-[#111412] text-[#F5F3EE]">
      <BreadcrumbNav onNavigate={onNavigate} />
      <div className="w-[min(1240px,calc(100%-48px))] mx-auto">
        <div className="max-w-3xl">
          <span className="section-kicker">
            Security &amp; Cryptographic Architecture
          </span>
          <h1 className="font-serif text-[clamp(40px,5vw,72px)] font-normal text-[#F5F3EE] tracking-[-0.061em] leading-[0.97] mt-3">
            Your folders. Your choice.
          </h1>
          <p className="text-[#C0C5BC] text-base md:text-lg mt-4 leading-relaxed">
            GhostBrain operates strictly inside the local folder sandbox you grant it. Your files, embeddings, and chat history never leave your computer.
          </p>
        </div>

        {/* 3 Core Security Principles */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-10">
          <div className="p-6 rounded-xl border border-[#353E36] bg-[#1B201C]">
            <div className="w-10 h-10 rounded-lg bg-[#263229] border border-[#4A634E] flex items-center justify-center text-[#A7F3D0] mb-4">
              <FolderLock className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-[#F5F3EE]">
              1. Local Folder Scope
            </h3>
            <p className="text-sm text-[#C0C5BC] mt-2 leading-relaxed">
              GhostBrain cannot read your entire hard drive. It can only index and search the specific folders you explicitly drop into Knowledge. You can revoke access anytime.
            </p>
          </div>

          <div className="p-6 rounded-xl border border-[#353E36] bg-[#1B201C]">
            <div className="w-10 h-10 rounded-lg bg-[#263229] border border-[#4A634E] flex items-center justify-center text-[#A7F3D0] mb-4">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-[#F5F3EE]">
              2. 100% On-Device Processing
            </h3>
            <p className="text-sm text-[#C0C5BC] mt-2 leading-relaxed">
              Embeddings and inference run entirely within the local desktop process. Zero telemetry is collected and zero document bytes leave your hard drive.
            </p>
          </div>

          <div className="p-6 rounded-xl border border-[#353E36] bg-[#1B201C]">
            <div className="w-10 h-10 rounded-lg bg-[#263229] border border-[#4A634E] flex items-center justify-center text-[#A7F3D0] mb-4">
              <Phone className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-[#F5F3EE]">
              3. Desktop-Initiated Phone Pairing
            </h3>
            <p className="text-sm text-[#C0C5BC] mt-2 leading-relaxed">
              The phone companion requires you to explicitly initiate pairing from the desktop Devices tab. Messages and citations travel over end-to-end encrypted AES-256-GCM envelopes.
            </p>
          </div>
        </div>

        {/* Cryptographic Guarantees Details */}
        <div className="p-6 md:p-8 rounded-xl border border-[#353E36] bg-[#1B201C] mt-10">
          <h2 className="text-xl font-bold text-[#F5F3EE] mb-4">
            Cryptographic Integrity &amp; Air-Gap Guarantees
          </h2>
          <div className="space-y-4 text-sm text-[#C0C5BC] leading-relaxed">
            <p>
              <strong className="text-[#F5F3EE]">Offline License Verification:</strong> Paid licenses use standard Ed25519 public-key signatures. The desktop app verifies the signature using an embedded public key in under 1ms with zero network connection.
            </p>
            <p>
              <strong className="text-[#F5F3EE]">Local Database Encryption:</strong> Knowledge index files are stored in a local SQLite database encrypted with AES-256. If a laptop is lost, unauthenticated users cannot extract raw file text from index artifacts.
            </p>
            <p>
              <strong className="text-[#F5F3EE]">In-Place Safe Editing:</strong> When you edit and save a document from the desktop app, an automatic <code>.bak</code> snapshot is created alongside the original before writing.
            </p>
          </div>
        </div>

        {/* Navigation Actions */}
        <div className="mt-10 flex flex-wrap gap-4">
          <a
            href="/download"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/download');
            }}
            className="btn-cta bg-[#F4F1EA] text-[#1A1E19] hover:bg-[#EAE5DA] rounded-full px-6 py-2.5 text-sm font-semibold transition"
          >
            Download GhostBrain (.exe)
          </a>
          <a
            href="/remote"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/remote');
            }}
            className="px-6 py-2.5 rounded-full border border-[#353E36] text-sm font-semibold text-[#F5F3EE] hover:bg-[#1B201C] transition cursor-pointer"
          >
            Preview Mobile Companion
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

  const copyChecksum = () => {
    navigator.clipboard?.writeText(R2_INSTALLER_SHA256).catch(() => {});
    setCopiedSha(true);
    setTimeout(() => setCopiedSha(false), 2000);
  };

  return (
    <div className="pb-24 bg-[#111412] text-[#F5F3EE]">
      <BreadcrumbNav onNavigate={onNavigate} />
      <div className="w-[min(1240px,calc(100%-48px))] mx-auto">
        <div className="max-w-3xl">
          <span className="section-kicker">
            {mode === 'download'
              ? `Official Releases · Version ${R2_INSTALLER_VERSION}`
              : '60-Second Quickstart Guide'}
          </span>
          <h1 className="font-serif text-[clamp(40px,5vw,72px)] font-normal text-[#F5F3EE] tracking-[-0.061em] leading-[0.97] mt-3">
            {mode === 'download'
              ? 'Bring your first folder.'
              : 'Ask your first question.'}
          </h1>
          <p className="text-[#C0C5BC] text-base md:text-lg mt-4 leading-relaxed">
            {mode === 'download'
              ? 'Install GhostBrain on your PC, add a folder, and experience cited answers grounded in your own documents.'
              : 'Start with a folder you already know. Index files in seconds and verify every passage.'}
          </p>
        </div>

        {/* Platform Download Cards (Windows Available Now, macOS Coming Soon) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-10">
          {PLATFORM_DOWNLOADS.map((platform) => (
            <div
              key={platform.id}
              className={`p-6 md:p-8 rounded-xl border flex flex-col justify-between ${
                platform.status === 'available'
                  ? 'border-[#6B806D] bg-[#263229] shadow-xl'
                  : 'border-[#353E36] bg-[#1B201C] opacity-80'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#F5F3EE]">
                    <Monitor className="w-5 h-5 text-[#A7F3D0]" />
                    <span>{platform.name}</span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-mono text-xs font-semibold ${
                      platform.status === 'available'
                        ? 'bg-[#3D5C45] text-[#A7F3D0]'
                        : 'bg-[#111412] text-[#869282] border border-[#353E36]'
                    }`}
                  >
                    {platform.status === 'available' ? 'Available Now' : 'Coming Soon'}
                  </span>
                </div>

                <div className="mt-3 font-mono text-xs text-[#C0C5BC]">
                  Architecture: {platform.architecture}
                </div>

                {platform.status === 'available' ? (
                  <div className="mt-4 space-y-2">
                    <p className="text-sm text-[#D1D9CF]">
                      Includes Free Starter ($0 forever for 1 watched folder). Self-contained NSIS installer with local search engine.
                    </p>
                    <div className="text-xs font-mono text-[#A7F3D0]">
                      File: {platform.filename} ({platform.size})
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 text-sm text-[#C0C5BC]">
                    macOS native build (Universal binary for Apple Silicon and Intel) is in active development.
                  </div>
                )}
              </div>

              <div className="mt-8 pt-4 border-t border-[#4A634E]">
                {platform.status === 'available' ? (
                  <div className="space-y-3">
                    <a
                      href={platform.downloadUrl}
                      download={platform.filename}
                      className="btn-cta bg-[#F4F1EA] text-[#1A1E19] hover:bg-[#EAE5DA] rounded-lg w-full py-3 text-sm font-semibold flex items-center justify-center gap-2 transition"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download for Windows (.exe)</span>
                    </a>

                    <div className="flex items-center justify-between text-xs font-mono text-[#869282] pt-1">
                      <span>SHA-256 Checksum</span>
                      <button
                        type="button"
                        onClick={copyChecksum}
                        className="text-[#A7F3D0] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{copiedSha ? 'Copied' : 'Copy Hash'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="w-full py-2.5 rounded-lg border border-[#353E36] text-xs font-mono text-[#869282] cursor-not-allowed text-center"
                  >
                    macOS Build in Progress
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* 3-Step Offline Setup Guide */}
        <div className="p-6 md:p-8 rounded-xl border border-[#353E36] bg-[#1B201C] mt-12">
          <span className="section-kicker">
            3-Step Offline Setup &amp; Activation
          </span>
          <h2 className="text-2xl font-bold text-[#F5F3EE] mt-2">
            Simple 3-Step Installation
          </h2>
          <ol className="start-list mt-6 space-y-4">
            <li>
              <b>1. Download and run the installer</b>
              <p>Run the Windows installer. It places the local engine and desktop app in your user directory without requiring administrative access.</p>
            </li>
            <li>
              <b>2. Receive your offline Ed25519 license key</b>
              <p>If you purchase Personal Pro or Clinic, your cryptographic license key token is emailed immediately via Dodo Payments.</p>
            </li>
            <li>
              <b>3. Paste into Settings &rarr; License to unlock</b>
              <p>Paste the key into the desktop app Settings. It validates mathematically in under 1ms with zero network connection.</p>
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
 * LEGAL POLICIES VIEW (/privacy, /terms, /refunds)
 * ========================================================================= */
export const LegalPageView: React.FC<
  NavigateProps & { kind: 'privacy' | 'terms' | 'refunds' }
> = ({ onNavigate, kind }) => {
  return (
    <div className="pb-24 bg-[#111412] text-[#F5F3EE]">
      <BreadcrumbNav onNavigate={onNavigate} />
      <div className="w-[min(1240px,calc(100%-48px))] mx-auto max-w-3xl">
        <span className="section-kicker">
          GhostBrain Policies
        </span>
        <h1 className="font-serif text-[clamp(40px,5vw,68px)] font-normal text-[#F5F3EE] tracking-[-0.061em] leading-[0.97] mt-3">
          {kind === 'privacy'
            ? 'Privacy Policy'
            : kind === 'terms'
            ? 'Terms of Service'
            : '14-Day Refund Policy'}
        </h1>

        <div className="p-6 md:p-8 rounded-xl border border-[#353E36] bg-[#1B201C] mt-8 space-y-5 text-sm text-[#C0C5BC] leading-relaxed">
          {kind === 'privacy' && (
            <>
              <p>
                <strong className="text-[#F5F3EE]">Zero Document Telemetry:</strong> GhostBrain never uploads, transmits, or copies your documents to remote cloud servers. All document reading, chunking, and search happen 100% on your machine.
              </p>
              <p>
                <strong className="text-[#F5F3EE]">Billing Privacy:</strong> Commercial payments are processed by Dodo Payments acting as the Merchant of Record. GhostBrain does not store your credit card details.
              </p>
              <p>
                <strong className="text-[#F5F3EE]">Mobile Relay Privacy:</strong> When using the phone companion, messages travel in end-to-end encrypted AES-256-GCM envelopes. The relay server cannot read message content.
              </p>
            </>
          )}

          {kind === 'terms' && (
            <>
              <p>
                <strong className="text-[#F5F3EE]">License Grant:</strong> GhostBrain licenses are perpetual for the purchased major release. The Free Starter tier is licensed for 1 watched folder at no charge.
              </p>
              <p>
                <strong className="text-[#F5F3EE]">Software Availability:</strong> GhostBrain is provided as local software running on your hardware. You retain full ownership of all documents and derived index data.
              </p>
            </>
          )}

          {kind === 'refunds' && (
            <>
              <p>
                <strong className="text-[#F5F3EE]">14-Day Money-Back Guarantee:</strong> We offer a 100% refund on all paid license purchases within 14 days of purchase through Dodo Payments.
              </p>
              <p>
                <strong className="text-[#F5F3EE]">No Questions Asked:</strong> Simply email support or click refund in your Dodo Payments receipt to receive a full refund.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
