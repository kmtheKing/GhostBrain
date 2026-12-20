import React, { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Check,
  Database,
  Download,
  FileCode2,
  FileSpreadsheet,
  FileText,
  FileType,
  Folder,
  KeyRound,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Shield,
  ShieldCheck,
  Sparkles,
  Unplug,
  Wifi,
  X,
} from 'lucide-react';
import {
  CHECKOUT_URLS,
  COMPARISON_ROWS,
  DESKTOP_SHOWCASE_VIEWS,
  DesktopShowcaseView,
  HARDWARE_PROFILES,
  PREVIEW_DOCUMENTS,
  PreviewPrompt,
  R2_INSTALLER_FILENAME,
  R2_INSTALLER_SIZE_MB,
  R2_INSTALLER_URL,
  R2_INSTALLER_VERSION,
  ROUTE_META,
  SiteRoute,
  SUPPORTED_FORMATS,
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

function matchPromptForQuery(prompts: PreviewPrompt[], raw: string): PreviewPrompt {
  const q = raw.trim().toLowerCase();
  if (!q) return prompts[0];
  let best = prompts[0];
  let bestScore = -1;
  for (const p of prompts) {
    let score = 0;
    for (const kw of p.keywords) {
      if (q.includes(kw)) score += kw.length;
    }
    if (p.question.toLowerCase().includes(q)) score += 6;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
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
          {link('/quickstart', 'Help & FAQ')}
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
  const progressRef = useRef<HTMLDivElement | null>(null);
  const sourceScrollRef = useRef<HTMLDivElement | null>(null);
  const citedNodeRef = useRef<HTMLElement | null>(null);
  const pingTimerRef = useRef<number | null>(null);

  // Linear-Inspired Real Desktop App Showcase State
  const [showcaseMode, setShowcaseMode] = useState<'screenshots' | 'live'>('screenshots');
  const [activeViewId, setActiveViewId] = useState<DesktopShowcaseView['id']>('assistant');
  const [activeCalloutIdx, setActiveCalloutIdx] = useState<number>(0);
  const [missingShots, setMissingShots] = useState<Record<string, boolean>>({});

  // Workbench 3-Pane State
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [mobilePane, setMobilePane] = useState<'assistant' | 'source'>('assistant');
  const [docIdx, setDocIdx] = useState<number>(0);
  const [promptIdx, setPromptIdx] = useState<number>(0);
  const [queryInput, setQueryInput] = useState<string>('');
  const [matchedHint, setMatchedHint] = useState<string | null>(null);
  const [runId, setRunId] = useState<number>(1);

  // 3-Stage Local Retrieval Ticker + Streaming State
  const [stage, setStage] = useState<0 | 1 | 2>(2);
  const [streamCount, setStreamCount] = useState<number>(999);
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [sweepKey, setSweepKey] = useState<number>(1);
  const [sweepOn, setSweepOn] = useState<boolean>(true);
  const [citeHoverOpen, setCiteHoverOpen] = useState<boolean>(false);

  // Edit Safely (.bak) + Cursor-Style Suggest Revision + Restore .bak
  const [docMode, setDocMode] = useState<'read' | 'edit'>('read');
  const [drafts, setDrafts] = useState<Record<number, string>>(() =>
    PREVIEW_DOCUMENTS.reduce<Record<number, string>>((acc, item, i) => {
      acc[i] = item.draftText;
      return acc;
    }, {})
  );
  const [originals] = useState<Record<number, string>>(() =>
    PREVIEW_DOCUMENTS.reduce<Record<number, string>>((acc, item, i) => {
      acc[i] = item.draftText;
      return acc;
    }, {})
  );
  const [showDiff, setShowDiff] = useState<boolean>(false);
  const [backupState, setBackupState] = useState<
    Record<number, { stamp: string; previousText: string } | null>
  >({});
  const [restoredMsg, setRestoredMsg] = useState<string | null>(null);

  // Engine & Air-Gap Lab State
  const [airGapLocked, setAirGapLocked] = useState<boolean>(true);
  const [pingBlockedCount, setPingBlockedCount] = useState<number>(0);
  const [pingFlash, setPingFlash] = useState<boolean>(false);
  const [ramIdx, setRamIdx] = useState<number>(2);

  // Pricing inline notice
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);

  const doc = PREVIEW_DOCUMENTS[docIdx] ?? PREVIEW_DOCUMENTS[0];
  const activePrompt = doc.prompts[promptIdx] ?? doc.prompts[0];
  const hw = HARDWARE_PROFILES[ramIdx] ?? HARDWARE_PROFILES[2];
  const activeShot =
    DESKTOP_SHOWCASE_VIEWS.find((v) => v.id === activeViewId) ??
    DESKTOP_SHOWCASE_VIEWS[0];
  const workspaceViews = DESKTOP_SHOWCASE_VIEWS.filter((v) => v.category === 'Workspace');
  const systemViews = DESKTOP_SHOWCASE_VIEWS.filter((v) => v.category === 'System');
  const activeCallout =
    activeShot.callouts[activeCalloutIdx] ?? activeShot.callouts[0];

  const answerWords = activePrompt.answer.split(' ');
  const streamedText = isStreaming
    ? answerWords.slice(0, streamCount).join(' ')
    : activePrompt.answer;

  const totalRamMb = hw.ramGb * 1024;
  const osReservePct = Math.round((hw.osReserveMb / totalRamMb) * 100);
  const enginePct = Math.max(9, Math.round((hw.engineFootprintMb / totalRamMb) * 100));
  const freePct = Math.max(0, 100 - osReservePct - enginePct);

  const currentDraft = drafts[docIdx] ?? doc.draftText;
  const currentBackup = backupState[docIdx] ?? null;

  // Inner-pane smooth scroll straight to cited passage (never jumps outer page!)
  const scrollSourceToCited = useCallback((retriggerSweep = true) => {
    if (retriggerSweep) {
      setSweepOn(false);
      setSweepKey((k) => k + 1);
      window.setTimeout(() => setSweepOn(true), 40);
    }
    window.requestAnimationFrame(() => {
      const container = sourceScrollRef.current;
      const target = citedNodeRef.current;
      if (!container || !target) return;
      const containerRect = container.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const nextTop =
        container.scrollTop +
        (targetRect.top - containerRect.top) -
        container.clientHeight / 2 +
        targetRect.height / 2;
      container.scrollTo({
        top: Math.max(0, nextTop),
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      });
    });
  }, []);

  // Cleanup ping timer on unmount
  useEffect(() => {
    return () => {
      if (pingTimerRef.current !== null) {
        window.clearTimeout(pingTimerRef.current);
      }
    };
  }, []);

  // GSAP ScrollTrigger choreography — slow, cinematic, fail-safe
  useEffect(() => {
    const scope = rootRef.current;
    if (!scope) return;

    const ensureVisibleInView = () => {
      scope
        .querySelectorAll<HTMLElement>('.gsap-reveal, .gsap-plan-card, .hero-stagger')
        .forEach((el) => {
          const rect = el.getBoundingClientRect();
          if (rect.top < window.innerHeight * 0.98) {
            gsap.set(el, { opacity: 1, y: 0 });
          }
        });
    };

    if (prefersReducedMotion()) {
      ensureVisibleInView();
      return;
    }

    const ctx = gsap.context(() => {
      if (progressRef.current) {
        gsap.to(progressRef.current, {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: scope,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 0.25,
          },
        });
      }

      gsap.from('.hero-stagger', {
        y: 26,
        opacity: 0,
        duration: 1.0,
        stagger: 0.11,
        ease: 'power2.out',
        clearProps: 'all',
      });

      gsap.to('.ed-hero-img', {
        yPercent: 16,
        scale: 1.07,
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
          y: 28,
          opacity: 0,
          duration: 1.05,
          ease: 'power2.out',
          clearProps: 'all',
          scrollTrigger: {
            trigger: el,
            start: 'top 92%',
            once: true,
          },
        });
      });

      gsap.from('.gsap-plan-card', {
        y: 26,
        opacity: 0,
        duration: 0.98,
        stagger: 0.1,
        ease: 'power2.out',
        clearProps: 'all',
        scrollTrigger: {
          trigger: '.ed-pricing-grid',
          start: 'top 92%',
          once: true,
        },
      });
    }, scope);

    const refresh = () => ScrollTrigger.refresh();
    const rafId = window.requestAnimationFrame(refresh);
    const loadHandler = () => {
      refresh();
      ensureVisibleInView();
    };
    window.addEventListener('load', loadHandler);
    document.fonts?.ready?.then(() => {
      refresh();
      ensureVisibleInView();
    });
    const safetyTimer = window.setTimeout(ensureVisibleInView, 1600);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(safetyTimer);
      window.removeEventListener('load', loadHandler);
      ctx.revert();
    };
  }, []);

  // 3-Stage Local Retrieval Ticker (220ms steps) + Token-by-Token Streaming Answer
  useEffect(() => {
    const targetDoc = PREVIEW_DOCUMENTS[docIdx] ?? PREVIEW_DOCUMENTS[0];
    const targetPrompt = targetDoc.prompts[promptIdx] ?? targetDoc.prompts[0];
    const words = targetPrompt.answer.split(' ');

    if (prefersReducedMotion()) {
      setStage(2);
      setStreamCount(words.length);
      setIsStreaming(false);
      setSweepOn(true);
      return;
    }

    setStage(0);
    setStreamCount(0);
    setIsStreaming(true);
    setSweepOn(false);

    let intervalId: number | null = null;
    const t1 = window.setTimeout(() => setStage(1), 220);
    const t2 = window.setTimeout(() => {
      setStage(2);
      let count = 0;
      intervalId = window.setInterval(() => {
        count += 1;
        setStreamCount(count);
        if (count >= Math.ceil(words.length * 0.55)) {
          setSweepOn(true);
        }
        if (count >= words.length) {
          if (intervalId !== null) window.clearInterval(intervalId);
          setIsStreaming(false);
          setSweepOn(true);
        }
      }, 28);
    }, 440);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      if (intervalId !== null) window.clearInterval(intervalId);
    };
  }, [docIdx, promptIdx, runId]);

  // Smoothly scroll source pane to newly selected citation on prompt/doc switch
  useEffect(() => {
    if (docMode !== 'read') return;
    const id = window.setTimeout(() => scrollSourceToCited(false), 120);
    return () => window.clearTimeout(id);
  }, [docIdx, promptIdx, docMode, scrollSourceToCited]);

  const handleSelectDoc = (idx: number) => {
    setDocIdx(idx);
    setPromptIdx(0);
    setDocMode('read');
    setShowDiff(false);
    setRestoredMsg(null);
    setMatchedHint(null);
    setQueryInput('');
    setRunId((n) => n + 1);
  };

  const handleSelectPrompt = (idx: number) => {
    setPromptIdx(idx);
    setDocMode('read');
    setMatchedHint(null);
    setRunId((n) => n + 1);
  };

  const handleQuerySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = queryInput.trim();
    if (!cleaned) return;
    const matched = matchPromptForQuery(doc.prompts, cleaned);
    const nextIdx = Math.max(
      0,
      doc.prompts.findIndex((p) => p.id === matched.id)
    );
    setPromptIdx(nextIdx);
    setDocMode('read');
    setMatchedHint(`Matched nearest local topic: “${matched.chip}”`);
    setRunId((n) => n + 1);
    setQueryInput('');
  };

  const handleCiteClick = () => {
    setDocMode('read');
    setCiteHoverOpen(false);
    setMobilePane('source');
    window.setTimeout(() => scrollSourceToCited(true), 60);
  };

  const handleSuggestRevision = () => {
    setDrafts((prev) => ({ ...prev, [docIdx]: doc.revision.revisedText }));
    setShowDiff(true);
    setRestoredMsg(null);
  };

  const handleSaveAndBackup = (e: React.FormEvent) => {
    e.preventDefault();
    const stamp = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    setBackupState((prev) => ({
      ...prev,
      [docIdx]: { stamp, previousText: originals[docIdx] ?? doc.draftText },
    }));
    setRestoredMsg(null);
  };

  const handleRestoreBackup = () => {
    const prevText = currentBackup?.previousText ?? originals[docIdx] ?? doc.draftText;
    setDrafts((prev) => ({ ...prev, [docIdx]: prevText }));
    setShowDiff(false);
    setRestoredMsg(`Restored original text from ${doc.name}.bak`);
  };

  const handleSimulatePing = () => {
    if (pingTimerRef.current !== null) {
      window.clearTimeout(pingTimerRef.current);
      pingTimerRef.current = null;
    }
    setPingFlash(false);
    window.requestAnimationFrame(() => {
      setPingFlash(true);
      if (airGapLocked) {
        setPingBlockedCount((c) => c + 1);
      }
      pingTimerRef.current = window.setTimeout(() => {
        setPingFlash(false);
        pingTimerRef.current = null;
      }, 750);
    });
  };

  const stageText =
    stage === 0
      ? 'Searching 3 local files…'
      : stage === 1
      ? `Matched ${activePrompt.sectionLabel} (${activePrompt.latencyMs} ms)`
      : `Streaming on-device · 0 KB sent`;

  return (
    <div ref={rootRef}>
      {/* Top 2px Crimson Scroll Progress Hairline */}
      <div ref={progressRef} className="ed-scroll-progress" aria-hidden="true" />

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
            Windows 10/11 · Free · 100% Offline · v{R2_INSTALLER_VERSION} · {R2_INSTALLER_SIZE_MB}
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
          <span>Explore the real app</span>
          <ArrowDown className="w-4 h-4" aria-hidden="true" />
        </a>
      </section>

      {/* =====================================================================
       * BAND 2A — LINEAR-INSPIRED REAL DESKTOP APP SHOWCASE (#111412 HAIRLINE)
       * ===================================================================== */}
      <section className="lin-showcase-band" id="workbench">
        <div className="lin-dot-bg" aria-hidden="true" />
        <div className="wrap ed-band-inner">
          <div className="lin-head gsap-reveal">
            <span className="ed-index is-dark-center">01 / Real Desktop App</span>
            <h2>Built for calm, local work.</h2>
            <p>
              Real screens from GhostBrain Desktop v{R2_INSTALLER_VERSION} — organized into Workspace and System, or jump straight into the live interactive sample.
            </p>
          </div>

          {/* 2-Category Tab Bar (Workspace | System | Try Live Sample) */}
          <div className="lin-tabbar gsap-reveal" role="tablist" aria-label="GhostBrain Desktop views">
            <div className="lin-tab-group">
              <span className="lin-group-label">Workspace</span>
              {workspaceViews.map((view) => {
                const isSelected = showcaseMode === 'screenshots' && activeViewId === view.id;
                return (
                  <button
                    key={view.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    className={`lin-tab ${isSelected ? 'is-active' : ''}`}
                    onClick={() => {
                      setShowcaseMode('screenshots');
                      setActiveViewId(view.id);
                      setActiveCalloutIdx(0);
                    }}
                  >
                    {view.label}
                  </button>
                );
              })}
            </div>

            <div className="lin-tab-divider" aria-hidden="true" />

            <div className="lin-tab-group">
              <span className="lin-group-label">System</span>
              {systemViews.map((view) => {
                const isSelected = showcaseMode === 'screenshots' && activeViewId === view.id;
                return (
                  <button
                    key={view.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    className={`lin-tab ${isSelected ? 'is-active' : ''}`}
                    onClick={() => {
                      setShowcaseMode('screenshots');
                      setActiveViewId(view.id);
                      setActiveCalloutIdx(0);
                    }}
                  >
                    {view.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              role="tab"
              aria-selected={showcaseMode === 'live'}
              className={`lin-live-toggle ${showcaseMode === 'live' ? 'is-active' : ''}`}
              onClick={() => setShowcaseMode('live')}
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Try Live Sample</span>
            </button>
          </div>

          {showcaseMode === 'screenshots' ? (
            <div className="lin-frame-wrap gsap-reveal" role="tabpanel">
              <div className="lin-frame">
                <div className="lin-frame-chrome">
                  <div className="lin-chrome-dots" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </div>
                  <div className="lin-chrome-crumb">
                    <span>{activeShot.category}</span>
                    <span aria-hidden="true">/</span>
                    <strong>{activeShot.label}</strong>
                  </div>
                  <div className="lin-chrome-status">
                    <span className="lin-status-dot" aria-hidden="true" />
                    <span>GhostBrain Desktop v{R2_INSTALLER_VERSION}</span>
                  </div>
                </div>

                <div className="lin-stage" key={activeShot.id}>
                  {missingShots[activeShot.id] ? (
                    <div className="lin-capture-slot">
                      <img
                        src="/assets/logo.png"
                        alt=""
                        width={42}
                        height={42}
                        className="lin-slot-glyph"
                      />
                      <span className="lin-slot-badge">
                        Real Electron Screenshot Slot · {activeShot.category} / {activeShot.label}
                      </span>
                      <h3>{activeShot.title}</h3>
                      <p>
                        Awaiting live capture at <code>public{activeShot.src}</code>. Drop the Electron screenshot there to render automatically — or interact with the live sample right now.
                      </p>
                      <button
                        type="button"
                        className="lin-slot-btn"
                        onClick={() => setShowcaseMode('live')}
                      >
                        <Sparkles className="w-4 h-4" aria-hidden="true" />
                        <span>Try Live Interactive Sample</span>
                      </button>
                    </div>
                  ) : (
                    <img
                      src={activeShot.src}
                      alt={activeShot.alt}
                      className="lin-shot-img"
                      loading="eager"
                      onError={() =>
                        setMissingShots((prev) => ({
                          ...prev,
                          [activeShot.id]: true,
                        }))
                      }
                    />
                  )}
                </div>

                {/* Caption & Interactive Callout Pills Bar */}
                <div className="lin-caption-bar">
                  <div className="lin-caption-copy">
                    <div className="lin-caption-kicker">
                      {activeShot.category} · {activeShot.label}
                    </div>
                    <h3>{activeShot.title}</h3>
                    <p>{activeCallout?.detail ?? activeShot.caption}</p>
                  </div>

                  <div className="lin-callouts" role="group" aria-label="View highlights">
                    {activeShot.callouts.map((c, idx) => (
                      <button
                        key={c.label}
                        type="button"
                        aria-pressed={activeCalloutIdx === idx}
                        className={`lin-callout-pill ${
                          activeCalloutIdx === idx ? 'is-active' : ''
                        }`}
                        onClick={() => setActiveCalloutIdx(idx)}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="lin-live-panel" role="tabpanel">
              <div className="lin-live-bar">
                <span>
                  <Sparkles className="w-3.5 h-3.5 inline mr-1.5" aria-hidden="true" />
                  Interactive Sample — test local citation jumps, <code>.xlsx</code>/<code>.docx</code>/<code>.pdf</code> views, and safe <code>.bak</code> diffs
                </span>
                <button
                  type="button"
                  className="lin-back-btn"
                  onClick={() => setShowcaseMode('screenshots')}
                >
                  Back to Desktop Screenshots
                </button>
              </div>

          {/* Mobile Horizontal File Pill Strip (< 768px) */}
          <div className="wb-mobile-files" role="tablist" aria-label="Choose a file">
            {PREVIEW_DOCUMENTS.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={docIdx === idx}
                className={`wb-mob-pill ${docIdx === idx ? 'is-active' : ''}`}
                onClick={() => handleSelectDoc(idx)}
              >
                <span className="wb-mob-type">{item.type}</span>
                <span>{item.name}</span>
              </button>
            ))}
          </div>

          {/* Mobile 2-Segment Switcher (Assistant | Source) */}
          <div className="wb-mobile-switch" role="group" aria-label="Switch mobile pane">
            <button
              type="button"
              aria-pressed={mobilePane === 'assistant'}
              onClick={() => setMobilePane('assistant')}
            >
              Assistant
            </button>
            <button
              type="button"
              aria-pressed={mobilePane === 'source'}
              onClick={() => {
                setMobilePane('source');
                window.setTimeout(() => scrollSourceToCited(true), 60);
              }}
            >
              Source ({doc.type})
            </button>
          </div>

          {/* Authentic 3-Pane Desktop Window */}
          <div className="wb-shell gsap-reveal">
            <div className="wb-topbar">
              <div className="wb-topbar-left">
                <button
                  type="button"
                  className="wb-sidebar-toggle"
                  aria-label={sidebarOpen ? 'Collapse vault sidebar' : 'Expand vault sidebar'}
                  onClick={() => setSidebarOpen((v) => !v)}
                >
                  {sidebarOpen ? (
                    <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
                <img
                  src="/assets/logo.png"
                  alt=""
                  width={18}
                  height={18}
                  className="wb-glyph"
                />
                <span className="wb-breadcrumb">
                  {doc.folder} / <strong>{doc.name}</strong>
                </span>
              </div>
              <div className="wb-topbar-right">
                <span className="wb-status-pill">
                  <span className="wb-status-dot" aria-hidden="true" />
                  0 KB uploaded
                </span>
                <span className="wb-win-controls" aria-hidden="true">
                  — &nbsp; □ &nbsp; ×
                </span>
              </div>
            </div>

            <div className={`wb-3pane ${sidebarOpen ? '' : 'is-collapsed'}`}>
              {/* PANE 1: Collapsible 200px Local Vault Sidebar */}
              <aside className="wb-sidebar" aria-label="Local vault files">
                <div className="wb-vault-head">
                  <Folder className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Local Vault</span>
                  <span className="wb-vault-count">3</span>
                </div>

                <div className="wb-vault-list" role="tablist" aria-label="Vault documents">
                  {PREVIEW_DOCUMENTS.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={docIdx === idx}
                      className={`wb-vault-item ${docIdx === idx ? 'is-active' : ''}`}
                      onClick={() => handleSelectDoc(idx)}
                    >
                      <span className="wb-index-dot" aria-hidden="true" />
                      <span className="wb-vault-meta">
                        <strong>{item.name}</strong>
                        <small>{item.type} · {item.size}</small>
                      </span>
                    </button>
                  ))}
                </div>

                <div className="wb-vault-foot">
                  <span>Auto-watch · Offline</span>
                </div>
              </aside>

              {/* PANE 2: Assistant (3 Prompts + 3-Stage Ticker + Stream + Query Bar) */}
              <div
                className={`wb-assistant ${
                  mobilePane === 'assistant' ? 'is-mob-active' : 'is-mob-hidden'
                }`}
              >
                <div className="wb-prompt-chips" role="group" aria-label="Office prompts">
                  {doc.prompts.map((p, idx) => (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={promptIdx === idx}
                      className={`wb-pchip ${promptIdx === idx ? 'is-active' : ''}`}
                      onClick={() => handleSelectPrompt(idx)}
                    >
                      {p.chip}
                    </button>
                  ))}
                </div>

                {/* 3-Stage Local Retrieval Ticker */}
                <div className="wb-ticker" role="status" aria-live="polite">
                  <span className={`wb-ticker-dot ${stage === 2 && !isStreaming ? 'is-done' : ''}`} />
                  <span>{stage === 2 && !isStreaming ? `Verified · ${activePrompt.sectionLabel} (${activePrompt.latencyMs} ms)` : stageText}</span>
                  <button
                    type="button"
                    className="wb-replay"
                    onClick={() => setRunId((n) => n + 1)}
                    aria-label="Replay answer"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Replay</span>
                  </button>
                </div>

                <div className="wb-q-block">
                  <span className="wb-mini-label">You</span>
                  <p>{activePrompt.question}</p>
                </div>

                {matchedHint && <div className="wb-match-hint">{matchedHint}</div>}

                <div className="wb-a-block">
                  <span className="wb-mini-label">GhostBrain</span>
                  <p className="wb-stream" aria-live="polite">
                    {stage < 2 ? (
                      <span className="wb-searching">Reading local index…</span>
                    ) : (
                      <>
                        {streamedText}
                        {isStreaming && <span className="wb-caret" aria-hidden="true" />}
                        {!isStreaming && (
                          <span
                            className="wb-inline-cite-wrap"
                            onMouseEnter={() => setCiteHoverOpen(true)}
                            onMouseLeave={() => setCiteHoverOpen(false)}
                          >
                            <button
                              type="button"
                              className="wb-cite-inline"
                              onFocus={() => setCiteHoverOpen(true)}
                              onBlur={() => setCiteHoverOpen(false)}
                              onClick={handleCiteClick}
                              aria-label={`Jump to citation ${doc.name} ${activePrompt.sectionLabel}`}
                            >
                              {activePrompt.citationLabel}
                            </button>
                            {citeHoverOpen && (
                              <span className="wb-cite-tooltip" role="tooltip">
                                <strong>
                                  {doc.name} · {activePrompt.sectionLabel}
                                </strong>
                                <span>&ldquo;{activePrompt.hoverQuote}&rdquo;</span>
                                <em>Click to jump &amp; highlight →</em>
                              </span>
                            )}
                          </span>
                        )}
                      </>
                    )}
                  </p>
                </div>

                {/* Compact Bottom Query Bar */}
                <form className="wb-composer" onSubmit={handleQuerySubmit}>
                  <label htmlFor="wb-query-input" className="sr-only">
                    Ask a question about {doc.name}
                  </label>
                  <input
                    id="wb-query-input"
                    type="text"
                    value={queryInput}
                    onChange={(e) => setQueryInput(e.target.value)}
                    placeholder={`Ask ${doc.name}… (e.g., risk, budget, USB)`}
                    autoComplete="off"
                  />
                  <button type="submit" aria-label="Submit question">
                    <ArrowUp className="w-4 h-4" aria-hidden="true" />
                  </button>
                </form>
              </div>

              {/* PANE 3: Format-Native Scrollable Source Pane + Diff / Restore .bak */}
              <div
                className={`wb-source ${
                  mobilePane === 'source' ? 'is-mob-active' : 'is-mob-hidden'
                }`}
              >
                <div className="wb-doc-bar">
                  <span className="wb-doc-sec">
                    {doc.pageMeta ? doc.pageMeta : `${doc.type} · ${activePrompt.sectionLabel}`}
                  </span>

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
                        setRestoredMsg(null);
                      }}
                    >
                      Edit Safely (.bak)
                    </button>
                  </div>
                </div>

                {docMode === 'read' ? (
                  <div ref={sourceScrollRef} className="wb-scroll-pane">
                    {doc.type === 'XLSX' && doc.sheetRows ? (
                      <div className="wb-sheet-view">
                        <div className="wb-sheet-banner">
                          <span>Worksheet: Operations</span>
                          <span>FY26 Q4</span>
                        </div>
                        <table className="wb-xlsx-table">
                          <thead>
                            <tr>
                              <th>#</th>
                              <th>Line Item</th>
                              <th>Amount</th>
                            </tr>
                          </thead>
                          <tbody>
                            {doc.sheetRows.map((row) => {
                              const isCited = row.id === activePrompt.targetSectionId;
                              return (
                                <tr
                                  key={row.id}
                                  ref={(node) => {
                                    if (isCited) citedNodeRef.current = node;
                                  }}
                                  className={
                                    isCited
                                      ? `is-cited ${sweepOn ? 'is-swept' : ''}`
                                      : ''
                                  }
                                >
                                  <td className="wb-row-num">{row.row}</td>
                                  <td>
                                    <strong>{row.category}</strong>
                                    <small>{row.note}</small>
                                  </td>
                                  <td className="wb-row-amt">
                                    <span
                                      key={isCited ? `amt-${sweepKey}` : undefined}
                                      className={
                                        isCited
                                          ? `wb-sweep ${sweepOn ? 'is-swept' : ''}`
                                          : ''
                                      }
                                    >
                                      {row.allocation}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className={`wb-doc-pages ${doc.type === 'PDF' ? 'is-pdf' : ''}`}>
                        {doc.type === 'PDF' && (
                          <div className="wb-pdf-running-head">
                            <span>CLINICAL GOVERNANCE MANUAL</span>
                            <span>{doc.pageMeta}</span>
                          </div>
                        )}
                        {doc.sections.map((sec) => {
                          const isCited = sec.id === activePrompt.targetSectionId;
                          return (
                            <article
                              key={sec.id}
                              ref={(node) => {
                                if (isCited) citedNodeRef.current = node;
                              }}
                              className={`wb-section ${isCited ? 'is-cited' : ''}`}
                            >
                              <span className="wb-sec-num">{sec.label}</span>
                              <h4>{sec.heading}</h4>
                              <p>
                                {sec.before}
                                <mark
                                  key={isCited ? `mk-${sweepKey}` : undefined}
                                  className={
                                    isCited
                                      ? `wb-sweep ${sweepOn ? 'is-swept' : ''}`
                                      : 'wb-plain-mark'
                                  }
                                >
                                  {sec.highlight}
                                </mark>
                                {sec.after}
                              </p>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <form className="wb-editor" onSubmit={handleSaveAndBackup}>
                    <div className="wb-editor-top">
                      <label htmlFor="wb-live-textarea">
                        Safe excerpt editor — creates <code>{doc.name}.bak</code>
                      </label>
                      <button
                        type="button"
                        className="wb-suggest-btn"
                        onClick={handleSuggestRevision}
                      >
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{doc.revision.label}</span>
                      </button>
                    </div>

                    {showDiff && (
                      <div className="wb-diff-box" aria-label="Suggested inline diff">
                        <span className="wb-diff-title">{doc.revision.summary}</span>
                        <div className="wb-diff-line">
                          <del>{doc.revision.removed}</del>
                          <ins>{doc.revision.added}</ins>
                        </div>
                      </div>
                    )}

                    <textarea
                      id="wb-live-textarea"
                      rows={4}
                      value={currentDraft}
                      onChange={(e) => {
                        setDrafts((prev) => ({ ...prev, [docIdx]: e.target.value }));
                        setRestoredMsg(null);
                      }}
                    />

                    <div className="wb-editor-actions">
                      <button type="submit" className="wb-save-btn">
                        Save &amp; Backup (.bak)
                      </button>
                      {currentBackup && (
                        <button
                          type="button"
                          className="wb-restore-btn"
                          onClick={handleRestoreBackup}
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Restore .bak</span>
                        </button>
                      )}
                    </div>

                    {currentBackup && !restoredMsg && (
                      <div role="status" className="wb-bak-badge">
                        <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          <strong>{doc.name}.bak</strong> saved at {currentBackup.stamp}
                        </span>
                      </div>
                    )}

                    {restoredMsg && (
                      <div role="status" className="wb-restored-badge">
                        <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{restoredMsg}</span>
                      </div>
                    )}
                  </form>
                )}
              </div>
            </div>
          </div>
          </div>
          )}
        </div>
      </section>

      {/* BAND 2B — #F4F1EA WARM PAPER: SUPPORTED DOCUMENT FORMATS */}
      <section className="ed-band-paper fmt-band">
        <div className="ed-paper-grain" aria-hidden="true" />
        <div className="wrap ed-band-inner">
          <div className="fmt-strip is-standalone gsap-reveal" aria-label="Supported document formats">
            <div className="fmt-head">
              <div>
                <span className="ed-index">Supported Formats</span>
                <h2 className="fmt-title">Drop in the files you already use.</h2>
              </div>
              <p>Zero cloud uploads · Safe .bak backups before editable saves</p>
            </div>
            <div className="fmt-grid">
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
                  <div key={fmt.id} className="fmt-item">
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
          </div>
        </div>
      </section>

      {/* =====================================================================
       * BAND 3 — #111412 OBSIDIAN: ENGINE & AIR-GAP LAB (.ed-lab-grid)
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

          <div className="ed-lab-grid">
            {/* LEFT: INTERACTIVE AIR-GAP KILL SWITCH */}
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

              <div
                className={`lab-wire-box ${airGapLocked ? 'is-severed' : ''} ${
                  pingFlash ? 'is-ping' : ''
                }`}
              >
                <svg
                  width="420"
                  height="112"
                  viewBox="0 0 420 112"
                  className="lab-wire-svg"
                  role="img"
                  aria-label={
                    airGapLocked
                      ? 'Connection between your PC and the external cloud is severed'
                      : 'Optional encrypted connection link between your PC and remote relay'
                  }
                >
                  <rect x="10" y="30" width="96" height="52" rx="10" className="svg-node-pc" />
                  <text x="58" y="54" textAnchor="middle" className="svg-txt-strong">
                    YOUR PC
                  </text>
                  <text x="58" y="70" textAnchor="middle" className="svg-txt-sub">
                    Local Vault
                  </text>

                  <line
                    x1="106"
                    y1="56"
                    x2={airGapLocked ? 182 : 210}
                    y2="56"
                    className={`svg-wire-seg ${airGapLocked ? 'is-blocked' : 'is-live'}`}
                  />
                  <line
                    x1={airGapLocked ? 238 : 210}
                    y1="56"
                    x2="314"
                    y2="56"
                    className={`svg-wire-seg ${airGapLocked ? 'is-dead' : 'is-live'}`}
                  />

                  {airGapLocked ? (
                    <g className="svg-lock-group">
                      <circle cx="210" cy="56" r="21" className="svg-lock-halo" />
                      <line x1="192" y1="36" x2="228" y2="76" className="svg-shear-line" />
                      <rect x="200" y="52" width="20" height="15" rx="3" className="svg-lock-body" />
                      <path
                        d="M204 52 v-5 a6 6 0 0 1 12 0 v5"
                        className="svg-lock-shackle"
                      />
                    </g>
                  ) : (
                    <circle cx="210" cy="56" r="7" className="svg-relay-dot" />
                  )}

                  {pingFlash && (
                    <circle
                      cx={airGapLocked ? 182 : 314}
                      cy="56"
                      r="16"
                      className="svg-ping-ring"
                    />
                  )}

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
                    ? `${pingBlockedCount} outbound attempt${
                        pingBlockedCount > 1 ? 's' : ''
                      } stopped at the local shield — 0 bytes left your PC.`
                    : 'Default Offline Mode keeps sockets disabled during search, chat, and document editing.'
                  : 'Flip Air-Gap Lock ON to sever all outbound sockets completely.'}
              </p>
            </div>

            {/* RIGHT: INTERACTIVE PC RAM SLIDER */}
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
       * BAND 4 — #F4F1EA WARM PAPER: EDITORIAL PRICING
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
                    <a
                      href={checkoutUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`ep-btn ${isFeatured ? 'is-featured-cta' : ''}`}
                    >
                      <span>{plan.ctaLabel}</span>
                      <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                    </a>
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

          {/* TIER VALUE COMPARISON TABLE */}
          <div className="cmp-block gsap-reveal">
            <div className="cmp-head">
              <h3>Compare every tier side by side</h3>
              <span>Scroll horizontally on smaller screens</span>
            </div>
            <div className="cmp-wrap" role="region" aria-label="Tier comparison table" tabIndex={0}>
              <table className="cmp-table">
                <thead>
                  <tr>
                    <th scope="col">Capability</th>
                    <th scope="col">
                      Free Starter
                      <small>$0 forever</small>
                    </th>
                    <th scope="col" className="is-col-featured">
                      Personal Pro
                      <small>$49 / yr</small>
                    </th>
                    <th scope="col">
                      Cloud+
                      <small>$4 / mo</small>
                    </th>
                    <th scope="col">
                      Clinic Air-Gap
                      <small>$199 / yr</small>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature}>
                      <th scope="row">{row.feature}</th>
                      <td>{row.free}</td>
                      <td className="is-col-featured">{row.personal}</td>
                      <td>{row.cloudPlus}</td>
                      <td>{row.clinic}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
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
