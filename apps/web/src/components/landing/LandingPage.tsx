import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  Cpu,
  Download,
  FileText,
  Folder,
  FolderLock,
  HardDrive,
  KeyRound,
  Lock,
  Menu,
  MessageSquare,
  Monitor,
  Phone,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  X,
} from 'lucide-react';
import {
  CHECKOUT_URLS,
  FAQ_ITEMS,
  HARDWARE_PROFILES,
  PLATFORM_DOWNLOADS,
  PREVIEW_DOCUMENTS,
  PRICING_TIERS,
  R2_INSTALLER_FILENAME,
  R2_INSTALLER_SHA256,
  R2_INSTALLER_SIZE_MB,
  R2_INSTALLER_URL,
  R2_INSTALLER_VERSION,
  ROUTE_META,
  SiteRoute,
} from './siteData';

export interface LayoutProps {
  currentRoute: SiteRoute;
  onNavigate: (route: SiteRoute | string) => void;
  onEnterRemote: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { label: 'Features', href: '/#showcase', matchSection: 'showcase' },
  { label: 'Security', href: '/#security', matchRoute: '/security' as SiteRoute },
  { label: 'Pricing', href: '/#pricing', matchSection: 'pricing' },
  { label: 'Remote', href: '/remote', matchRoute: '/remote' as SiteRoute },
] as const;

