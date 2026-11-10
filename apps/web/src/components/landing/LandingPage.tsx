import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Cpu,
  Database,
  Download,
  FileCheck,
  Folder,
  HardDrive,
  KeyRound,
  Lock,
  MessageSquare,
  QrCode as QrCodeIcon,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  FAQ_ITEMS,
  PROTOTYPE_DOCUMENTS,
  PROTOTYPE_QUERIES,
  R2_INSTALLER_FILENAME,
  R2_INSTALLER_SIZE_MB,
  R2_INSTALLER_URL,
  R2_INSTALLER_VERSION,
  ROUTE_META,
  SiteRoute,
} from './siteData';

export interface LayoutProps {
  currentRoute: SiteRoute;
  onNavigate: (route: SiteRoute) => void;
  onEnterRemote: () => void;
  children: React.ReactNode;
}

export const SiteHeader: React.FC<{
  currentRoute: SiteRoute;
  onNavigate: (route: SiteRoute) => void;
  onEnterRemote: () => void;
}> = ({ currentRoute, onNavigate, onEnterRemote }) => {
  return (
    <header className="gb-header">
      <div className="gb-shell gb-header-row">
        <div className="flex items-center gap-3">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="flex items-center gap-3 group"
            aria-label="GhostBrain Home"
          >
            <img
              src="/brand-icon.png"
              alt="GhostBrain mark"
              width={36}
              height={36}
              className="w-9 h-9 rounded-lg border border-[rgba(244,245,247,0.14)] shadow-md group-hover:border-[#EF1A2D] transition"
            />
            <div className="flex flex-col">
              <span className="gb-display-font font-bold text-lg tracking-tight text-[#F4F5F7] flex items-center gap-2">
                GhostBrain
                <span className="px-1.5 py-0.5 text-[10px] font-mono bg-[rgba(239,26,45,0.16)] text-[#EF1A2D] border border-[rgba(239,26,45,0.35)] rounded">
                  v{R2_INSTALLER_VERSION}
                </span>
              </span>
              <span className="text-[11px] font-mono text-[#9CA3B2] hidden sm:inline">
                Local-First AI Workspace
              </span>
            </div>
          </a>
        </div>

        <nav className="gb-nav" aria-label="Primary Navigation">
          <a
            href="/"
            aria-current={currentRoute === '/' ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
          >
            Overview
          </a>
          <a
            href="/hardware"
            aria-current={currentRoute === '/hardware' ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/hardware');
            }}
          >
            Hardware Calculator
          </a>
          <a
            href="/security"
            aria-current={currentRoute === '/security' ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/security');
            }}
          >
            Security
          </a>
          <a
            href="/pricing"
            aria-current={currentRoute === '/pricing' ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/pricing');
            }}
          >
            Pricing
          </a>
          <a
            href="/download"
            aria-current={currentRoute === '/download' ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/download');
            }}
          >
            Download
          </a>
          <a
            href="/remote"
            onClick={(e) => {
              e.preventDefault();
              onEnterRemote();
            }}
            className="inline-flex items-center gap-1.5"
          >
            <QrCodeIcon className="w-3.5 h-3.5 text-[#EF1A2D]" />
            /remote
          </a>
        </nav>

        <div className="flex items-center gap-2.5">
          <a
            href={R2_INSTALLER_URL}
            onClick={(e) => {
              if (currentRoute !== '/download') {
                e.preventDefault();
                onNavigate('/download');
              }
            }}
            className="gb-cta-primary !min-h-[40px] !px-4 !text-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Free (.exe)</span>
          </a>
        </div>
      </div>
    </header>
  );
};

