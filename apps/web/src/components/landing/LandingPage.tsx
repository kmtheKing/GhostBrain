import React, { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  Download,
  FileText,
  KeyRound,
  Lock,
  Menu,
  RotateCcw,
  Shield,
  ShieldCheck,
  Unplug,
  Wifi,
  X,
} from 'lucide-react';
import {
  CHECKOUT_URLS,
  HARDWARE_PROFILES,
  PREVIEW_DOCUMENTS,
  R2_INSTALLER_FILENAME,
  R2_INSTALLER_SIZE_MB,
  R2_INSTALLER_URL,
  R2_INSTALLER_VERSION,
  ROUTE_META,
  SiteRoute,
} from './siteData';

gsap.registerPlugin(ScrollTrigger);

export interface LayoutProps {
  currentRoute: SiteRoute;
  onNavigate: (route: SiteRoute | string) => void;
  onEnterRemote: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { label: 'Workbench', href: '/#workbench', matchRoute: null },
  { label: 'Engine', href: '/#engine', matchRoute: null },
  { label: 'Pricing', href: '/#pricing', matchRoute: null },
  { label: 'Remote', href: '/remote', matchRoute: '/remote' as SiteRoute },
] as const;

const EDITORIAL_PLANS = [
  {
    id: 'FREE_STARTER',
    name: 'Free Starter',
    badge: 'Forever Free',
    price: '$0',
    period: '/ forever',
    tagline: 'Try GhostBrain on one folder with zero account needed.',
    ctaLabel: 'Download Free',
    features: [
      '1 watched folder',
      'Unlimited local search',
      'Cited answers from your files',
      '100% offline · zero telemetry',
    ],
  },
  {
    id: 'PERSONAL',
    name: 'Personal Pro',
    badge: 'Most Popular',
    featured: true,
    price: '$49',
    period: '/ year',
    tagline: 'For everyday professionals working across multiple folders.',
    ctaLabel: 'Get Personal Pro',
    checkoutKey: 'personal' as const,
    features: [
      'Unlimited watched folders & drives',
      'Safe .docx & .xlsx edits (.bak backups)',
      'All hardware performance tiers',
      'Works 100% offline — zero phone-home',
    ],
  },
  {
    id: 'CLINIC',
    name: 'Clinic Air-Gap',
    badge: 'Air-Gap Enforced',
    price: '$199',
    period: '/ year',
    tagline: 'Strict offline isolation for clinics, law firms, and labs.',
    ctaLabel: 'Get Clinic License',
    checkoutKey: 'clinic' as const,
    features: [
      'Hard Air-Gap Lock (network disabled)',
      'AES-256 encrypted local database',
      'Tamper-evident local activity logs',
      'Works 100% offline — zero phone-home',
    ],
  },
] as const;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/* =========================================================================
 * MAGNETIC CURSOR-PULL DOWNLOAD ANCHOR (Direct same-tab .exe download)
 * ========================================================================= */
const MagneticDownloadLink: React.FC<{
  className?: string;
  children: React.ReactNode;
}> = ({ className = 'ed-cream-btn', children }) => {
  const ref = useRef<HTMLAnchorElement | null>(null);

  const handleMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    const el = ref.current;
    if (!el || prefersReducedMotion() || e.pointerType === 'touch') return;
    const rect = el.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    const x = Math.max(-10, Math.min(10, dx * 0.2));
    const y = Math.max(-7, Math.min(7, dy * 0.22));
    gsap.to(el, { x, y, duration: 0.3, ease: 'power3.out', overwrite: 'auto' });
  };

  const handleLeave = () => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    gsap.to(el, { x: 0, y: 0, duration: 0.55, ease: 'power3.out', overwrite: 'auto' });
  };

  return (
    <a
      ref={ref}
      href={R2_INSTALLER_URL}
      download={R2_INSTALLER_FILENAME}
      className={className}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
    >
      {children}
    </a>
  );
};

