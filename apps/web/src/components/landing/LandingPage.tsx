import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Download,
  FileText,
  KeyRound,
  Laptop,
  Lock,
  Menu,
  X,
} from 'lucide-react';
import {
  CHECKOUT_URLS,
  COMPARISON_ROWS,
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
  { label: 'Why', href: '/why-ghostbrain', matchRoute: '/why-ghostbrain' as SiteRoute },
  { label: 'Use Cases', href: '/use-cases', matchRoute: '/use-cases' as SiteRoute },
  { label: 'How It Works', href: '/how-it-works', matchRoute: '/how-it-works' as SiteRoute },
  { label: 'Docs', href: '/docs', matchRoute: '/docs' as SiteRoute },
  { label: 'Pricing', href: '/#pricing', matchRoute: null },
  { label: 'Remote', href: '/remote', matchRoute: '/remote' as SiteRoute },
] as const;

const MOBILE_QUICK_ITEMS = [
  { label: 'Docs', href: '/docs' },
  { label: 'Pricing', href: '/#pricing' },
  { label: 'Remote', href: '/remote' },
] as const;

const PRICING_CARDS = [
  {
    id: 'FREE_STARTER',
    name: 'Free Starter',
    badge: 'Forever Free',
    price: '$0',
    period: 'forever',
    tagline: 'Try GhostBrain on one folder with no account needed.',
    ctaLabel: 'Download Free',
    features: [
      '1 watched folder',
      'Unlimited local search',
      'Cited answers from your files',
      'Works completely offline',
    ],
  },
  {
    id: 'PERSONAL',
    name: 'Personal Pro',
    badge: 'Most Popular',
    featured: true,
    price: '$49',
    period: '/ year',
    tagline: 'For everyday work across all your folders and drives.',
    ctaLabel: 'Get Personal Pro',
    checkoutKey: 'personal' as const,
    features: [
      'Unlimited folders & external drives',
      'Edit Word & Excel files with .bak backups',
      'Faster answers on bigger laptops',
      'Instant offline key — zero phone-home',
    ],
  },
  {
    id: 'CLOUD_PLUS',
    name: 'Cloud+',
    badge: 'Phone Access',
    price: '$4',
    period: '/ month',
    tagline: 'Personal Pro plus private access from your phone.',
    ctaLabel: 'Subscribe to Cloud+',
    checkoutKey: 'cloudPlus' as const,
    features: [
      'Everything in Personal Pro',
      'Encrypted phone remote companion',
      'Send quick notes straight to your PC',
      'Approve or revoke phones anytime',
    ],
  },
  {
    id: 'CLINIC',
    name: 'Clinic Air-Gap',
    badge: 'Strict Isolation',
    price: '$199',
    period: '/ year',
    tagline: 'For practices, law offices, and teams needing full offline control.',
    ctaLabel: 'Get Clinic License',
    checkoutKey: 'clinic' as const,
    features: [
      'Everything in Personal Pro',
      'Built for strict offline environments',
      'Local activity log for your records',
      'Protected by Windows login & BitLocker',
    ],
  },
] as const;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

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
    const x = Math.max(-9, Math.min(9, dx * 0.18));
    const y = Math.max(-6, Math.min(6, dy * 0.2));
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