export const SiteFooter: React.FC<{
  onNavigate: (route: SiteRoute) => void;
  onEnterRemote: () => void;
}> = ({ onNavigate, onEnterRemote }) => {
  return (
    <footer className="gb-footer">
      <div className="gb-shell">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-[rgba(244,245,247,0.08)]">
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              <img
                src="/brand-icon.png"
                alt="GhostBrain mark"
                width={32}
                height={32}
                className="w-8 h-8 rounded-lg border border-[rgba(244,245,247,0.14)]"
              />
              <span className="gb-display-font font-bold text-lg text-[#F4F5F7]">
                GhostBrain
              </span>
            </div>
            <p className="text-xs text-[#9CA3B2] mt-3 max-w-sm leading-relaxed">
              The privacy-first local AI workspace. 100% offline document search, cited answers, and in-place office editing.
            </p>
            <div className="mt-4 font-mono text-[11px] text-[#9CA3B2]">
              Release: <strong className="text-[#F4F5F7]">{R2_INSTALLER_FILENAME}</strong> · Merchant of Record: <strong className="text-[#F4F5F7]">Dodo Payments</strong>
            </div>
          </div>

          <div className="md:col-span-2 space-y-2">
            <div className="font-mono text-xs uppercase text-[#F4F5F7] font-semibold">
              Product
            </div>
            <ul className="space-y-1.5 list-none p-0 text-xs">
              <li>
                <a
                  href="/"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/');
                  }}
                  className="hover:text-[#F4F5F7]"
                >
                  Overview
                </a>
              </li>
              <li>
                <a
                  href="/hardware"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/hardware');
                  }}
                  className="hover:text-[#F4F5F7]"
                >
                  Hardware Calculator
                </a>
              </li>
              <li>
                <a
                  href="/pricing"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/pricing');
                  }}
                  className="hover:text-[#F4F5F7]"
                >
                  Pricing &amp; Plans
                </a>
              </li>
              <li>
                <a
                  href="/download"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/download');
                  }}
                  className="hover:text-[#F4F5F7]"
                >
                  Download (.exe)
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-2">
            <div className="font-mono text-xs uppercase text-[#F4F5F7] font-semibold">
              Architecture
            </div>
            <ul className="space-y-1.5 list-none p-0 text-xs">
              <li>
                <a
                  href="/security"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/security');
                  }}
                  className="hover:text-[#F4F5F7]"
                >
                  Security Architecture
                </a>
              </li>
              <li>
                <a
                  href="/remote"
                  onClick={(e) => {
                    e.preventDefault();
                    onEnterRemote();
                  }}
                  className="hover:text-[#F4F5F7]"
                >
                  /remote Companion
                </a>
              </li>
              <li>
                <a
                  href="/quickstart"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/quickstart');
                  }}
                  className="hover:text-[#F4F5F7]"
                >
                  Quickstart Guide
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-2">
            <div className="font-mono text-xs uppercase text-[#F4F5F7] font-semibold">
              Legal
            </div>
            <ul className="space-y-1.5 list-none p-0 text-xs">
              <li>
                <a
                  href="/privacy"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/privacy');
                  }}
                  className="hover:text-[#F4F5F7]"
                >
                  Privacy Policy
                </a>
              </li>
              <li>
                <a
                  href="/terms"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/terms');
                  }}
                  className="hover:text-[#F4F5F7]"
                >
                  Terms of Service
                </a>
              </li>
              <li>
                <a
                  href="/refunds"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/refunds');
                  }}
                  className="hover:text-[#F4F5F7]"
                >
                  14-Day Refund Policy
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#9CA3B2]">
          <span>
            &copy; {new Date().getFullYear()} GhostBrain (VinHub Labs). All rights reserved.
          </span>
          <span className="font-mono text-[11px]">
            Obsidian #06070A &middot; Slate #11141C &middot; Crimson #EF1A2D
          </span>
        </div>
      </div>
    </footer>
  );
};

export const SiteLayout: React.FC<LayoutProps> = ({
  currentRoute,
  onNavigate,
  onEnterRemote,
  children,
}) => {
  useEffect(() => {
    const meta = ROUTE_META[currentRoute] ?? ROUTE_META['/'];
    document.title = meta.title;
    const descEl = document.querySelector('meta[name="description"]');
    if (descEl) {
      descEl.setAttribute('content', meta.description);
    }
    const canonicalEl = document.querySelector('link[rel="canonical"]');
    if (canonicalEl) {
      canonicalEl.setAttribute(
        'href',
        `https://ghostbrain.kamalmoayed.workers.dev${meta.canonicalPath}`
      );
    }
  }, [currentRoute]);

  return (
    <div className="gb-web gb-canvas-backdrop min-h-screen flex flex-col text-[#F4F5F7]">
      <SiteHeader
        currentRoute={currentRoute}
        onNavigate={onNavigate}
        onEnterRemote={onEnterRemote}
      />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter onNavigate={onNavigate} onEnterRemote={onEnterRemote} />
    </div>
  );
};