export const SiteHeader: React.FC<{
  currentRoute: SiteRoute;
  onNavigate: (route: SiteRoute | string) => void;
  onEnterRemote: () => void;
}> = ({ currentRoute, onNavigate, onEnterRemote }) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);
  const firstLinkRef = useRef<HTMLAnchorElement | null>(null);
  const isHome = currentRoute === '/';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const id = window.setTimeout(() => firstLinkRef.current?.focus(), 20);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        menuBtnRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.clearTimeout(id);
      window.removeEventListener('keydown', onKey);
    };
  }, [drawerOpen]);

  const handleNav = (e: React.MouseEvent, href: string) => {
    e.preventDefault();
    setDrawerOpen(false);
    if (href === '/remote') {
      onEnterRemote();
      return;
    }
    onNavigate(href);
  };

  return (
    <>
      <header
        className={`ed-header ${isHome ? 'is-overlay' : 'is-solid'} ${
          scrolled ? 'is-scrolled' : ''
        }`}
      >
        <div className="wrap ed-header-inner">
          <a
            href="/"
            className="site-brand"
            aria-label="GhostBrain Home"
            onClick={(e) => handleNav(e, '/')}
          >
            <img
              src="/assets/logo.png"
              alt=""
              width={28}
              height={28}
              className="ed-brand-glyph"
            />
            <span>GhostBrain</span>
          </a>

          <nav className="ed-header-nav" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.label}
                href={item.href}
                aria-current={item.matchRoute === currentRoute ? 'page' : undefined}
                onClick={(e) => handleNav(e, item.href)}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="ed-header-actions">
            <a
              href={R2_INSTALLER_URL}
              download={R2_INSTALLER_FILENAME}
              className="ed-header-cta"
            >
              <span>Download</span>
            </a>

            <button
              ref={menuBtnRef}
              type="button"
              className="ed-menu-toggle"
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              aria-controls="mobile-nav-drawer"
              onClick={() => setDrawerOpen((v) => !v)}
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {drawerOpen && (
        <div
          className="ed-drawer-backdrop"
          onClick={() => {
            setDrawerOpen(false);
            menuBtnRef.current?.focus();
          }}
        >
          <div
            id="mobile-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            className="ed-mobile-drawer"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ed-mobile-drawer-head">
              <span className="site-brand">
                <img
                  src="/assets/logo.png"
                  alt=""
                  width={26}
                  height={26}
                  className="ed-brand-glyph"
                />
                <span>GhostBrain</span>
              </span>
              <button
                type="button"
                className="ed-menu-close"
                aria-label="Close navigation menu"
                onClick={() => {
                  setDrawerOpen(false);
                  menuBtnRef.current?.focus();
                }}
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <nav className="ed-mobile-drawer-nav" aria-label="Mobile site links">
              {NAV_ITEMS.map((item, idx) => (
                <a
                  key={item.label}
                  ref={idx === 0 ? firstLinkRef : undefined}
                  href={item.href}
                  aria-current={item.matchRoute === currentRoute ? 'page' : undefined}
                  onClick={(e) => handleNav(e, item.href)}
                >
                  <span>{item.label}</span>
                  <ArrowRight className="w-4 h-4 opacity-70" aria-hidden="true" />
                </a>
              ))}
              <a href="/security" onClick={(e) => handleNav(e, '/security')}>
                <span>Security</span>
                <ArrowRight className="w-4 h-4 opacity-70" aria-hidden="true" />
              </a>
              <a href="/claim" onClick={(e) => handleNav(e, '/claim')}>
                <span>Claim Key</span>
                <ArrowRight className="w-4 h-4 opacity-70" aria-hidden="true" />
              </a>
            </nav>

            <div className="ed-mobile-drawer-foot">
              <a
                href={R2_INSTALLER_URL}
                download={R2_INSTALLER_FILENAME}
                className="ed-cream-btn w-full"
                onClick={() => setDrawerOpen(false)}
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Download for Windows</span>
              </a>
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
}> = ({ onNavigate }) => {
  const link = (href: string, label: string) => (
    <a
      key={href}
      href={href}
      onClick={(e) => {
        e.preventDefault();
        onNavigate(href);
      }}
    >
      {label}
    </a>
  );

  return (
    <footer className="ed-footer">
      <div className="wrap ed-footer-inner">
        <a
          href="/"
          className="ed-footer-logo"
          aria-label="GhostBrain Home"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
        >
          <img
            src="/assets/ghostbrain-horizontal-lockup.png"
            alt="GhostBrain"
            className="ed-lockup"
          />
        </a>

        <nav className="ed-footer-nav" aria-label="Footer navigation">
          {link('/hardware', 'Hardware')}
          {link('/security', 'Security')}
          {link('/download', 'Download')}
          {link('/quickstart', 'Quickstart')}
          {link('/claim', 'Claim Key')}
          {link('/privacy', 'Privacy')}
          {link('/terms', 'Terms')}
          {link('/refunds', 'Refunds')}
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
    if (descEl) descEl.setAttribute('content', meta.description);
  }, [currentRoute]);

  return (
    <div className="dark public-v4 min-h-screen flex flex-col">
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
  onNavigate: (route: SiteRoute | string) => void;
}> = ({ onNavigate }) => {
  const rootRef = useRef<HTMLDivElement | null>(null);

  // Interactive Workbench state
  const [docIdx, setDocIdx] = useState<number>(0);
  const [streamRunId, setStreamRunId] = useState<number>(1);
  const [streamCount, setStreamCount] = useState<number>(999);
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [sweepActive, setSweepActive] = useState<boolean>(true);
  const [citePulse, setCitePulse] = useState<boolean>(false);
  const [docMode, setDocMode] = useState<'read' | 'edit'>('read');
  const [drafts, setDrafts] = useState<Record<number, string>>(() =>
    PREVIEW_DOCUMENTS.reduce<Record<number, string>>((acc, item, i) => {
      acc[i] = item.draftText;
      return acc;
    }, {})
  );
  const [savedBackupAt, setSavedBackupAt] = useState<string | null>(null);

  // Engine & Air-Gap Lab state
  const [airGapLocked, setAirGapLocked] = useState<boolean>(true);
  const [pingBlockedCount, setPingBlockedCount] = useState<number>(0);
  const [pingFlash, setPingFlash] = useState<boolean>(false);
  const [ramIdx, setRamIdx] = useState<number>(2); // 16 GB default

  // Pricing inline notice
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);

  const doc = PREVIEW_DOCUMENTS[docIdx] ?? PREVIEW_DOCUMENTS[0];
  const hw = HARDWARE_PROFILES[ramIdx] ?? HARDWARE_PROFILES[2];

  const fullAnswerText = `${doc.answerLead}${doc.answerHighlight}${doc.answerTail}`;
  const answerWords = fullAnswerText.split(' ');
  const streamedText = isStreaming
    ? answerWords.slice(0, streamCount).join(' ')
    : fullAnswerText;

  const totalRamMb = hw.ramGb * 1024;
  const osReservePct = Math.round((hw.osReserveMb / totalRamMb) * 100);
  const enginePct = Math.max(9, Math.round((hw.engineFootprintMb / totalRamMb) * 100));
  const freePct = Math.max(0, 100 - osReservePct - enginePct);

  // GSAP ScrollTrigger choreography + Hero parallax + Staggered serif reveal
  useEffect(() => {
    const scope = rootRef.current;
    if (!scope || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      gsap.from('.hero-stagger', {
        y: 28,
        opacity: 0,
        duration: 0.85,
        stagger: 0.1,
        ease: 'power3.out',
        clearProps: 'transform',
      });

      gsap.to('.ed-hero-img', {
        yPercent: 18,
        scale: 1.08,
        ease: 'none',
        scrollTrigger: {
          trigger: '.ed-hero',
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      });

      gsap.utils.toArray<HTMLElement>('.gsap-reveal').forEach((el) => {
        gsap.from(el, {
          y: 30,
          opacity: 0,
          duration: 0.78,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: el,
            start: 'top 86%',
            once: true,
          },
        });
      });

      gsap.from('.gsap-plan-card', {
        y: 26,
        opacity: 0,
        duration: 0.72,
        stagger: 0.09,
        ease: 'power3.out',
        clearProps: 'transform',
        scrollTrigger: {
          trigger: '.ed-pricing-grid',
          start: 'top 84%',
          once: true,
        },
      });
    }, scope);

    return () => ctx.revert();
  }, []);

  // Token-by-token local streaming answer + animated crimson highlight sweep
  useEffect(() => {
    const targetDoc = PREVIEW_DOCUMENTS[docIdx] ?? PREVIEW_DOCUMENTS[0];
    const words = `${targetDoc.answerLead}${targetDoc.answerHighlight}${targetDoc.answerTail}`.split(
      ' '
    );

    if (prefersReducedMotion()) {
      setStreamCount(words.length);
      setIsStreaming(false);
      setSweepActive(true);
      return;
    }

    setStreamCount(0);
    setIsStreaming(true);
    setSweepActive(false);

    let count = 0;
    const timer = window.setInterval(() => {
      count += 1;
      setStreamCount(count);
      if (count >= Math.ceil(words.length * 0.65)) {
        setSweepActive(true);
      }
      if (count >= words.length) {
        window.clearInterval(timer);
        setIsStreaming(false);
        setSweepActive(true);
      }
    }, 30);

    return () => window.clearInterval(timer);
  }, [docIdx, streamRunId]);

  const handleSelectDoc = useCallback((idx: number) => {
    setDocIdx(idx);
    setDocMode('read');
    setSavedBackupAt(null);
    setStreamRunId((n) => n + 1);
  }, []);

  const handleReplay = () => {
    setDocMode('read');
    setStreamRunId((n) => n + 1);
  };

  const handleCitePulse = () => {
    setDocMode('read');
    setSweepActive(true);
    setCitePulse(false);
    window.requestAnimationFrame(() => {
      setCitePulse(true);
      window.setTimeout(() => setCitePulse(false), 900);
    });
  };

  const handleSaveDraft = (e: React.FormEvent) => {
    e.preventDefault();
    const stamp = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    setSavedBackupAt(stamp);
  };

  const handleSimulatePing = () => {
    setPingFlash(false);
    window.requestAnimationFrame(() => {
      setPingFlash(true);
      if (airGapLocked) {
        setPingBlockedCount((c) => c + 1);
      }
      window.setTimeout(() => setPingFlash(false), 750);
    });
  };

  return (
    <div ref={rootRef}>
      {/* =====================================================================
       * BAND 1 — FULL-BLEED DUSK HERO (PARALLAX + MAGNETIC CTA)
       * ===================================================================== */}
      <section className="ed-hero" id="home">
        <img
          src="/assets/archive-at-dusk.webp"
          alt=""
          className="ed-hero-img"
          fetchPriority="high"
        />

        <div className="wrap ed-hero-center">
          <div className="ed-hero-kicker hero-stagger">Private AI for Windows</div>

          <h1 className="ed-hero-h1 hero-stagger">
            Answers from
            <br />
            your <em>own</em> files.
          </h1>

          <p className="ed-hero-sub hero-stagger">
            Ask across your contracts, budgets, and policies offline — every answer sweeps straight to the cited passage.
          </p>

          <div className="hero-stagger">
            <MagneticDownloadLink className="ed-cream-btn ed-hero-cta">
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download for Windows</span>
            </MagneticDownloadLink>
          </div>

          <p className="ed-hero-meta hero-stagger">
            Windows 10/11 · Free · 100% Offline · v{R2_INSTALLER_VERSION}
          </p>
        </div>

        <a
          href="#workbench"
          className="ed-hero-scroll"
          onClick={(e) => {
            e.preventDefault();
            document
              .getElementById('workbench')
              ?.scrollIntoView({ behavior: 'smooth' });
          }}
        >
          <span>Enter the workbench</span>
          <ArrowDown className="w-4 h-4" aria-hidden="true" />
        </a>
      </section>

      {/* =====================================================================
       * BAND 2 — BRIGHT #F4F1EA WARM PAPER: INTERACTIVE DOCUMENT WORKBENCH
       * ===================================================================== */}
      <section className="ed-band-paper" id="workbench">
        <div className="ed-paper-grain" aria-hidden="true" />
        <div className="wrap ed-band-inner">
          <div className="ed-masthead gsap-reveal">
            <span className="ed-index">01 / Interactive Workbench</span>
            <h2>Watch every answer trace back to paper.</h2>
            <p>
              Pick a file to watch GhostBrain stream a local answer, sweep the cited passage in crimson, and test safe <code>.bak</code> editing.
            </p>
          </div>

          <div
            className="wb-tabs gsap-reveal"
            role="tablist"
            aria-label="Sample local files"
          >
            {PREVIEW_DOCUMENTS.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={docIdx === idx}
                className={`wb-tab ${docIdx === idx ? 'is-active' : ''}`}
                onClick={() => handleSelectDoc(idx)}
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{item.name}</span>
              </button>
            ))}
          </div>

          <div className="wb-shell gsap-reveal" role="tabpanel">
            <div className="wb-topbar">
              <div className="wb-topbar-left">
                <img
                  src="/assets/logo.png"
                  alt=""
                  width={18}
                  height={18}
                  className="wb-glyph"
                />
                <span>GhostBrain Local Workbench</span>
              </div>
              <div className="wb-topbar-right">
                <span className="wb-status-dot" aria-hidden="true" />
                <span>0 KB uploaded · On-device</span>
              </div>
            </div>

            <div className="wb-grid">
              {/* Left Pane: Token-by-Token Streaming Answer */}
              <div className="wb-left">
                <div className="wb-q-wrap">
                  <span className="wb-mini-label">Question</span>
                  <p className="wb-q">{doc.prompt}</p>
                </div>

                <div className="wb-a-wrap">
                  <div className="wb-a-head">
                    <strong>GhostBrain</strong>
                    <span className="wb-telemetry">
                      {isStreaming ? 'Streaming locally…' : '< 20 ms · Local'}
                    </span>
                    <button
                      type="button"
                      className="wb-replay"
                      onClick={handleReplay}
                      aria-label="Replay streaming answer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Replay</span>
                    </button>
                  </div>

                  <p className="wb-stream" aria-live="polite">
                    {streamedText}
                    {isStreaming && <span className="wb-caret" aria-hidden="true" />}
                  </p>

                  <button
                    type="button"
                    className={`wb-cite-btn ${!isStreaming ? 'is-ready' : ''}`}
                    onClick={handleCitePulse}
                  >
                    <span>[S1]</span>
                    <span>
                      {doc.name} · {doc.sectionLabel}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Right Pane: Highlight Sweep + Live Read / Edit Safely (.bak) */}
              <div className={`wb-right ${citePulse ? 'is-pulsing' : ''}`}>
                <div className="wb-doc-bar">
                  <span className="wb-doc-sec">{doc.sectionLabel}</span>

                  <div className="wb-mode-toggle" role="group" aria-label="Document mode">
                    <button
                      type="button"
                      aria-pressed={docMode === 'read'}
                      onClick={() => setDocMode('read')}
                    >
                      Read
                    </button>
                    <button
                      type="button"
                      aria-pressed={docMode === 'edit'}
                      onClick={() => {
                        setDocMode('edit');
                        setSavedBackupAt(null);
                      }}
                    >
                      Edit Safely (.bak)
                    </button>
                  </div>
                </div>

                {docMode === 'read' ? (
                  <div className="wb-sheet">
                    <h3>{doc.sectionHeading}</h3>
                    <blockquote>
                      {doc.excerptBefore}
                      <mark className={`wb-sweep ${sweepActive ? 'is-swept' : ''}`}>
                        {doc.excerptHighlight}
                      </mark>
                      {doc.excerptAfter}
                    </blockquote>
                    <div className="wb-sheet-foot">
                      <span>{doc.folder}</span>
                      <span>{doc.size}</span>
                    </div>
                  </div>
                ) : (
                  <form className="wb-editor" onSubmit={handleSaveDraft}>
                    <label htmlFor="wb-live-textarea">
                      Live excerpt — edit and save to create a <code>.bak</code> snapshot
                    </label>
                    <textarea
                      id="wb-live-textarea"
                      rows={5}
                      value={drafts[docIdx] ?? doc.draftText}
                      onChange={(e) => {
                        setSavedBackupAt(null);
                        setDrafts((prev) => ({ ...prev, [docIdx]: e.target.value }));
                      }}
                    />
                    <div className="wb-editor-actions">
                      <button type="submit" className="wb-save-btn">
                        Save Draft
                      </button>
                      <button
                        type="button"
                        className="wb-cancel-btn"
                        onClick={() => {
                          setDrafts((prev) => ({ ...prev, [docIdx]: doc.draftText }));
                          setSavedBackupAt(null);
                        }}
                      >
                        Reset
                      </button>
                    </div>
                    {savedBackupAt && (
                      <div role="status" className="wb-bak-badge">
                        <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          <strong>{doc.name}.bak</strong> backup created at {savedBackupAt}
                        </span>
                      </div>
                    )}
                    <p className="wb-editor-note">
                      Interactive preview — changes stay in your browser session.
                    </p>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
       * BAND 3 — #111412 OBSIDIAN: INTERACTIVE ENGINE & AIR-GAP LAB
       * ===================================================================== */}
      <section className="ed-band-obsidian" id="engine">
        <div className="wrap ed-band-inner">
          <div className="ed-masthead is-dark gsap-reveal">
            <span className="ed-index">02 / Engine &amp; Air-Gap Lab</span>
            <h2>Test the guarantees yourself.</h2>
            <p>
              Flip the physical Air-Gap Lock or slide your PC&apos;s memory to see exactly how GhostBrain protects your machine.
            </p>
          </div>

          <div className="lab-grid">
            {/* LEFT WIDGET: INTERACTIVE AIR-GAP KILL SWITCH */}
            <div className="lab-panel gsap-reveal">
              <div className="lab-panel-head">
                <div>
                  <span className="lab-label">Air-Gap Kill Switch</span>
                  <h3>{airGapLocked ? 'Cloud link severed' : 'Optional relay ready'}</h3>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={airGapLocked}
                  aria-label="Toggle Air-Gap Kill Switch"
                  className={`lab-switch ${airGapLocked ? 'is-on' : ''}`}
                  onClick={() => setAirGapLocked((v) => !v)}
                >
                  <span className="lab-switch-thumb" />
                </button>
              </div>

              {/* Animated SVG Physical Sever Diagram */}
              <div className={`lab-wire-box ${airGapLocked ? 'is-severed' : ''} ${pingFlash ? 'is-ping' : ''}`}>
                <svg
                  viewBox="0 0 420 112"
                  className="lab-wire-svg"
                  role="img"
                  aria-label={
                    airGapLocked
                      ? 'Connection between your PC and the external cloud is severed'
                      : 'Optional encrypted connection link between your PC and remote relay'
                  }
                >
                  {/* Left PC Node */}
                  <rect x="10" y="30" width="96" height="52" rx="10" className="svg-node-pc" />
                  <text x="58" y="54" textAnchor="middle" className="svg-txt-strong">YOUR PC</text>
                  <text x="58" y="70" textAnchor="middle" className="svg-txt-sub">Local Vault</text>

                  {/* Left half wire */}
                  <line
                    x1="106"
                    y1="56"
                    x2={airGapLocked ? 182 : 210}
                    y2="56"
                    className={`svg-wire-seg ${airGapLocked ? 'is-blocked' : 'is-live'}`}
                  />
                  {/* Right half wire */}
                  <line
                    x1={airGapLocked ? 238 : 210}
                    y1="56"
                    x2="314"
                    y2="56"
                    className={`svg-wire-seg ${airGapLocked ? 'is-dead' : 'is-live'}`}
                  />

                  {/* Center lock / sever gap */}
                  {airGapLocked ? (
                    <g className="svg-lock-group">
                      <circle cx="210" cy="56" r="21" className="svg-lock-halo" />
                      <line x1="192" y1="36" x2="228" y2="76" className="svg-shear-line" />
                      <rect x="200" y="52" width="20" height="15" rx="3" className="svg-lock-body" />
                      <path d="M204 52 v-5 a6 6 0 0 1 12 0 v5" className="svg-lock-shackle" />
                    </g>
                  ) : (
                    <circle cx="210" cy="56" r="7" className="svg-relay-dot" />
                  )}

                  {/* Ping pulse circle */}
                  {pingFlash && (
                    <circle
                      cx={airGapLocked ? 182 : 314}
                      cy="56"
                      r="16"
                      className="svg-ping-ring"
                    />
                  )}

                  {/* Right Cloud Node */}
                  <rect
                    x="314"
                    y="30"
                    width="96"
                    height="52"
                    rx="10"
                    className={`svg-node-cloud ${airGapLocked ? 'is-dim' : ''}`}
                  />
                  <text
                    x="362"
                    y="54"
                    textAnchor="middle"
                    className={`svg-txt-strong ${airGapLocked ? 'is-dim' : ''}`}
                  >
                    CLOUD
                  </text>
                  <text x="362" y="70" textAnchor="middle" className="svg-txt-sub">
                    {airGapLocked ? 'Unreachable' : 'Relay Only'}
                  </text>
                </svg>
              </div>

              <div className="lab-telemetry">
                <div className="lab-stat">
                  {airGapLocked ? (
                    <Unplug className="w-4 h-4 text-[#FF7A86]" aria-hidden="true" />
                  ) : (
                    <Wifi className="w-4 h-4 text-[#F4F1EA]" aria-hidden="true" />
                  )}
                  <strong>
                    {airGapLocked
                      ? '0 bytes outbound · Cloud Severed'
                      : 'Relay standby · Zero files uploaded'}
                  </strong>
                </div>

                <button
                  type="button"
                  className="lab-test-btn"
                  onClick={handleSimulatePing}
                >
                  {airGapLocked ? 'Test Blocked Ping' : 'Send Test Packet'}
                </button>
              </div>

              <p className="lab-footnote">
                {airGapLocked
                  ? pingBlockedCount > 0
                    ? `${pingBlockedCount} outbound attempt${pingBlockedCount > 1 ? 's' : ''} stopped at the local shield — 0 bytes left your PC.`
                    : 'Default Offline Mode keeps sockets disabled during search, chat, and document editing.'
                  : 'Flip Air-Gap Lock ON to sever all outbound sockets completely.'}
              </p>
            </div>

            {/* RIGHT WIDGET: INTERACTIVE PC RAM SLIDER */}
            <div className="lab-panel gsap-reveal">
              <div className="lab-panel-head">
                <div>
                  <span className="lab-label">PC Memory Auto-Tuner</span>
                  <h3>{hw.engineName}</h3>
                </div>
                <span className="lab-ram-pill">{hw.ramGb} GB RAM</span>
              </div>

              <div className="lab-slider-wrap">
                <label htmlFor="pc-ram-slider" className="sr-only">
                  Select your PC RAM size
                </label>
                <input
                  id="pc-ram-slider"
                  type="range"
                  min={0}
                  max={3}
                  step={1}
                  value={ramIdx}
                  onChange={(e) => setRamIdx(Number(e.target.value))}
                  className="lab-range"
                />
                <div className="lab-ticks" role="group" aria-label="RAM quick select">
                  {HARDWARE_PROFILES.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`lab-tick ${ramIdx === idx ? 'is-active' : ''}`}
                      onClick={() => setRamIdx(idx)}
                    >
                      {item.ramGb} GB
                    </button>
                  ))}
                </div>
              </div>

              {/* Animated Segmented Memory Bar */}
              <div className="lab-mem-box">
                <div className="lab-mem-meta">
                  <span>{hw.ramGb * 1024} MB Total System Memory</span>
                  <span>2,048 MB OS Floor Locked</span>
                </div>
                <div className="lab-mem-bar">
                  <span
                    className="mem-seg-os"
                    style={{ width: `${osReservePct}%` }}
                    title="OS Safety Reserve"
                  />
                  <span
                    className="mem-seg-gb"
                    style={{ width: `${enginePct}%` }}
                    title="GhostBrain Engine"
                  />
                  <span
                    className="mem-seg-free"
                    style={{ width: `${freePct}%` }}
                    title="Free for your apps"
                  />
                </div>
                <div className="lab-mem-legend">
                  <span>
                    <i className="dot-os" /> OS Reserve ({osReservePct}%)
                  </span>
                  <span>
                    <i className="dot-gb" /> GhostBrain ({enginePct}%)
                  </span>
                  <span>
                    <i className="dot-free" /> Free Apps ({freePct}%)
                  </span>
                </div>
              </div>

              <div className="lab-specs">
                <div>
                  <span>Performance</span>
                  <strong>{hw.speed}</strong>
                </div>
                <div>
                  <span>Recommended Tier</span>
                  <strong>{hw.modeTag}</strong>
                </div>
              </div>

              <a
                href="/hardware"
                className="lab-deep-link"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/hardware');
                }}
              >
                <span>Open full hardware calculator</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
       * BAND 4 — BRIGHT #F4F1EA WARM PAPER: EDITORIAL PRICING
       * ===================================================================== */}
      <section className="ed-band-paper ed-pricing-paper" id="pricing">
        <div className="ed-paper-grain" aria-hidden="true" />
        <div className="wrap ed-band-inner">
          <div className="ed-masthead gsap-reveal">
            <span className="ed-index">03 / Simple Licensing</span>
            <h2>Own your workspace.</h2>
            <p>
              Start free on one folder with unlimited local search. Upgrade only when you need more folders or strict air-gap isolation.
            </p>
          </div>

          <div className="ed-pricing-grid">
            {EDITORIAL_PLANS.map((plan) => {
              const checkoutUrl =
                'checkoutKey' in plan ? CHECKOUT_URLS[plan.checkoutKey] : '';
              const isFeatured = 'featured' in plan && plan.featured;

              return (
                <article
                  key={plan.id}
                  className={`ep-card gsap-plan-card ${isFeatured ? 'is-featured' : ''}`}
                >
                  <span className="ep-badge">{plan.badge}</span>
                  <h3>{plan.name}</h3>
                  <p className="ep-tagline">{plan.tagline}</p>

                  <div className="ep-price">
                    <strong>{plan.price}</strong>
                    <span>{plan.period}</span>
                  </div>

                  <ul className="ep-list">
                    {plan.features.map((feat) => (
                      <li key={feat}>
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  {plan.id === 'FREE_STARTER' ? (
                    <a
                      href={R2_INSTALLER_URL}
                      download={R2_INSTALLER_FILENAME}
                      className="ep-btn"
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                      <span>{plan.ctaLabel}</span>
                    </a>
                  ) : checkoutUrl ? (
                    isFeatured ? (
                      <a
                        href={checkoutUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ep-btn is-featured-cta"
                      >
                        <span>{plan.ctaLabel}</span>
                        <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                      </a>
                    ) : (
                      <a
                        href={checkoutUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ep-btn"
                      >
                        <span>{plan.ctaLabel}</span>
                        <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                      </a>
                    )
                  ) : (
                    <button
                      type="button"
                      className={`ep-btn ${isFeatured ? 'is-featured-cta' : ''}`}
                      onClick={() => setCheckoutNotice(plan.name)}
                    >
                      <span>{plan.ctaLabel}</span>
                    </button>
                  )}
                </article>
              );
            })}
          </div>

          {/* Sleek Cloud+ horizontal editorial ledger strip */}
          <div className="ep-addon gsap-reveal">
            <div className="ep-addon-info">
              <strong>Cloud+</strong>
              <span className="ep-addon-price">$4 / month</span>
              <span>Personal Pro + hosted encrypted mobile remote companion</span>
            </div>
            {CHECKOUT_URLS.cloudPlus ? (
              <a
                href={CHECKOUT_URLS.cloudPlus}
                target="_blank"
                rel="noopener noreferrer"
                className="ep-addon-btn"
              >
                <span>Add Cloud+</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            ) : (
              <button
                type="button"
                className="ep-addon-btn"
                onClick={() => setCheckoutNotice('Cloud+')}
              >
                <span>Subscribe to Cloud+</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {checkoutNotice && (
            <div role="status" className="ep-notice">
              <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
              <p>
                Direct checkout for <strong>{checkoutNotice}</strong> opens shortly. Download{' '}
                <a href={R2_INSTALLER_URL} download={R2_INSTALLER_FILENAME}>
                  Free Starter
                </a>{' '}
                now or{' '}
                <a
                  href="/claim"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/claim');
                  }}
                >
                  claim an existing key &rarr;
                </a>
              </p>
              <button
                type="button"
                aria-label="Dismiss notice"
                className="ep-notice-close"
                onClick={() => setCheckoutNotice(null)}
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          <p className="ep-foot-note">
            <Shield className="w-3.5 h-3.5 inline mr-1.5" aria-hidden="true" />
            14-day money-back guarantee · Works 100% offline · Already purchased?{' '}
            <a
              href="/claim"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/claim');
              }}
            >
              Claim key &rarr;
            </a>
          </p>
        </div>
      </section>

      {/* =====================================================================
       * BAND 5 — #111412 OBSIDIAN: CLOSING CTA
       * ===================================================================== */}
      <section className="ed-close-band">
        <div className="wrap ed-close-inner gsap-reveal">
          <span className="ed-index is-dark-center">Windows 10 / 11 · x64</span>
          <h2>Take back your files.</h2>
          <MagneticDownloadLink className="ed-cream-btn ed-close-cta">
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Download for Windows — Free</span>
          </MagneticDownloadLink>
          <a
            href="/download"
            className="ed-close-meta"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/download');
            }}
          >
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              v{R2_INSTALLER_VERSION} · {R2_INSTALLER_SIZE_MB} · Checksums &amp; macOS status &rarr;
            </span>
          </a>
        </div>
      </section>
    </div>
  );
};