export const SiteHeader: React.FC<{
  currentRoute: SiteRoute;
  onNavigate: (route: SiteRoute | string) => void;
  onEnterRemote: () => void;
}> = ({ currentRoute, onNavigate, onEnterRemote }) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const firstDrawerLinkRef = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => {
      firstDrawerLinkRef.current?.focus();
    }, 30);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [drawerOpen]);

  const handleLinkClick = (
    e: React.MouseEvent,
    href: string,
    isRemote?: boolean
  ) => {
    e.preventDefault();
    setDrawerOpen(false);
    if (isRemote) {
      onEnterRemote();
      return;
    }
    onNavigate(href);
  };

  return (
    <>
      <header className={`gb-header ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="wrap gb-header-inner">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              setDrawerOpen(false);
              onNavigate('/');
            }}
            className="site-brand"
            aria-label="GhostBrain Home"
          >
            <img
              src="/assets/logo.png"
              alt=""
              width={28}
              height={28}
              className="gb-brand-glyph"
            />
            <span>GhostBrain</span>
          </a>

          <nav className="gb-header-nav" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const isActive =
                'matchRoute' in item && item.matchRoute === currentRoute;
              return (
                <a
                  key={item.label}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={(e) =>
                    handleLinkClick(e, item.href, item.href === '/remote')
                  }
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="gb-header-actions">
            <a
              href="/download"
              onClick={(e) => handleLinkClick(e, '/download')}
              className="gb-header-cta"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download</span>
            </a>

            <button
              ref={menuButtonRef}
              type="button"
              className="gb-menu-toggle"
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              aria-controls="mobile-nav-drawer"
              onClick={() => setDrawerOpen((prev) => !prev)}
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {drawerOpen && (
        <div
          className="gb-drawer-backdrop"
          onClick={() => {
            setDrawerOpen(false);
            menuButtonRef.current?.focus();
          }}
        >
          <div
            id="mobile-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            className="gb-mobile-drawer"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="gb-mobile-drawer-head">
              <span className="site-brand">
                <img
                  src="/assets/logo.png"
                  alt=""
                  width={26}
                  height={26}
                  className="gb-brand-glyph"
                />
                <span>GhostBrain</span>
              </span>
              <button
                type="button"
                className="gb-menu-close"
                aria-label="Close navigation menu"
                onClick={() => {
                  setDrawerOpen(false);
                  menuButtonRef.current?.focus();
                }}
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <nav className="gb-mobile-drawer-nav" aria-label="Mobile site links">
              {NAV_ITEMS.map((item, index) => {
                const isActive =
                  'matchRoute' in item && item.matchRoute === currentRoute;
                return (
                  <a
                    key={item.label}
                    ref={index === 0 ? firstDrawerLinkRef : undefined}
                    href={item.href}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={(e) =>
                      handleLinkClick(e, item.href, item.href === '/remote')
                    }
                  >
                    <span>{item.label}</span>
                    <ArrowRight className="w-4 h-4 opacity-70" aria-hidden="true" />
                  </a>
                );
              })}

              <a
                href="/claim"
                aria-current={currentRoute === '/claim' ? 'page' : undefined}
                onClick={(e) => handleLinkClick(e, '/claim')}
              >
                <span>Claim License Key</span>
                <ArrowRight className="w-4 h-4 opacity-70" aria-hidden="true" />
              </a>
            </nav>

            <div className="gb-mobile-drawer-foot">
              <a
                href={R2_INSTALLER_URL}
                download={R2_INSTALLER_FILENAME}
                className="btn primary w-full"
                onClick={() => setDrawerOpen(false)}
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Download for Windows — Free</span>
              </a>
              <p className="gb-mobile-drawer-meta">
                v{R2_INSTALLER_VERSION} · {R2_INSTALLER_SIZE_MB} · No account needed
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const SiteFooter: React.FC<{
  onNavigate: (route: SiteRoute | string) => void;
  onEnterRemote: () => void;
}> = ({ onNavigate, onEnterRemote }) => {
  return (
    <footer className="footer public-footer">
      <div className="wrap gb-footer-inner">
        <div className="gb-footer-brand">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="inline-block"
            aria-label="GhostBrain Home"
          >
            <img
              src="/assets/ghostbrain-horizontal-lockup.png"
              alt="GhostBrain"
              className="lockup"
            />
          </a>
          <p className="gb-footer-note">
            Offline AI workspace for Windows · v{R2_INSTALLER_VERSION} · Zero cloud uploads
          </p>
        </div>

        <nav aria-label="Footer navigation" className="gb-footer-links">
          <a
            href="/hardware"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/hardware');
            }}
          >
            Hardware
          </a>
          <a
            href="/security"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/security');
            }}
          >
            Security
          </a>
          <a
            href="/download"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/download');
            }}
          >
            Download
          </a>
          <a
            href="/quickstart"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/quickstart');
            }}
          >
            Quickstart
          </a>
          <a
            href="/claim"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/claim');
            }}
          >
            Claim Key
          </a>
          <a
            href="/remote"
            onClick={(e) => {
              e.preventDefault();
              onEnterRemote();
            }}
          >
            Remote
          </a>
          <a
            href="/privacy"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/privacy');
            }}
          >
            Privacy
          </a>
          <a
            href="/terms"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/terms');
            }}
          >
            Terms
          </a>
          <a
            href="/refunds"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/refunds');
            }}
          >
            Refunds
          </a>
        </nav>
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
  }, [currentRoute]);

  return (
    <div className="dark public-v4 continuous-site min-h-screen flex flex-col">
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

type ShowcaseTab = 'assistant' | 'knowledge' | 'activity' | 'devices' | 'settings';
type SettingsSubTab = 'general' | 'indexing' | 'license';

export const HomePageContent: React.FC<{
  onNavigate: (route: SiteRoute | string) => void;
}> = ({ onNavigate }) => {
  // Guided Hero Interactive Preview
  const [heroDocIdx, setHeroDocIdx] = useState<number>(0);
  const [heroCitationOpen, setHeroCitationOpen] = useState<boolean>(false);

  // Desktop Showcase State (all 5 tabs live)
  const [deskNav, setDeskNav] = useState<ShowcaseTab>('assistant');
  const [selectedFile, setSelectedFile] = useState<number>(0);
  const [knowledgeFilter, setKnowledgeFilter] = useState<string>('');
  const [editMode, setEditMode] = useState<boolean>(false);
  const [drafts, setDrafts] = useState<Record<number, string>>(() =>
    PREVIEW_DOCUMENTS.reduce<Record<number, string>>((acc, doc, idx) => {
      acc[idx] = doc.draftText;
      return acc;
    }, {})
  );
  const [savedNotice, setSavedNotice] = useState<boolean>(false);
  const [sourceDrawerOpen, setSourceDrawerOpen] = useState<boolean>(false);

  // Activity Tab State
  const [ramIdx, setRamIdx] = useState<number>(2); // 16 GB default

  // Devices Tab State
  const [pairingSimulated, setPairingSimulated] = useState<boolean>(false);

  // Settings Tab State
  const [settingsTab, setSettingsTab] = useState<SettingsSubTab>('general');
  const [airGapEnabled, setAirGapEnabled] = useState<boolean>(true);
  const [autoBackupEnabled, setAutoBackupEnabled] = useState<boolean>(true);
  const [gpuAccelEnabled, setGpuAccelEnabled] = useState<boolean>(true);

  // Pricing inline notice (when checkout env URL is not yet configured)
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);

  // Download checksum copy state
  const [copiedSha, setCopiedSha] = useState<boolean>(false);

  const heroDoc = PREVIEW_DOCUMENTS[heroDocIdx] ?? PREVIEW_DOCUMENTS[0];
  const activeDoc = PREVIEW_DOCUMENTS[selectedFile] ?? PREVIEW_DOCUMENTS[0];
  const activeHw = HARDWARE_PROFILES[ramIdx] ?? HARDWARE_PROFILES[2];

  const totalRamMb = activeHw.ramGb * 1024;
  const osReservePct = Math.round((activeHw.osReserveMb / totalRamMb) * 100);
  const enginePct = Math.max(
    10,
    Math.round((activeHw.engineFootprintMb / totalRamMb) * 100)
  );
  const headroomPct = Math.max(0, 100 - osReservePct - enginePct);

  const filteredDocs = PREVIEW_DOCUMENTS.map((doc, idx) => ({ doc, idx })).filter(
    ({ doc }) => {
      const q = knowledgeFilter.trim().toLowerCase();
      if (!q) return true;
      return (
        doc.name.toLowerCase().includes(q) ||
        doc.folder.toLowerCase().includes(q) ||
        doc.type.toLowerCase().includes(q) ||
        doc.sectionHeading.toLowerCase().includes(q)
      );
    }
  );

  const openScenarioInShowcase = (idx: number) => {
    setSelectedFile(idx);
    setDeskNav('assistant');
    setEditMode(false);
    setSourceDrawerOpen(true);
    document.getElementById('showcase')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSaveDraft = (e: React.FormEvent) => {
    e.preventDefault();
    setEditMode(false);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2800);
  };

  const copyChecksum = async () => {
    try {
      await navigator.clipboard.writeText(R2_INSTALLER_SHA256);
      setCopiedSha(true);
      window.setTimeout(() => setCopiedSha(false), 2200);
    } catch {
      setCopiedSha(false);
    }
  };

  const TAB_TITLES: Record<ShowcaseTab, string> = {
    assistant: 'Assistant',
    knowledge: 'Knowledge',
    activity: 'Activity',
    devices: 'Devices',
    settings: 'Settings',
  };

  return (
    <>
      {/* =====================================================================
       * 1. FULL-BLEED DUSK HERO — DUAL CTAs + GUIDED 3-PILL PREVIEW
       * ===================================================================== */}
      <section className="landscape-hero" id="home">
        <img
          src="/assets/archive-at-dusk.webp"
          alt=""
          className="landscape-image"
          fetchPriority="high"
        />

        <div className="wrap landscape-center">
          <div className="hero-platform">
            <Lock className="w-3.5 h-3.5 text-[#86CFA0]" aria-hidden="true" />
            <span>Private AI Workspace for Windows 10 / 11</span>
          </div>

          <h1>
            Answers from<br />your own files.
          </h1>
          <p className="hero-subhead">
            Search, chat with, and edit local contracts, spreadsheets, and PDFs 100% offline. Every answer opens the exact passage behind it.
          </p>

          <div className="hero-ctas">
            <div className="hero-primary-group">
              <a
                href={R2_INSTALLER_URL}
                download={R2_INSTALLER_FILENAME}
                className="btn primary hero-btn-primary"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Download for Windows — Free</span>
              </a>
              <span className="hero-btn-meta">
                v{R2_INSTALLER_VERSION} · {R2_INSTALLER_SIZE_MB} · No account needed
              </span>
            </div>

            <a
              href="#showcase"
              onClick={(e) => {
                e.preventDefault();
                document
                  .getElementById('showcase')
                  ?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="btn hero-btn-secondary"
            >
              <span>Try Interactive Preview</span>
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>

          {/* Guided Zero-Fail Interactive Prompt Card */}
          <div
            className="hero-preview-card"
            id="interactive-preview"
            aria-label="Interactive citation preview"
          >
            <div className="hero-preview-head">
              <span className="hero-preview-label">
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                Try a question on local sample files
              </span>
              <span className="hero-preview-status">100% Offline</span>
            </div>

            <div
              className="hero-pill-row"
              role="tablist"
              aria-label="Example questions"
            >
              {PREVIEW_DOCUMENTS.map((doc, idx) => {
                const active = heroDocIdx === idx;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`hero-pill ${active ? 'is-active' : ''}`}
                    onClick={() => {
                      setHeroDocIdx(idx);
                      setHeroCitationOpen(false);
                    }}
                  >
                    {doc.pillLabel}
                  </button>
                );
              })}
            </div>

            <div className="hero-answer-box" role="tabpanel">
              <div className="hero-answer-q">&ldquo;{heroDoc.prompt}&rdquo;</div>
              <p className="hero-answer-text">
                {heroDoc.answerLead}
                <strong>{heroDoc.answerHighlight}</strong>
                {heroDoc.answerTail}{' '}
                <button
                  type="button"
                  className="hero-cite-btn"
                  aria-expanded={heroCitationOpen}
                  onClick={() => setHeroCitationOpen((prev) => !prev)}
                >
                  {heroDoc.citationLabel}
                </button>
              </p>

              {heroCitationOpen && (
                <div className="hero-cite-excerpt">
                  <div className="hero-cite-meta">
                    <span>
                      {heroDoc.folder} / <strong>{heroDoc.name}</strong>
                    </span>
                    <span>{heroDoc.sectionLabel}</span>
                  </div>
                  <blockquote>
                    {heroDoc.excerptBefore}
                    <mark>{heroDoc.excerptHighlight}</mark>
                    {heroDoc.excerptAfter}
                  </blockquote>
                </div>
              )}

              <div className="hero-answer-foot">
                <span className="hero-answer-hint">
                  Click the [S1] citation badge to inspect the highlighted source.
                </span>
                <button
                  type="button"
                  className="hero-jump-link"
                  onClick={() => openScenarioInShowcase(heroDocIdx)}
                >
                  Open in workspace &rarr;
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
       * 2. WORKING 5-TAB DESKTOP SHOWCASE (#showcase)
       * ===================================================================== */}
      <section id="showcase" className="landscape-showcase">
        <div className="wrap">
          <div className="section-lead">
            <span className="section-kicker">Interactive Desktop Workspace</span>
            <h2>From question to source.</h2>
            <p>
              Switch between Assistant, Knowledge, Activity, Devices, and Settings to explore how GhostBrain works on your PC.
            </p>
          </div>

          <div
            className="concept-showcase"
            aria-label="GhostBrain desktop workspace interactive preview"
          >
            <div className={`app-frame three-pane ${sourceDrawerOpen ? 'knowledge-open' : ''}`}>
              <aside className="desk-rail">
                <div className="desk-brand">
                  <img
                    src="/assets/logo.png"
                    className="gb-brand-glyph"
                    alt=""
                    width={24}
                    height={24}
                  />
                  <span>GhostBrain</span>
                </div>

                <nav className="side-nav" aria-label="Workspace sections">
                  {(
                    [
                      { id: 'assistant', label: 'Assistant', Icon: MessageSquare },
                      { id: 'knowledge', label: 'Knowledge', Icon: Folder },
                      { id: 'activity', label: 'Activity', Icon: Cpu },
                      { id: 'devices', label: 'Devices', Icon: Monitor },
                      { id: 'settings', label: 'Settings', Icon: Sliders },
                    ] as const
                  ).map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      className="btn work-tab"
                      aria-current={deskNav === id ? 'page' : undefined}
                      onClick={() => {
                        setDeskNav(id);
                        setSourceDrawerOpen(false);
                      }}
                    >
                      <Icon className="ico" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  ))}
                </nav>

                <div className="side-bottom">
                  <div className="side-status">
                    <Lock className="ico" aria-hidden="true" />
                    <span>Offline Mode</span>
                  </div>
                </div>
              </aside>

              <div className="workbar">
                <div className="work-location">
                  <span>Workspace</span>
                  <ArrowRight className="ico" aria-hidden="true" />
                  <strong>{TAB_TITLES[deskNav]}</strong>
                </div>
                <div className="workbar-right">
                  <span className="offline-pill">
                    <span className="offline-dot" aria-hidden="true" />
                    Local Vault Ready
                  </span>
                </div>
              </div>

              {/* MAIN CONTENT PANE (ALL 5 TABS WORKING) */}
              <section className="work-surface" aria-label={`${TAB_TITLES[deskNav]} view`}>
                <div className="work-file-bar">
                  <button
                    type="button"
                    className="ws-mobile-source-btn"
                    onClick={() => setSourceDrawerOpen((v) => !v)}
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{sourceDrawerOpen ? 'Hide source' : 'View source'}</span>
                  </button>
                </div>

                {/* TAB 1: ASSISTANT */}
                {deskNav === 'assistant' && (
                  <div className="ws-pane">
                    <div className="ws-head">
                      <div>
                        <span className="ws-kicker">Assistant</span>
                        <h3>{activeDoc.sectionHeading}</h3>
                      </div>
                      <div className="ws-scenario-pills">
                        {PREVIEW_DOCUMENTS.map((doc, idx) => (
                          <button
                            key={doc.id}
                            type="button"
                            className={`ws-mini-pill ${selectedFile === idx ? 'is-active' : ''}`}
                            onClick={() => {
                              setSelectedFile(idx);
                              setEditMode(false);
                            }}
                          >
                            {doc.type}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="ws-thread">
                      <div className="ws-user-msg">
                        <span className="ws-speaker">You</span>
                        <p>{activeDoc.prompt}</p>
                      </div>

                      <div className="ws-ai-msg">
                        <div className="ws-ai-head">
                          <img
                            src="/assets/logo.png"
                            alt=""
                            width={18}
                            height={18}
                            className="ws-ai-glyph"
                          />
                          <strong>GhostBrain</strong>
                          <span>Local citation · &lt;20 ms</span>
                        </div>
                        <p>
                          {activeDoc.answerLead}
                          <strong>{activeDoc.answerHighlight}</strong>
                          {activeDoc.answerTail}
                        </p>
                        <button
                          type="button"
                          className="ws-cite-chip"
                          onClick={() => {
                            setEditMode(false);
                            setSourceDrawerOpen(true);
                          }}
                        >
                          <span>{activeDoc.citationLabel}</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="ws-quick-bar">
                      <span>Switch question:</span>
                      <div className="ws-quick-pills">
                        {PREVIEW_DOCUMENTS.map((doc, idx) => (
                          <button
                            key={doc.id}
                            type="button"
                            className={`ws-chip-btn ${selectedFile === idx ? 'is-active' : ''}`}
                            onClick={() => {
                              setSelectedFile(idx);
                              setEditMode(false);
                            }}
                          >
                            {doc.pillLabel}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: KNOWLEDGE */}
                {deskNav === 'knowledge' && (
                  <div className="ws-pane">
                    <div className="ws-head">
                      <div>
                        <span className="ws-kicker">Knowledge</span>
                        <h3>Watched folder (3 files)</h3>
                      </div>
                      <span className="ws-badge-ok">100% Indexed</span>
                    </div>

                    <label htmlFor="ws-knowledge-filter" className="sr-only">
                      Filter indexed files
                    </label>
                    <div className="ws-search-wrap">
                      <Search className="w-4 h-4 text-[#48564B]" aria-hidden="true" />
                      <input
                        id="ws-knowledge-filter"
                        type="text"
                        value={knowledgeFilter}
                        onChange={(e) => setKnowledgeFilter(e.target.value)}
                        placeholder="Filter by file name, folder, or type..."
                        className="ws-search-input"
                      />
                    </div>

                    <div className="ws-file-table">
                      {filteredDocs.length > 0 ? (
                        filteredDocs.map(({ doc, idx }) => (
                          <button
                            key={doc.id}
                            type="button"
                            className={`ws-file-row ${selectedFile === idx ? 'is-active' : ''}`}
                            onClick={() => {
                              setSelectedFile(idx);
                              setEditMode(false);
                              setSourceDrawerOpen(true);
                            }}
                          >
                            <div className="ws-file-row-left">
                              <FileText className="w-4 h-4 text-[#1F5436]" aria-hidden="true" />
                              <div>
                                <strong>{doc.name}</strong>
                                <small>
                                  {doc.folder} · {doc.modified}
                                </small>
                              </div>
                            </div>
                            <div className="ws-file-row-right">
                              <span className="ws-type-badge">{doc.type}</span>
                              <span>{doc.size}</span>
                            </div>
                          </button>
                        ))
                      ) : (
                        <div className="ws-empty-row">
                          No files match &ldquo;{knowledgeFilter}&rdquo;.{' '}
                          <button
                            type="button"
                            onClick={() => setKnowledgeFilter('')}
                            className="ws-inline-link"
                          >
                            Reset filter
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 3: ACTIVITY */}
                {deskNav === 'activity' && (
                  <div className="ws-pane">
                    <div className="ws-head">
                      <div>
                        <span className="ws-kicker">Activity &amp; Memory</span>
                        <h3>{activeHw.engineName}</h3>
                      </div>
                      <span className="ws-badge-ok">{activeHw.modeTag}</span>
                    </div>

                    <div className="ws-ram-pills" role="group" aria-label="Simulate system RAM">
                      {HARDWARE_PROFILES.map((hw, idx) => (
                        <button
                          key={hw.id}
                          type="button"
                          aria-pressed={ramIdx === idx}
                          className={`ws-chip-btn ${ramIdx === idx ? 'is-active' : ''}`}
                          onClick={() => setRamIdx(idx)}
                        >
                          {hw.ramGb} GB RAM
                        </button>
                      ))}
                    </div>

                    <div className="ws-mem-card">
                      <div className="ws-mem-top">
                        <span>Memory Budget ({activeHw.ramGb} GB Total)</span>
                        <strong>2,048 MB OS Reserve Locked</strong>
                      </div>
                      <div className="ws-mem-bar">
                        <span style={{ width: `${osReservePct}%` }} className="seg-os" />
                        <span style={{ width: `${enginePct}%` }} className="seg-gb" />
                        <span style={{ width: `${headroomPct}%` }} className="seg-free" />
                      </div>
                      <div className="ws-mem-legend">
                        <span>OS Floor: {activeHw.osReserveMb} MB</span>
                        <span>GhostBrain: ~{activeHw.engineFootprintMb} MB</span>
                        <span>Free: {headroomPct}%</span>
                      </div>
                    </div>

                    <div className="ws-event-list">
                      <div className="ws-event-row">
                        <Check className="w-4 h-4 text-[#1F5436]" aria-hidden="true" />
                        <span>Local hybrid search completed in 14 ms</span>
                        <small>Offline</small>
                      </div>
                      <div className="ws-event-row">
                        <Check className="w-4 h-4 text-[#1F5436]" aria-hidden="true" />
                        <span>3 documents indexed inside sandboxed folder</span>
                        <small>0 bytes uploaded</small>
                      </div>
                      <div className="ws-event-row">
                        <HardDrive className="w-4 h-4 text-[#1F5436]" aria-hidden="true" />
                        <span>Worker thread isolated from desktop UI</span>
                        <small>{activeHw.speed}</small>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 4: DEVICES */}
                {deskNav === 'devices' && (
                  <div className="ws-pane">
                    <div className="ws-head">
                      <div>
                        <span className="ws-kicker">Connected Devices</span>
                        <h3>Mobile Companion</h3>
                      </div>
                      <span className={`ws-badge-ok ${pairingSimulated ? 'is-paired' : ''}`}>
                        {pairingSimulated ? 'Pairing Ready' : 'Not Paired'}
                      </span>
                    </div>

                    <div className="ws-device-card">
                      <div className="ws-device-icon">
                        <Phone className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div className="ws-device-copy">
                        <strong>Desktop-initiated encrypted pairing</strong>
                        <p>
                          Your phone never stores indexed files. Sever the session from this screen and the encrypted tunnel closes immediately.
                        </p>
                      </div>
                    </div>

                    <div className="ws-event-list">
                      <div className="ws-event-row">
                        <ShieldCheck className="w-4 h-4 text-[#1F5436]" aria-hidden="true" />
                        <span>End-to-end encrypted message relay</span>
                        <small>Active</small>
                      </div>
                      <div className="ws-event-row">
                        <Lock className="w-4 h-4 text-[#1F5436]" aria-hidden="true" />
                        <span>Relay server sees only locked packets</span>
                        <small>Zero-knowledge</small>
                      </div>
                    </div>

                    <div className="ws-device-actions">
                      <button
                        type="button"
                        className="ws-action-primary"
                        onClick={() => setPairingSimulated((v) => !v)}
                      >
                        {pairingSimulated ? 'Cancel Pairing Session' : 'Create Pairing Code'}
                      </button>
                      <a
                        href="/remote"
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate('/remote');
                        }}
                        className="ws-action-secondary"
                      >
                        <span>Open /remote</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                )}

                {/* TAB 5: SETTINGS */}
                {deskNav === 'settings' && (
                  <div className="ws-pane">
                    <div className="ws-head">
                      <div>
                        <span className="ws-kicker">Settings</span>
                        <h3>Workspace Controls</h3>
                      </div>
                      <div className="ws-scenario-pills">
                        {(
                          [
                            { id: 'general', label: 'General' },
                            { id: 'indexing', label: 'Indexing' },
                            { id: 'license', label: 'License' },
                          ] as const
                        ).map((sub) => (
                          <button
                            key={sub.id}
                            type="button"
                            className={`ws-mini-pill ${settingsTab === sub.id ? 'is-active' : ''}`}
                            onClick={() => setSettingsTab(sub.id)}
                          >
                            {sub.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {settingsTab === 'general' && (
                      <div className="ws-settings-list">
                        <div className="ws-setting-row">
                          <div>
                            <strong>Strict Air-Gap Lock</strong>
                            <small>Block all outbound network calls during search and chat</small>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={airGapEnabled}
                            aria-label="Toggle Strict Air-Gap Lock"
                            className={`ws-switch ${airGapEnabled ? 'is-on' : ''}`}
                            onClick={() => setAirGapEnabled((v) => !v)}
                          />
                        </div>
                        <div className="ws-setting-row">
                          <div>
                            <strong>Automatic .bak Backups</strong>
                            <small>Snapshot original .docx and .xlsx files before saving edits</small>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={autoBackupEnabled}
                            aria-label="Toggle automatic backup snapshots"
                            className={`ws-switch ${autoBackupEnabled ? 'is-on' : ''}`}
                            onClick={() => setAutoBackupEnabled((v) => !v)}
                          />
                        </div>
                        <div className="ws-setting-row">
                          <div>
                            <strong>DirectML GPU Acceleration</strong>
                            <small>Use compatible graphics hardware when available</small>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={gpuAccelEnabled}
                            aria-label="Toggle GPU acceleration"
                            className={`ws-switch ${gpuAccelEnabled ? 'is-on' : ''}`}
                            onClick={() => setGpuAccelEnabled((v) => !v)}
                          />
                        </div>
                      </div>
                    )}

                    {settingsTab === 'indexing' && (
                      <div className="ws-settings-list">
                        <div className="ws-setting-row">
                          <div>
                            <strong>Watched Folder</strong>
                            <small>C:\Users\Workspace\Documents\Contracts</small>
                          </div>
                          <span className="ws-type-badge">3 Files</span>
                        </div>
                        <div className="ws-setting-row">
                          <div>
                            <strong>Supported File Types</strong>
                            <small>PDF, Word (.docx), Excel (.xlsx), Markdown, TXT</small>
                          </div>
                          <span className="ws-type-badge">Local Only</span>
                        </div>
                      </div>
                    )}

                    {settingsTab === 'license' && (
                      <div className="ws-settings-list">
                        <div className="ws-setting-row">
                          <div>
                            <strong>Current Plan: Free Starter</strong>
                            <small>1 watched folder · Unlimited local search · $0 forever</small>
                          </div>
                          <span className="ws-badge-ok">Active</span>
                        </div>
                        <div className="ws-setting-row">
                          <div>
                            <strong>Offline License Activation</strong>
                            <small>Works 100% offline — paste your key with zero phone-home</small>
                          </div>
                          <a
                            href="/claim"
                            onClick={(e) => {
                              e.preventDefault();
                              onNavigate('/claim');
                            }}
                            className="ws-inline-link"
                          >
                            Claim key &rarr;
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* RIGHT KNOWLEDGE INSPECTOR RAIL */}
              <aside className="knowledge-rail" id="work-knowledge" aria-label="Source inspector">
                <div className="knowledge-head">
                  <div>
                    <h2>Source Inspector</h2>
                    <p>Click any file to view or edit</p>
                  </div>
                  <button
                    type="button"
                    className="rail-close"
                    aria-label="Close source panel"
                    onClick={() => setSourceDrawerOpen(false)}
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="file-list">
                  {PREVIEW_DOCUMENTS.map((doc, idx) => (
                    <button
                      key={doc.id}
                      type="button"
                      className="file-item"
                      aria-pressed={selectedFile === idx}
                      onClick={() => {
                        setSelectedFile(idx);
                        setEditMode(false);
                      }}
                    >
                      <FileText className="ico" aria-hidden="true" />
                      <span>
                        <strong>{doc.name}</strong>
                        <small>
                          {doc.type} · {doc.sectionLabel}
                        </small>
                      </span>
                      <ArrowRight className="ico" aria-hidden="true" />
                    </button>
                  ))}
                </div>

                <article className="file-preview">
                  <header>
                    <span className="file-section">{activeDoc.sectionLabel}</span>
                    <h3>{activeDoc.sectionHeading}</h3>
                  </header>

                  <div className="file-tools" aria-label="Document view mode">
                    <button
                      type="button"
                      aria-pressed={!editMode}
                      onClick={() => setEditMode(false)}
                    >
                      View
                    </button>
                    <button
                      type="button"
                      aria-pressed={editMode}
                      onClick={() => setEditMode(true)}
                    >
                      Edit draft
                    </button>
                  </div>

                  {editMode ? (
                    <form className="sample-editor" onSubmit={handleSaveDraft}>
                      <label htmlFor="ws-draft-editor">Edit passage</label>
                      <textarea
                        id="ws-draft-editor"
                        rows={4}
                        value={drafts[selectedFile] ?? activeDoc.draftText}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [selectedFile]: e.target.value,
                          }))
                        }
                      />
                      <p>In GhostBrain Desktop, saving creates a .bak copy first.</p>
                      <div className="btns">
                        <button className="ws-action-primary" type="submit">
                          Save draft
                        </button>
                        <button
                          className="ws-action-secondary"
                          type="button"
                          onClick={() => setEditMode(false)}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className="preview-copy">
                        {activeDoc.excerptBefore}
                        <mark>{activeDoc.excerptHighlight}</mark>
                        {activeDoc.excerptAfter}
                      </div>
                      <div className="file-foot" role="status">
                        {savedNotice
                          ? 'Draft saved locally (.bak backup ready).'
                          : `Verified local excerpt · ${activeDoc.size}`}
                      </div>
                    </>
                  )}
                </article>
              </aside>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
       * 3. WORKFLOW SECTION (#workflow)
       * ===================================================================== */}
      <section id="workflow" className="landscape-workflow">
        <div className="wrap workflow-grid">
          <div>
            <span className="section-kicker">Workflow</span>
            <h2>Instant recall. Invisible footprint.</h2>
            <p className="workflow-intro">
              Point GhostBrain at a local folder once. It indexes contracts, reports, and spreadsheets directly on your PC — no uploads, no accounts, no cloud latency.
            </p>

            <div>
              <details open>
                <summary>1. Choose your local directory</summary>
                <p>
                  Add any folder of contracts, research PDFs, or spreadsheets inside Knowledge. GhostBrain never scans outside the folders you approve.
                </p>
              </details>
              <details>
                <summary>2. Verify every cited passage</summary>
                <p>
                  Every answer links straight to the exact section or spreadsheet row beside your chat so you never have to trust a guess.
                </p>
              </details>
              <details>
                <summary>3. Optional encrypted mobile access</summary>
                <p>
                  Scan a QR code from Devices to query your desktop securely from your phone. Close the session and zero data lingers on mobile.
                </p>
                <a
                  href="/remote"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/remote');
                  }}
                >
                  Open mobile companion &rarr;
                </a>
              </details>
            </div>
          </div>

          <div className="archive-file">
            <div className="archive-excerpt">
              <span>
                <FileText className="ico" aria-hidden="true" />
                Studio_Agreement.docx
              </span>
              <h3>Confidentiality</h3>
              <p>
                Both parties agree to keep project documentation and proprietary materials confidential for{' '}
                <mark>three (3) years from the effective date</mark>. Processed 100% offline.
              </p>
              <small>Section 8.1 · Local file · Zero cloud calls</small>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
       * 4. HARDWARE SECTION (#hardware)
       * ===================================================================== */}
      <section className="public-segment hardware-section" id="hardware">
        <div className="wrap segment-grid">
          <div>
            <span className="section-kicker">Hardware</span>
            <h2>Built for the PC you already own.</h2>
            <p>
              GhostBrain profiles your system RAM at launch and keeps a dedicated 2,048 MB floor reserved for Windows and your daily apps.
            </p>
            <a
              href="/hardware"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/hardware');
              }}
            >
              Explore RAM calculator &rarr;
            </a>
          </div>

          <dl className="capability-list">
            <div>
              <dt>Instant Local Search (&lt; 20 ms)</dt>
              <dd>
                Pinpoint exact phrases and related passages across messy folders without needing a heavy model loaded or an internet connection.
              </dd>
            </div>
            <div>
              <dt>CPU-First + Optional GPU Boost</dt>
              <dd>
                Runs quietly on everyday 8 GB and 16 GB laptops. On supported GPUs, DirectML acceleration boosts reply speed past 100 tokens/sec.
              </dd>
            </div>
            <div>
              <dt>Strict 2 GB OS Safety Floor</dt>
              <dd>
                Automatic memory caps keep Excel, your browser, and meetings smooth while heavy indexing runs safely in a background worker.
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* =====================================================================
       * 5. SECURITY SECTION (#security)
       * ===================================================================== */}
      <section className="public-segment security-section" id="security">
        <div className="wrap segment-grid">
          <div>
            <span className="section-kicker">Security</span>
            <h2>Zero telemetry. Total sovereignty.</h2>
            <p>
              Designed for legal, medical, and personal archives where sensitive files simply cannot leave the building.
            </p>
            <a
              href="/security"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/security');
              }}
            >
              Read security architecture &rarr;
            </a>
          </div>

          <div className="security-steps">
            <div>
              <FolderLock className="ico" aria-hidden="true" />
              <div>
                <b>Local Folder Sandbox</b>
                <p>
                  Contracts, financial plans, and clinical records stay strictly inside the directories you choose on your local drive.
                </p>
              </div>
            </div>
            <div>
              <KeyRound className="ico" aria-hidden="true" />
              <div>
                <b>Offline License Keys</b>
                <p>
                  Works 100% offline — instant license key, zero phone-home, zero always-online accounts tracking how you work.
                </p>
              </div>
            </div>
            <div>
              <Phone className="ico" aria-hidden="true" />
              <div>
                <b>Encrypted Mobile Relay</b>
                <p>
                  Optional phone access uses end-to-end encrypted packets initiated from your desktop. The relay only forwards ciphertext.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
       * 6. MOBILE COMPANION SECTION (#companion)
       * ===================================================================== */}
      <section className="public-segment companion-section" id="companion">
        <div className="wrap segment-grid">
          <div>
            <span className="section-kicker">Mobile Companion</span>
            <h2>Mobile access. Desktop fortress.</h2>
            <p>
              Query your PC files securely while away from your desk. When you disconnect, zero document copies remain on your phone.
            </p>
            <a
              href="/remote"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/remote');
              }}
              className="btn primary"
            >
              <span>Open Remote Companion</span>
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>

          <div className="companion-preview">
            <img
              loading="lazy"
              width={390}
              height={800}
              src="/assets/screens/remote-chat.png"
              alt="GhostBrain mobile companion chat with source citation card"
            />
            <img
              loading="lazy"
              width={390}
              height={800}
              src="/assets/screens/remote-source.png"
              alt="GhostBrain mobile companion highlighted source passage"
            />
          </div>
        </div>
      </section>

      {/* =====================================================================
       * 7. PRICING SECTION (#pricing) — DIRECT ENV CHECKOUT + /CLAIM HANDOFF
       * ===================================================================== */}
      <section className="public-segment price-section" id="pricing">
        <div className="wrap">
          <div className="section-lead">
            <span className="section-kicker">Pricing</span>
            <h2>Simple, honest licensing.</h2>
            <p>
              Start free forever with 1 watched folder and unlimited local search. Upgrade only when you need more.
            </p>
          </div>

          <div className="plans">
            {PRICING_TIERS.map((tier) => {
              const checkoutUrl = tier.checkoutKey
                ? CHECKOUT_URLS[tier.checkoutKey]
                : '';

              return (
                <article
                  key={tier.id}
                  className={`plan ${tier.featured ? 'lead' : ''}`}
                >
                  <span className="tag tint">{tier.badge}</span>
                  <h3>{tier.name}</h3>
                  <p>{tier.tagline}</p>
                  <div className="price">
                    {tier.price} <small>{tier.period}</small>
                  </div>
                  <ul>
                    {tier.features.map((feat) => (
                      <li key={feat}>
                        <Check className="ico" aria-hidden="true" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  {tier.id === 'FREE_STARTER' ? (
                    <a
                      href={R2_INSTALLER_URL}
                      download={R2_INSTALLER_FILENAME}
                      className="btn"
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                      <span>{tier.ctaLabel}</span>
                    </a>
                  ) : checkoutUrl ? (
                    <a
                      href={checkoutUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`btn ${tier.featured ? 'primary' : ''}`}
                    >
                      <span>{tier.ctaLabel}</span>
                      <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      className={`btn ${tier.featured ? 'primary' : ''}`}
                      onClick={() => setCheckoutNotice(tier.name)}
                    >
                      <span>{tier.ctaLabel}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </article>
              );
            })}
          </div>

          {checkoutNotice && (
            <div role="status" className="gb-checkout-notice">
              <div className="gb-checkout-notice-body">
                <KeyRound
                  className="w-5 h-5 text-[#86CFA0] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <strong>Direct checkout for {checkoutNotice} is opening shortly.</strong>
                  <p>
                    Use Free Starter today on Windows (1 watched folder · Unlimited local search · $0 forever), or retrieve an existing purchase right away.
                  </p>
                  <div className="gb-checkout-notice-actions">
                    <a
                      href={R2_INSTALLER_URL}
                      download={R2_INSTALLER_FILENAME}
                      className="btn primary"
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                      <span>Download Free Starter</span>
                    </a>
                    <a
                      href="/claim"
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate('/claim');
                      }}
                      className="btn"
                    >
                      <span>Already purchased? Claim your key &rarr;</span>
                    </a>
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="gb-notice-dismiss"
                aria-label="Dismiss checkout notice"
                onClick={() => setCheckoutNotice(null)}
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          <p className="price-note">
            Works 100% offline — instant license key, zero phone-home ·{' '}
            <a
              href="/claim"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/claim');
              }}
            >
              Already purchased? Claim your key &rarr;
            </a>{' '}
            ·{' '}
            <a
              href="/refunds"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/refunds');
              }}
            >
              14-day refund guarantee
            </a>
          </p>

          {/* Concise Buyer FAQ */}
          <div className="gb-faq-grid" aria-label="Frequently asked questions">
            <h3 className="gb-faq-title">Common questions</h3>
            <div className="gb-faq-list">
              {FAQ_ITEMS.map((item) => (
                <details key={item.question}>
                  <summary>{item.question}</summary>
                  <p>{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
       * 8. DOWNLOAD SECTION (#download)
       * ===================================================================== */}
      <section className="public-segment download-section" id="download">
        <div className="wrap">
          <div className="section-lead mb-6">
            <span className="section-kicker">Windows Download · v{R2_INSTALLER_VERSION}</span>
            <h2>Offline deployment in minutes.</h2>
            <p>
              Free Starter includes 1 watched folder, unlimited local search, and cited answers for $0 forever.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {PLATFORM_DOWNLOADS.map((platform) => (
              <div
                key={platform.id}
                className={`p-6 md:p-8 rounded-xl border flex flex-col justify-between ${
                  platform.status === 'available'
                    ? 'border-[#4D7759] bg-[#19271E]'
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
                        ? `v${R2_INSTALLER_VERSION}`
                        : 'Coming Soon'}
                    </span>
                  </div>

                  <div className="mt-3 font-mono text-xs text-[#BCC8BC]">
                    Architecture: {platform.architecture}
                  </div>

                  {platform.status === 'available' ? (
                    <div className="mt-4 space-y-2">
                      <p className="text-sm text-[#DCE5DD] leading-relaxed">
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

                <div className="mt-8 pt-4 border-t border-[#385240]">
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
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#BCC8BC] mb-1">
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

          <div className="mt-6 p-4 rounded-xl border border-[#385240] bg-[#131C16] flex items-start gap-3">
            <ShieldAlert
              className="w-4 h-4 text-[#86CFA0] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="text-xs text-[#BCC8BC] leading-relaxed m-0">
              <strong className="text-[#F5F2EB]">Windows SmartScreen tip:</strong>{' '}
              If Windows shows &ldquo;Windows protected your PC&rdquo; on first run, click{' '}
              <strong className="text-[#F5F2EB]">More info &rarr; Run anyway</strong>. Full verification instructions live on the{' '}
              <a
                href="/download"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/download');
                }}
                className="gb-link-sage"
              >
                Download page
              </a>
              .
            </p>
          </div>
        </div>
      </section>

      {/* =====================================================================
       * 9. QUICKSTART SECTION (#quickstart)
       * ===================================================================== */}
      <section className="public-segment start-section" id="quickstart">
        <div className="wrap segment-grid">
          <div>
            <span className="section-kicker">Quickstart</span>
            <h2>Ask your first question.</h2>
            <p>Start with one folder you already know.</p>
            <a
              href="/quickstart"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/quickstart');
              }}
              className="btn"
            >
              <span>Read quickstart guide</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>
          <ol className="start-list">
            <li>
              <b>Install and open GhostBrain</b>
              <p>Run the Windows installer — no admin rights or account required.</p>
            </li>
            <li>
              <b>Add a local folder</b>
              <p>GhostBrain indexes your files locally in seconds with zero uploads.</p>
            </li>
            <li>
              <b>Click any citation</b>
              <p>Open the exact highlighted passage beside your answer every time.</p>
            </li>
          </ol>
        </div>
      </section>

      {/* =====================================================================
       * 10. POLICIES SECTION — REAL CLICKABLE LEGAL LINKS
       * ===================================================================== */}
      <section
        className="public-segment policy-section"
        aria-labelledby="policies-title"
      >
        <div className="wrap">
          <div className="section-lead policy-lead">
            <h2 id="policies-title">Policies</h2>
            <p>Clear terms governing desktop privacy, offline licensing, and refunds.</p>
          </div>

          <div className="policies">
            <a
              href="/privacy"
              id="privacy"
              className="policy-card"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/privacy');
              }}
            >
              <div className="policy-card-head">
                <h3>Privacy Policy</h3>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </div>
              <p>
                Zero document uploads, local processing guarantees, and billing privacy.
              </p>
            </a>

            <a
              href="/terms"
              id="terms"
              className="policy-card"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/terms');
              }}
            >
              <div className="policy-card-head">
                <h3>Terms of Service</h3>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </div>
              <p>
                Software license scope, local data ownership, and billing terms.
              </p>
            </a>

            <a
              href="/refunds"
              id="refunds"
              className="policy-card"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/refunds');
              }}
            >
              <div className="policy-card-head">
                <h3>14-Day Refunds</h3>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </div>
              <p>
                No-questions-asked refund window, cancellations, and order support.
              </p>
            </a>
          </div>
        </div>
      </section>
    </>
  );
};