/* Clean real-screenshot frame (honest slot if PNG isn't captured yet) */
const RealAppFrame: React.FC<{
  src: string;
  alt: string;
  label: string;
  tone?: 'dark' | 'light';
  onNavigate?: (route: SiteRoute | string) => void;
}> = ({ src, alt, label, tone = 'dark', onNavigate }) => {
  const [failed, setFailed] = useState(false);

  return (
    <figure className={`hm-frame ${tone === 'light' ? 'is-light' : ''}`}>
      <div className="hm-frame-chrome">
        <div className="hm-frame-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <span className="hm-frame-label">{label}</span>
      </div>
      {failed ? (
        <div className="hm-frame-fallback">
          <img
            src="/assets/logo.png"
            alt=""
            width={36}
            height={36}
            className="hm-fallback-glyph"
          />
          <p>
            Screenshot pending at <code>public{src}</code>
          </p>
          {onNavigate && (
            <button
              type="button"
              className="hm-fallback-link"
              onClick={() => onNavigate('/how-it-works')}
            >
              See how GhostBrain works &rarr;
            </button>
          )}
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          className="hm-frame-img"
          loading="lazy"
          onError={() => setFailed(true)}
        />
      )}
    </figure>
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

          <nav className="ed-header-compact-nav" aria-label="Quick navigation">
            {MOBILE_QUICK_ITEMS.map((item) => (
              <a
                key={item.label}
                href={item.href}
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
              <span className="cta-desktop">Download GhostBrain</span>
              <span className="cta-mobile">Download</span>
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
    <footer className="ed-footer ft3-footer">
      <div className="wrap ft3-grid">
        <div className="ft3-brand">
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
          <p className="ft3-tagline">
            Your files. Your PC. Zero cloud uploads. Windows 10/11 (v{R2_INSTALLER_VERSION}).
          </p>
        </div>

        <nav className="ft3-cols" aria-label="Footer navigation">
          <div className="ft3-col">
            <div className="ft3-col-head">Product</div>
            {link('/why-ghostbrain', 'Why GhostBrain')}
            {link('/use-cases', 'Use Cases')}
            {link('/how-it-works', 'How It Works')}
            {link('/#pricing', 'Pricing')}
            {link('/hardware', 'Hardware')}
            {link('/download', 'Download')}
            {link('/remote', 'Remote')}
          </div>

          <div className="ft3-col">
            <div className="ft3-col-head">Documentation</div>
            {link('/docs', 'Docs Hub')}
            {link('/quickstart', 'Setup & Help Center')}
            {link('/claim', 'Claim License Key')}
          </div>

          <div className="ft3-col">
            <div className="ft3-col-head">Trust &amp; Legal</div>
            {link('/security', 'Security Policy')}
            {link('/privacy', 'Privacy Policy')}
            {link('/terms', 'Terms of Service')}
            {link('/refunds', '14-Day Refunds')}
            <a href="/.well-known/security.txt">security.txt</a>
          </div>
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
  const heroVideoRef = useRef<HTMLVideoElement | null>(null);
  const [heroShotFailed, setHeroShotFailed] = useState(false);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);

  useEffect(() => {
    const vid = heroVideoRef.current;
    if (!vid) return;

    // React omits syncing defaultMuted/playsInline properties reliably on some engines.
    vid.defaultMuted = true;
    vid.muted = true;
    vid.loop = true;
    vid.playsInline = true;

    const tryPlay = () => {
      vid.muted = true;
      const p = vid.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    };

    tryPlay();
    vid.addEventListener('canplay', tryPlay);
    vid.addEventListener('loadeddata', tryPlay);
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && vid.paused) tryPlay();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      vid.removeEventListener('canplay', tryPlay);
      vid.removeEventListener('loadeddata', tryPlay);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    const scope = rootRef.current;
    if (!scope) return;

    const ensureVisible = () => {
      scope
        .querySelectorAll<HTMLElement>('.gsap-reveal, .hero-stagger')
        .forEach((el) => {
          if (el.getBoundingClientRect().top < window.innerHeight * 0.98) {
            gsap.set(el, { opacity: 1, y: 0 });
          }
        });
    };

    if (prefersReducedMotion()) {
      ensureVisible();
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
        y: 20,
        opacity: 0,
        duration: 0.9,
        stagger: 0.08,
        ease: 'power2.out',
        clearProps: 'all',
      });

      gsap.utils.toArray<HTMLElement>('.gsap-reveal').forEach((el) => {
        gsap.from(el, {
          y: 26,
          opacity: 0,
          duration: 0.95,
          ease: 'power2.out',
          clearProps: 'all',
          scrollTrigger: {
            trigger: el,
            start: 'top 92%',
            once: true,
          },
        });
      });
    }, scope);

    const refresh = () => ScrollTrigger.refresh();
    const rafId = window.requestAnimationFrame(refresh);
    const onLoad = () => {
      refresh();
      ensureVisible();
    };
    window.addEventListener('load', onLoad);
    document.fonts?.ready?.then(() => {
      refresh();
      ensureVisible();
    });
    const timer = window.setTimeout(ensureVisible, 1400);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timer);
      window.removeEventListener('load', onLoad);
      ctx.revert();
    };
  }, []);

  return (
    <div ref={rootRef}>
      <div ref={progressRef} className="ed-scroll-progress" aria-hidden="true" />

      {/* =====================================================================
       * BAND 1 — SEAMLESS HERO VIDEO + PIXEL-ALIGNED REAL DESKTOP SCREENSHOT
       * ===================================================================== */}
      <section className="hm-hero" id="home">
        <div className="hm-video-shell">
          <div className="hm-video-stage">
            <div className="hm-video-mask">
              <video
                ref={heroVideoRef}
                className="hm-hero-video"
                src="/assets/ghostbrain-hero.mp4"
                poster="/assets/ghostbrain-hero-poster.jpg"
                autoPlay
                muted
                loop
                playsInline
                preload="auto"
                aria-hidden="true"
                onEnded={(e) => {
                  const el = e.currentTarget;
                  el.currentTime = 0;
                  el.muted = true;
                  const p = el.play();
                  if (p && typeof p.catch === 'function') p.catch(() => {});
                }}
              />
              <div className="hm-video-bottom-fade" aria-hidden="true" />
            </div>

            <div className="hm-hero-app-anchor">
              <figure className="hm-hero-app-frame hero-stagger">
                {heroShotFailed ? (
                  <div className="hm-frame-fallback">
                    <img
                      src="/assets/logo.png"
                      alt=""
                      width={36}
                      height={36}
                      className="hm-fallback-glyph"
                    />
                    <p>
                      Screenshot pending at <code>public/screenshots/desktop-assistant.png</code>
                    </p>
                  </div>
                ) : (
                  <img
                    src="/screenshots/desktop-assistant.png"
                    alt="GhostBrain Desktop Assistant workspace ready to search and answer from local files"
                    className="hm-hero-app-img"
                    width={2880}
                    height={1800}
                    fetchPriority="high"
                    onError={() => setHeroShotFailed(true)}
                  />
                )}
              </figure>
            </div>
          </div>
        </div>

        <div className="wrap hm-hero-copy">
          <h1 className="hm-h1 hero-stagger">Answers from your own files.</h1>

          <p className="hm-sub hero-stagger">
            Ask questions across your contracts, spreadsheets, and PDFs on Windows — completely private, with zero cloud uploads.
          </p>

          <div className="hm-cta-row hero-stagger">
            <MagneticDownloadLink className="ed-cream-btn">
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download for Windows — Free</span>
            </MagneticDownloadLink>
            <a
              href="/how-it-works"
              className="hm-secondary-link"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/how-it-works');
              }}
            >
              <span>See how it works</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>

          <p className="hm-trust-line hero-stagger">
            Windows 10 &amp; 11 · Free forever for 1 folder · No account required
          </p>
        </div>
      </section>

      {/* =====================================================================
       * BAND 2 — 3 SIMPLE HUMAN VALUE PILLARS
       * ===================================================================== */}
      <section className="hm-pillars-band" aria-label="Why people choose GhostBrain">
        <div className="wrap hm-pillars-grid gsap-reveal">
          <div className="hm-pillar">
            <FileText className="hm-pillar-ico" aria-hidden="true" />
            <h2>Instant answers, with proof</h2>
            <p>
              Click any citation to jump straight to the exact sentence in your Word, Excel, or PDF file.
            </p>
          </div>

          <div className="hm-pillar">
            <Lock className="hm-pillar-ico" aria-hidden="true" />
            <h2>Private on your computer</h2>
            <p>
              Your files never leave your drive. Works completely offline, even on a flight.
            </p>
          </div>

          <div className="hm-pillar">
            <Laptop className="hm-pillar-ico" aria-hidden="true" />
            <h2>Runs smoothly on everyday laptops</h2>
            <p>
              Quietly indexes your chosen folders in the background without slowing down your work.
            </p>
          </div>
        </div>
      </section>

      {/* =====================================================================
       * BAND 3 — TWO CLEAN REAL-APP HIGHLIGHTS (#F4F1EA WARM PAPER)
       * ===================================================================== */}
      <section className="ed-band-paper hm-highlights-band">
        <div className="ed-paper-grain" aria-hidden="true" />
        <div className="wrap ed-band-inner">
          {/* Highlight A */}
          <div className="hm-split gsap-reveal">
            <div className="hm-split-copy">
              <h2>Your documents, organized and safe.</h2>
              <p>
                Work with Word (<code>.docx</code>), Excel (<code>.xlsx</code>), PDFs, and notes right where they already live. Every edit automatically saves a <code>.bak</code> backup first.
              </p>
              <a
                href="/use-cases"
                className="hm-paper-link"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/use-cases');
                }}
              >
                <span>Explore use cases</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
            <div className="hm-split-media">
              <RealAppFrame
                src="/screenshots/desktop-knowledge.png"
                alt="GhostBrain Desktop Knowledge and Documents view showing watched local folders"
                label="Knowledge & Documents"
                tone="light"
                onNavigate={onNavigate}
              />
            </div>
          </div>

          {/* Highlight B */}
          <div className="hm-split is-reversed gsap-reveal">
            <div className="hm-split-copy">
              <h2>Check your PC from your phone, only when you want.</h2>
              <p>
                &ldquo;Your computer stores and processes your knowledge. Your phone is a remote window into your desktop workspace. You control which device can connect.&rdquo;
              </p>
              <a
                href="/security"
                className="hm-paper-link"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/security');
                }}
              >
                <span>Learn about privacy &amp; security</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
            <div className="hm-split-media">
              <RealAppFrame
                src="/screenshots/desktop-devices.png"
                alt="GhostBrain Desktop Paired Devices view with approval and revoke controls"
                label="Paired Devices"
                tone="light"
                onNavigate={onNavigate}
              />
            </div>
          </div>

          <p className="hm-formats-line gsap-reveal">
            Word <code>.docx</code> · Excel <code>.xlsx</code> · PDF <code>.pdf</code> · Markdown <code>.md</code> · Text <code>.txt</code>
          </p>
        </div>
      </section>

      {/* =====================================================================
       * BAND 4 — CLEAN PRICING (#pricing)
       * ===================================================================== */}
      <section className="hm-pricing-band" id="pricing">
        <div className="wrap">
          <div className="hm-pricing-head gsap-reveal">
            <h2>Simple, honest pricing.</h2>
            <p>
              Start free forever on one folder. Upgrade only when you want more folders or phone access.
            </p>
          </div>

          <div className="hm-plans-grid gsap-reveal">
            {PRICING_CARDS.map((plan) => {
              const checkoutUrl =
                'checkoutKey' in plan ? CHECKOUT_URLS[plan.checkoutKey] : '';
              const isFeatured = 'featured' in plan && plan.featured;

              return (
                <article
                  key={plan.id}
                  className={`hm-plan ${isFeatured ? 'is-featured' : ''}`}
                >
                  <span className="hm-plan-badge">{plan.badge}</span>
                  <h3>{plan.name}</h3>
                  <p className="hm-plan-tag">{plan.tagline}</p>

                  <div className="hm-plan-price">
                    <strong>{plan.price}</strong>
                    <span>{plan.period}</span>
                  </div>

                  <ul className="hm-plan-list">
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
                      className="hm-plan-btn"
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                      <span>{plan.ctaLabel}</span>
                    </a>
                  ) : checkoutUrl ? (
                    <a
                      href={checkoutUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`hm-plan-btn ${isFeatured ? 'is-primary' : ''}`}
                    >
                      <span>{plan.ctaLabel}</span>
                      <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      className={`hm-plan-btn ${isFeatured ? 'is-primary' : ''}`}
                      onClick={() => setCheckoutNotice(plan.name)}
                    >
                      <span>{plan.ctaLabel}</span>
                    </button>
                  )}
                </article>
              );
            })}
          </div>

          {checkoutNotice && (
            <div role="status" className="ep-notice">
              <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
              <p>
                Direct checkout for <strong>{checkoutNotice}</strong> opens shortly. Download{' '}
                <a href={R2_INSTALLER_URL} download={R2_INSTALLER_FILENAME}>
                  Free Starter
                </a>{' '}
                today or{' '}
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

          {/* Collapsible Feature Comparison Table */}
          <details className="hm-compare-details gsap-reveal">
            <summary>
              <span>Compare all plan features</span>
              <ChevronDown className="w-4 h-4 hm-chev" aria-hidden="true" />
            </summary>
            <div className="cmp-wrap sp-dark-table-wrap" role="region" aria-label="Plan feature comparison" tabIndex={0}>
              <table className="sp-table hm-cmp-table">
                <thead>
                  <tr>
                    <th scope="col">Feature</th>
                    <th scope="col">Free Starter</th>
                    <th scope="col">Personal Pro</th>
                    <th scope="col">Cloud+</th>
                    <th scope="col">Clinic Air-Gap</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature}>
                      <th scope="row">{row.feature}</th>
                      <td>{row.free}</td>
                      <td>{row.personal}</td>
                      <td>{row.cloudPlus}</td>
                      <td>{row.clinic}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>

          <p className="hm-pricing-foot">
            14-day money-back guarantee · Works offline · Already purchased?{' '}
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
       * BAND 5 — CALM CLOSING DOWNLOAD CTA
       * ===================================================================== */}
      <section className="hm-close-band">
        <div className="wrap hm-close-inner gsap-reveal">
          <h2>Take back your files.</h2>
          <p>Download GhostBrain for Windows and ask your first private question in minutes.</p>
          <MagneticDownloadLink className="ed-cream-btn">
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Download for Windows — Free</span>
          </MagneticDownloadLink>
          <a
            href="/download"
            className="hm-close-meta"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/download');
            }}
          >
            v{R2_INSTALLER_VERSION} · {R2_INSTALLER_SIZE_MB} · Checksums &amp; macOS status &rarr;
          </a>
        </div>
      </section>
    </div>
  );
};