export const HomePageContent: React.FC<{
  onNavigate: (route: SiteRoute) => void;
}> = ({ onNavigate }) => {
  // Simulator State: 4 Core Tabs
  const [activeTab, setActiveTab] = useState<'chat' | 'docs' | 'engine' | 'license'>('chat');

  // Simulator: Chat & Search View State
  const [selectedQueryId, setSelectedQueryId] = useState<string>('q1');
  const [activePreviewDocId, setActivePreviewDocId] = useState<string>('doc-1');

  // Simulator: Document Vault View State
  const [vaultSelectedDocId, setVaultSelectedDocId] = useState<string>('doc-1');
  const [simSavedNotice, setSimSavedNotice] = useState<string | null>(null);

  // Simulator: Engine View State (Friendly Labels - No Raw Names!)
  const [selectedEngineTier, setSelectedEngineTier] = useState<string>('balanced');

  // Simulator: License View State
  const [simulatedLicenseTier, setSimulatedLicenseTier] = useState<'FREE' | 'PRO' | 'CLINIC'>('FREE');
  const [simLicenseKeyInput, setSimLicenseKeyInput] = useState<string>('');
  const [simLicenseActivated, setSimLicenseActivated] = useState<boolean>(false);

  // Active items derived from state
  const activeQuery =
    PROTOTYPE_QUERIES.find((q) => q.id === selectedQueryId) ?? PROTOTYPE_QUERIES[0];
  const activeChatDoc =
    PROTOTYPE_DOCUMENTS.find((d) => d.id === activePreviewDocId) ?? PROTOTYPE_DOCUMENTS[0];
  const activeVaultDoc =
    PROTOTYPE_DOCUMENTS.find((d) => d.id === vaultSelectedDocId) ?? PROTOTYPE_DOCUMENTS[0];

  const handleSimulateSave = (fileName: string) => {
    setSimSavedNotice(`Updated ${fileName} · Created backup: ${fileName}.bak`);
    setTimeout(() => setSimSavedNotice(null), 3000);
  };

  const handleSimulateActivate = () => {
    if (simLicenseKeyInput.trim().length > 0) {
      setSimLicenseActivated(true);
      setSimulatedLicenseTier('PRO');
    }
  };

  return (
    <>
      {/* =====================================================================
       * 1. CENTERED PUNCHY HERO SECTION
       * ===================================================================== */}
      <section className="py-16 md:py-24 text-center">
        <div className="gb-shell max-w-4xl mx-auto flex flex-col items-center">
          <div className="inline-flex items-center gap-2 gb-crimson-pill">
            <span className="gb-diamond" />
            <span>100% Offline AI · Windows 10/11 Desktop App · Zero Cloud</span>
          </div>

          <h1 className="gb-display-font text-4xl sm:text-6xl font-extrabold tracking-tight text-[#F4F5F7] mt-6 leading-[1.08]">
            The Privacy-First AI That Lives On Your Machine
          </h1>

          <p className="text-[#9CA3B2] text-lg md:text-xl mt-5 max-w-2xl leading-relaxed">
            Search, chat with, and edit local <strong className="text-[#F4F5F7]">.docx</strong> and <strong className="text-[#F4F5F7]">.xlsx</strong> files with instant cited answers — zero cloud, zero leaks, and zero subscriptions required to start.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <a
              href={R2_INSTALLER_URL}
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/download');
              }}
              className="gb-cta-primary text-sm"
            >
              <Download className="w-4 h-4" />
              <span>Download Free Starter ({R2_INSTALLER_SIZE_MB})</span>
            </a>
            <a
              href="#simulator"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('simulator')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="gb-cta-secondary text-sm"
            >
              <span>Try Desktop Simulator &darr;</span>
            </a>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-mono text-[#9CA3B2]">
            <span className="inline-flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-[#EF1A2D]" />
              Free Starter: $0 Forever
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-[#EF1A2D]" />
              2 GB OS Memory Reserve
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-[#EF1A2D]" />
              Zero Account Required
            </span>
          </div>
        </div>
      </section>

      {/* =====================================================================
       * 2. INTERACTIVE DESKTOP APP SIMULATOR (THE CENTERPIECE)
       * ===================================================================== */}
      <section id="simulator" className="py-12 md:py-20 border-t border-[rgba(244,245,247,0.08)] bg-[#080A0F]">
        <div className="gb-shell">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <span className="gb-crimson-pill">
              <span className="gb-diamond" />
              Interactive Desktop Simulator
            </span>
            <h2 className="gb-display-font text-2xl md:text-4xl font-bold text-[#F4F5F7] mt-3">
              Experience GhostBrain Like It&apos;s Already Installed
            </h2>
            <p className="text-[#9CA3B2] text-sm md:text-base mt-2">
              Click through the tabs below to explore how the desktop app searches local files, grounds answers with citations, and manages your offline vault.
            </p>
          </div>

          {/* Desktop Window Frame Wrapper */}
          <div className="gb-workbench max-w-5xl mx-auto">
            {/* Window Titlebar */}
            <div className="gb-workbench-titlebar">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#EF1A2D]" />
                <span className="w-3 h-3 rounded-full bg-[#262C3A]" />
                <span className="w-3 h-3 rounded-full bg-[#262C3A]" />
                <span className="font-mono text-xs text-[#F4F5F7] ml-2 font-medium">
                  GhostBrain Desktop — Offline Local Workspace
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-[11px] text-[#9CA3B2]">
                <span className="px-2 py-0.5 rounded bg-[#06070A] border border-[rgba(244,245,247,0.1)] text-[#EF1A2D] font-semibold">
                  ● 100% OFFLINE
                </span>
              </div>
            </div>

            {/* Window Layout: Tabbed Sidebar + Main Content Screen */}
            <div className="grid grid-cols-1 md:grid-cols-12 min-h-[460px]">
              {/* Simulated App Navigation Sidebar */}
              <div className="md:col-span-4 bg-[#11141C] p-3 md:p-4 border-r border-[rgba(244,245,247,0.08)] flex flex-col justify-between">
                <div className="space-y-1">
                  <div className="font-mono text-[10px] uppercase text-[#9CA3B2] tracking-wider px-3 py-1">
                    Desktop Navigation
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveTab('chat')}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium text-left transition cursor-pointer ${
                      activeTab === 'chat'
                        ? 'bg-[#EF1A2D] text-white shadow'
                        : 'text-[#9CA3B2] hover:bg-[#181C27] hover:text-[#F4F5F7]'
                    }`}
                  >
                    <MessageSquare className="w-4 h-4 shrink-0" />
                    <span>Chat &amp; Search</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('docs')}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium text-left transition cursor-pointer ${
                      activeTab === 'docs'
                        ? 'bg-[#EF1A2D] text-white shadow'
                        : 'text-[#9CA3B2] hover:bg-[#181C27] hover:text-[#F4F5F7]'
                    }`}
                  >
                    <Folder className="w-4 h-4 shrink-0" />
                    <span>Document Vault</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('engine')}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium text-left transition cursor-pointer ${
                      activeTab === 'engine'
                        ? 'bg-[#EF1A2D] text-white shadow'
                        : 'text-[#9CA3B2] hover:bg-[#181C27] hover:text-[#F4F5F7]'
                    }`}
                  >
                    <Cpu className="w-4 h-4 shrink-0" />
                    <span>AI Engine &amp; RAM</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('license')}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium text-left transition cursor-pointer ${
                      activeTab === 'license'
                        ? 'bg-[#EF1A2D] text-white shadow'
                        : 'text-[#9CA3B2] hover:bg-[#181C27] hover:text-[#F4F5F7]'
                    }`}
                  >
                    <KeyRound className="w-4 h-4 shrink-0" />
                    <span>Air-Gap License</span>
                  </button>
                </div>

                {/* Sidebar Footer: System Status */}
                <div className="mt-4 p-3 rounded-lg bg-[#06070A] border border-[rgba(244,245,247,0.06)] font-mono text-[11px] text-[#9CA3B2]">
                  <div className="flex items-center justify-between text-[#F4F5F7]">
                    <span>Local Vault:</span>
                    <span className="text-[#EF1A2D] font-bold">2 Files Indexed</span>
                  </div>
                  <div className="mt-1 text-[10px]">
                    OS Memory Reserve: 2,048 MB Floor
                  </div>
                </div>
              </div>

              {/* Simulated Content Stage */}
              <div className="md:col-span-8 p-5 md:p-6 bg-[#06070A] flex flex-col justify-between">
                {/* VIEW 1: CHAT & SEARCH */}
                {activeTab === 'chat' && (
                  <div className="space-y-4">
                    <div className="text-xs font-mono text-[#9CA3B2]">
                      CLICK A SAMPLE QUESTION TO TEST LOCAL GROUNDED SYNTHESIS:
                    </div>

                    {/* Clickable Sample Prompts */}
                    <div className="flex flex-wrap gap-2">
                      {PROTOTYPE_QUERIES.map((q) => (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => {
                            setSelectedQueryId(q.id);
                            setActivePreviewDocId(q.targetDocId);
                          }}
                          className={`px-3 py-2 rounded-lg text-xs font-medium text-left transition cursor-pointer border ${
                            selectedQueryId === q.id
                              ? 'bg-[rgba(239,26,45,0.18)] border-[#EF1A2D] text-[#F4F5F7]'
                              : 'bg-[#11141C] border-[rgba(244,245,247,0.1)] text-[#9CA3B2] hover:text-[#F4F5F7]'
                          }`}
                        >
                          &ldquo;{q.prompt}&rdquo;
                        </button>
                      ))}
                    </div>

                    {/* Assistant Response Card */}
                    <div className="p-4 rounded-xl bg-[#11141C] border border-[rgba(244,245,247,0.09)] space-y-3">
                      <div className="flex items-center justify-between text-[11px] font-mono text-[#9CA3B2]">
                        <span>GHOSTBRAIN LOCAL ASSISTANT</span>
                        <span className="text-[#EF1A2D]">Grounded with Citations</span>
                      </div>

                      <p className="text-sm text-[#F4F5F7] leading-relaxed">
                        {activeQuery.answerText}
                      </p>

                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => setActivePreviewDocId(activeQuery.targetDocId)}
                          className="gb-cite"
                        >
                          {activeQuery.citationBadge}
                        </button>
                      </div>
                    </div>

                    {/* Grounded Document Preview Drawer */}
                    <div className="p-4 rounded-xl bg-[#141720] border border-[rgba(244,245,247,0.12)]">
                      <div className="flex items-center justify-between text-xs font-mono text-[#9CA3B2] mb-1">
                        <span className="text-[#F4F5F7] font-semibold">
                          Source Document: {activeChatDoc.name}
                        </span>
                        <span>{activeChatDoc.type}</span>
                      </div>
                      <p className="text-xs text-[#9CA3B2] italic leading-relaxed mt-2 p-2.5 rounded bg-[#06070A] border border-[rgba(244,245,247,0.06)]">
                        &ldquo;{activeChatDoc.citedClause}&rdquo;
                      </p>
                      <div className="mt-2 text-[11px] font-mono text-[#EF1A2D]">
                        &check; Exact passage located in local folder with 0 cloud queries
                      </div>
                    </div>
                  </div>
                )}

                {/* VIEW 2: DOCUMENT VAULT */}
                {activeTab === 'docs' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono text-[#9CA3B2]">
                        WATCHED LOCAL FOLDER: MY DOCUMENTS (2 FILES)
                      </span>
                      <span className="text-xs font-mono text-[#EF1A2D]">
                        Auto-Sync Active
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {PROTOTYPE_DOCUMENTS.map((doc) => (
                        <button
                          key={doc.id}
                          type="button"
                          onClick={() => setVaultSelectedDocId(doc.id)}
                          className={`p-3.5 rounded-xl text-left border transition cursor-pointer ${
                            vaultSelectedDocId === doc.id
                              ? 'bg-[rgba(239,26,45,0.14)] border-[#EF1A2D]'
                              : 'bg-[#11141C] border-[rgba(244,245,247,0.08)] hover:border-[rgba(244,245,247,0.2)]'
                          }`}
                        >
                          <div className="flex items-center justify-between font-mono text-[11px]">
                            <span className="px-1.5 py-0.5 rounded bg-[#06070A] text-[#EF1A2D] font-bold">
                              {doc.type}
                            </span>
                            <span className="text-[#9CA3B2]">{doc.size}</span>
                          </div>
                          <div className="text-xs font-semibold text-[#F4F5F7] mt-2 truncate">
                            {doc.name}
                          </div>
                          <div className="text-[11px] text-[#9CA3B2] mt-0.5">
                            {doc.folder}
                          </div>
                        </button>
                      ))}
                    </div>

                    {/* Document Details & In-Place Action */}
                    <div className="p-4 rounded-xl bg-[#11141C] border border-[rgba(244,245,247,0.08)] space-y-3">
                      <div className="text-xs font-semibold text-[#F4F5F7] flex items-center justify-between">
                        <span>Selected File: {activeVaultDoc.name}</span>
                        <span className="font-mono text-xs text-[#9CA3B2]">
                          {activeVaultDoc.modified}
                        </span>
                      </div>

                      <div className="p-3 rounded-lg bg-[#06070A] border border-[rgba(244,245,247,0.06)] text-xs text-[#9CA3B2] leading-relaxed">
                        {activeVaultDoc.citedClause}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleSimulateSave(activeVaultDoc.name)}
                          className="gb-cta-primary !min-h-[36px] !px-3.5 !text-xs cursor-pointer"
                        >
                          <FileCheck className="w-3.5 h-3.5" />
                          Simulate Edit &amp; Save (.bak backup)
                        </button>
                        <span className="text-[11px] font-mono text-[#9CA3B2]">
                          Automatic atomic backup guard
                        </span>
                      </div>

                      {simSavedNotice && (
                        <div className="p-2 rounded bg-[rgba(239,26,45,0.16)] border border-[rgba(239,26,45,0.35)] text-xs font-mono text-[#F4F5F7]">
                          &check; {simSavedNotice}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* VIEW 3: AI ENGINE & RAM */}
                {activeTab === 'engine' && (
                  <div className="space-y-4">
                    <div>
                      <div className="text-xs font-mono text-[#9CA3B2]">
                        LOCAL AI ENGINE SELECTION (FRIENDLY PROFILES)
                      </div>
                      <p className="text-xs text-[#9CA3B2] mt-1">
                        GhostBrain automatically detects your hardware and selects the best profile without needing manual tuning.
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      {[
                        {
                          id: 'compact',
                          title: 'Compact Local Engine',
                          detail: 'Fast CPU inference · Runs easily on 4–8 GB laptops',
                          recommended: 'Standard laptops',
                        },
                        {
                          id: 'balanced',
                          title: 'Balanced Reasoning Engine',
                          detail: 'High-speed synthesis · Recommended for 8–16 GB machines',
                          recommended: 'Pro workstations',
                        },
                        {
                          id: 'studio',
                          title: 'High-Performance Studio Engine',
                          detail: 'Full GPU acceleration · Active on 16–32 GB+ PCs',
                          recommended: 'Power users & clinics',
                        },
                      ].map((eng) => (
                        <div
                          key={eng.id}
                          onClick={() => setSelectedEngineTier(eng.id)}
                          className={`p-3.5 rounded-xl border flex items-center justify-between cursor-pointer transition ${
                            selectedEngineTier === eng.id
                              ? 'bg-[rgba(239,26,45,0.14)] border-[#EF1A2D]'
                              : 'bg-[#11141C] border-[rgba(244,245,247,0.08)] hover:border-[rgba(244,245,247,0.2)]'
                          }`}
                        >
                          <div>
                            <div className="text-xs font-bold text-[#F4F5F7] flex items-center gap-2">
                              {eng.title}
                              {selectedEngineTier === eng.id && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] bg-[#EF1A2D] text-white font-mono">
                                  ACTIVE
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#9CA3B2] mt-0.5">
                              {eng.detail}
                            </div>
                          </div>
                          <span className="text-[11px] font-mono text-[#9CA3B2] hidden sm:inline">
                            {eng.recommended}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#11141C] border border-[rgba(244,245,247,0.08)] font-mono text-xs flex items-center justify-between">
                      <span className="text-[#9CA3B2]">OS Safety Floor:</span>
                      <span className="text-[#EF1A2D] font-bold">2,048 MB RAM Reserved</span>
                    </div>
                  </div>
                )}

                {/* VIEW 4: AIR-GAP LICENSE */}
                {activeTab === 'license' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono text-[#9CA3B2]">
                        OFFLINE ENTITLEMENT STATUS
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-mono font-semibold ${
                          simulatedLicenseTier === 'FREE'
                            ? 'bg-[#181C27] text-[#9CA3B2] border border-[rgba(244,245,247,0.1)]'
                            : 'bg-[rgba(239,26,45,0.2)] text-[#EF1A2D] border border-[#EF1A2D]'
                        }`}
                      >
                        {simulatedLicenseTier === 'FREE'
                          ? 'FREE STARTER (1 FOLDER)'
                          : 'PERSONAL PRO (UNLIMITED)'}
                      </span>
                    </div>

                    <div className="p-4 rounded-xl bg-[#11141C] border border-[rgba(244,245,247,0.08)] space-y-3">
                      <label
                        htmlFor="sim-license-key"
                        className="block text-xs font-mono text-[#F4F5F7]"
                      >
                        Simulate License Key Activation:
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="sim-license-key"
                          type="text"
                          placeholder="GB1.eyJ0aWVyIjoiUEVSU09OQUwifQ..."
                          value={simLicenseKeyInput}
                          onChange={(e) => setSimLicenseKeyInput(e.target.value)}
                          className="flex-1 px-3 py-2 rounded-lg bg-[#06070A] border border-[rgba(244,245,247,0.14)] text-xs font-mono text-[#F4F5F7] outline-none focus:border-[#EF1A2D]"
                        />
                        <button
                          type="button"
                          onClick={handleSimulateActivate}
                          className="gb-cta-primary !min-h-[36px] !px-4 !text-xs cursor-pointer"
                        >
                          Activate
                        </button>
                      </div>

                      {simLicenseActivated ? (
                        <div className="text-xs font-mono text-[#10B981] bg-[rgba(16,185,129,0.12)] p-2.5 rounded-lg border border-[rgba(16,185,129,0.3)]">
                          &check; License key verified offline in 0.4ms. Unlimited folders unlocked!
                        </div>
                      ) : (
                        <div className="text-[11px] text-[#9CA3B2]">
                          Free Starter allows 1 watched folder forever. Pro keys activate instantly without contacting any server.
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-xs text-[#9CA3B2]">
                      <span>Need a license key?</span>
                      <button
                        type="button"
                        onClick={() => onNavigate('/pricing')}
                        className="font-mono text-[#EF1A2D] hover:underline cursor-pointer"
                      >
                        View Pricing Plans &rarr;
                      </button>
                    </div>
                  </div>
                )}

                {/* Simulator Bottom Status Bar */}
                <div className="mt-4 pt-3 border-t border-[rgba(244,245,247,0.08)] flex items-center justify-between text-[11px] font-mono text-[#9CA3B2]">
                  <span>Local SQLite + Vector Store Active</span>
                  <span className="text-[#F4F5F7]">Zero Cloud Telemetry</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
       * 3. THREE-STEP "HOW IT WORKS" SECTION (Distinct Elevated Container)
       * ===================================================================== */}
      <section className="py-20 md:py-28 border-t border-[rgba(244,245,247,0.08)] bg-[#0B0D14]">
        <div className="gb-shell">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="gb-crimson-pill">
              <span className="gb-diamond" />
              Three-Step Workflow
            </span>
            <h2 className="gb-display-font text-3xl md:text-4xl font-bold text-[#F4F5F7] mt-3">
              How GhostBrain Works in Practice
            </h2>
            <p className="text-[#9CA3B2] text-sm md:text-base mt-2">
              No complex setup. No cloud accounts. From installer to cited answers in under two minutes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="gb-panel p-6 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-[rgba(239,26,45,0.14)] text-[#EF1A2D] flex items-center justify-center font-mono font-bold text-sm mb-4">
                  01
                </div>
                <h3 className="gb-display-font text-xl font-bold text-[#F4F5F7]">
                  Connect Local Folder
                </h3>
                <p className="text-sm text-[#9CA3B2] mt-2.5 leading-relaxed">
                  Point GhostBrain to any working folder on your PC. It reads your .docx, .xlsx, and .pdf documents locally, creating an offline index in seconds.
                </p>
              </div>
              <div className="mt-6 font-mono text-xs text-[#EF1A2D]">
                Automatic file save sync
              </div>
            </div>

            <div className="gb-panel p-6 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-[rgba(239,26,45,0.14)] text-[#EF1A2D] flex items-center justify-center font-mono font-bold text-sm mb-4">
                  02
                </div>
                <h3 className="gb-display-font text-xl font-bold text-[#F4F5F7]">
                  Ask with Instant Citations
                </h3>
                <p className="text-sm text-[#9CA3B2] mt-2.5 leading-relaxed">
                  Ask natural questions about your contracts, finances, or notes. GhostBrain responds with clear answers and clickable citation tags.
                </p>
              </div>
              <div className="mt-6 font-mono text-xs text-[#EF1A2D]">
                Exact paragraph citations
              </div>
            </div>

            <div className="gb-panel p-6 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-[rgba(239,26,45,0.14)] text-[#EF1A2D] flex items-center justify-center font-mono font-bold text-sm mb-4">
                  03
                </div>
                <h3 className="gb-display-font text-xl font-bold text-[#F4F5F7]">
                  Edit In-Place with Backups
                </h3>
                <p className="text-sm text-[#9CA3B2] mt-2.5 leading-relaxed">
                  Preview or edit cited clauses directly from the app. GhostBrain saves your file and automatically creates a .bak backup copy for safety.
                </p>
              </div>
              <div className="mt-6 font-mono text-xs text-[#EF1A2D]">
                Automated .bak backup copy
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
       * 4. STREAMLINED PRICING SUMMARY SECTION
       * ===================================================================== */}
      <section className="py-20 md:py-28 border-t border-[rgba(244,245,247,0.08)]">
        <div className="gb-shell">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="gb-crimson-pill">
              <span className="gb-diamond" />
              Transparent Pricing
            </span>
            <h2 className="gb-display-font text-3xl md:text-4xl font-bold text-[#F4F5F7] mt-3">
              Simple Plans. 100% Offline Software.
            </h2>
            <p className="text-[#9CA3B2] text-sm md:text-base mt-2">
              Download free for 1 folder, or upgrade to Personal Pro for unlimited vaults across your PC.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto items-stretch">
            {/* Free Starter */}
            <div className="gb-panel p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[#9CA3B2] uppercase font-bold">
                    Free Starter
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#181C27] text-xs font-mono text-[#F4F5F7]">
                    Default
                  </span>
                </div>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="gb-display-font text-4xl font-extrabold text-[#F4F5F7]">$0</span>
                  <span className="text-xs text-[#9CA3B2]">forever</span>
                </div>
                <p className="text-xs text-[#9CA3B2] mt-2">
                  Included with the desktop download. Perfect for trying GhostBrain on your primary folder.
                </p>
                <ul className="mt-6 space-y-2.5 text-xs text-[#F4F5F7] list-none p-0">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#EF1A2D]" />
                    1 watched local folder
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#EF1A2D]" />
                    Offline search &amp; cited answers
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#EF1A2D]" />
                    2 GB OS RAM safety reserve
                  </li>
                </ul>
              </div>
              <div className="mt-8 pt-4 border-t border-[rgba(244,245,247,0.08)]">
                <a
                  href={R2_INSTALLER_URL}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/download');
                  }}
                  className="gb-cta-secondary w-full text-xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Free
                </a>
              </div>
            </div>

            {/* Personal Pro */}
            <div className="gb-panel-crimson p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[#EF1A2D] uppercase font-bold">
                    Personal Pro
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#EF1A2D] text-xs font-mono text-white font-bold">
                    Popular
                  </span>
                </div>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="gb-display-font text-4xl font-extrabold text-[#F4F5F7]">$49</span>
                  <span className="text-xs text-[#9CA3B2]">/ year</span>
                </div>
                <p className="text-xs text-[#9CA3B2] mt-2">
                  For professionals and founders who need to search across multiple local folders and drives.
                </p>
                <ul className="mt-6 space-y-2.5 text-xs text-[#F4F5F7] list-none p-0">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#EF1A2D]" />
                    Unlimited watched folders &amp; drives
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#EF1A2D]" />
                    In-place .docx &amp; .xlsx editing
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#EF1A2D]" />
                    Offline cryptographic license key
                  </li>
                </ul>
              </div>
              <div className="mt-8 pt-4 border-t border-[rgba(244,245,247,0.08)]">
                <button
                  type="button"
                  onClick={() => onNavigate('/pricing')}
                  className="gb-cta-primary w-full text-xs cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Get Personal Pro ($49/yr)
                </button>
              </div>
            </div>

            {/* Clinic Air-Gap */}
            <div className="gb-panel p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[#9CA3B2] uppercase font-bold">
                    Clinic / Air-Gap
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#181C27] text-xs font-mono text-[#F4F5F7]">
                    Regulated
                  </span>
                </div>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="gb-display-font text-4xl font-extrabold text-[#F4F5F7]">$199</span>
                  <span className="text-xs text-[#9CA3B2]">/ year</span>
                </div>
                <p className="text-xs text-[#9CA3B2] mt-2">
                  For healthcare clinics, law firms, and research labs requiring verified air-gapped compliance.
                </p>
                <ul className="mt-6 space-y-2.5 text-xs text-[#F4F5F7] list-none p-0">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#EF1A2D]" />
                    Hard Air-Gap Lock (sockets disabled)
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#EF1A2D]" />
                    AES-256 encrypted local database
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#EF1A2D]" />
                    Tamper-evident local audit logs
                  </li>
                </ul>
              </div>
              <div className="mt-8 pt-4 border-t border-[rgba(244,245,247,0.08)]">
                <button
                  type="button"
                  onClick={() => onNavigate('/pricing')}
                  className="gb-cta-secondary w-full text-xs cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5 text-[#EF1A2D]" />
                  Get Clinic License
                </button>
              </div>
            </div>
          </div>

          <div className="mt-10 text-center">
            <button
              type="button"
              onClick={() => onNavigate('/pricing')}
              className="inline-flex items-center gap-2 font-mono text-xs text-[#EF1A2D] hover:underline cursor-pointer"
            >
              <span>View Full Feature Comparison &amp; Activation Guide &rarr;</span>
            </button>
          </div>
        </div>
      </section>

      {/* =====================================================================
       * 5. FAQ SECTION
       * ===================================================================== */}
      <section className="py-20 border-t border-[rgba(244,245,247,0.08)] bg-[#0B0D14]">
        <div className="gb-shell max-w-4xl">
          <div className="text-center mb-10">
            <span className="gb-crimson-pill">
              <span className="gb-diamond" />
              Frequently Asked Questions
            </span>
            <h2 className="gb-display-font text-3xl font-bold text-[#F4F5F7] mt-3">
              Common Questions About GhostBrain
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {FAQ_ITEMS.slice(0, 4).map((faq) => (
              <div key={faq.question} className="gb-panel p-5">
                <h3 className="gb-display-font text-base font-bold text-[#F4F5F7]">
                  {faq.question}
                </h3>
                <p className="text-xs text-[#9CA3B2] mt-2 leading-relaxed">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
};
