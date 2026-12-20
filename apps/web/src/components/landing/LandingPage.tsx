import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  Cpu,
  Download,
  FileText,
  KeyRound,
  Lock,
  Menu,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import {
  CHECKOUT_URLS,
  PREVIEW_DOCUMENTS,
  R2_INSTALLER_FILENAME,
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
  { label: 'Security', href: '/security', route: '/security' as SiteRoute },
  { label: 'Pricing', href: '/#pricing', route: null },
  { label: 'Remote', href: '/remote', route: '/remote' as SiteRoute },
] as const;

const CHIP_LABELS = ['Contract term', 'Q4 IT budget', 'Clinic privacy rule'] as const;

const THREE_CARD_PLANS = [
  {
    id: 'FREE_STARTER',
    name: 'Free Starter',
    price: '$0',
    period: 'forever',
    tagline: 'Try GhostBrain on one folder. No account required.',
    ctaLabel: 'Download Free',
    bullets: [
      '1 watched folder',
      'Unlimited local search',
      'Cited answers from your files',
    ],
  },
  {
    id: 'PERSONAL',
    name: 'Personal Pro',
    badge: 'Popular',
    featured: true,
    price: '$49',
    period: '/ year',
    tagline: 'Unlimited local workspace for everyday work.',
    ctaLabel: 'Get Personal Pro',
    checkoutKey: 'personal' as const,
    bullets: [
      'Unlimited watched folders & drives',
      'In-place .docx & .xlsx edits (.bak backups)',
      'All hardware engine tiers unlocked',
      'Works 100% offline — zero phone-home',
    ],
  },
  {
    id: 'CLINIC',
    name: 'Clinic Air-Gap',
    price: '$199',
    period: '/ year',
    tagline: 'Strict offline isolation for clinics and legal teams.',
    ctaLabel: 'Get Clinic License',
    checkoutKey: 'clinic' as const,
    bullets: [
      'Hard Air-Gap Lock (network disabled)',
      'AES-256 encrypted local database',
      'Local activity audit trail',
      'Works 100% offline — zero phone-home',
    ],
  },
] as const;

export const SiteHeader: React.FC<{
  currentRoute: SiteRoute;
  onNavigate: (route: SiteRoute | string) => void;
  onEnterRemote: () => void;
}> = ({ currentRoute, onNavigate, onEnterRemote }) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);
  const firstLinkRef = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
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
      <header className={`gb-header ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="wrap gb-header-inner">
          <a
            href="/"
            className="site-brand"
            aria-label="GhostBrain Home"
            onClick={(e) => handleNav(e, '/')}
          >
            <img
              src="/assets/logo.png"
              alt=""
              width={26}
              height={26}
              className="gb-brand-glyph"
            />
            <span>GhostBrain</span>
          </a>

          <nav className="gb-header-nav" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.label}
                href={item.href}
                aria-current={item.route === currentRoute ? 'page' : undefined}
                onClick={(e) => handleNav(e, item.href)}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="gb-header-actions">
            <a
              href={R2_INSTALLER_URL}
              download={R2_INSTALLER_FILENAME}
              className="gb-header-cta"
            >
              <span>Download</span>
            </a>

            <button
              ref={menuBtnRef}
              type="button"
              className="gb-menu-toggle"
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
          className="gb-drawer-backdrop"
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
            className="gb-mobile-drawer"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="gb-mobile-drawer-head">
              <span className="site-brand">
                <img
                  src="/assets/logo.png"
                  alt=""
                  width={24}
                  height={24}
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
                  menuBtnRef.current?.focus();
                }}
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <nav className="gb-mobile-drawer-nav" aria-label="Mobile site links">
              {NAV_ITEMS.map((item, idx) => (
                <a
                  key={item.label}
                  ref={idx === 0 ? firstLinkRef : undefined}
                  href={item.href}
                  aria-current={item.route === currentRoute ? 'page' : undefined}
                  onClick={(e) => handleNav(e, item.href)}
                >
                  <span>{item.label}</span>
                  <ArrowRight className="w-4 h-4 opacity-60" aria-hidden="true" />
                </a>
              ))}
              <a href="/claim" onClick={(e) => handleNav(e, '/claim')}>
                <span>Claim Key</span>
                <ArrowRight className="w-4 h-4 opacity-60" aria-hidden="true" />
              </a>
            </nav>

            <div className="gb-mobile-drawer-foot">
              <a
                href={R2_INSTALLER_URL}
                download={R2_INSTALLER_FILENAME}
                className="btn-mag w-full"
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
    <footer className="gb-footer">
      <div className="wrap gb-footer-row">
        <a
          href="/"
          className="site-brand"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
        >
          <img
            src="/assets/logo.png"
            alt=""
            width={22}
            height={22}
            className="gb-brand-glyph sm"
          />
          <span>GhostBrain</span>
        </a>

        <nav className="gb-footer-nav" aria-label="Footer navigation">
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
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [citePulse, setCitePulse] = useState<boolean>(false);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);

  const doc = PREVIEW_DOCUMENTS[activeIdx] ?? PREVIEW_DOCUMENTS[0];

  const triggerCiteFocus = () => {
    setCitePulse(false);
    window.requestAnimationFrame(() => {
      setCitePulse(true);
      window.setTimeout(() => setCitePulse(false), 900);
    });
  };

  return (
    <>
      {/* 1. HERO — OBSIDIAN, CALM, SINGLE-COLUMN, UNMISTAKABLE */}
      <section className="gb-hero" id="home">
        <div className="wrap gb-hero-inner">
          <div className="gb-eyebrow-pill">
            <span className="gb-emerald-dot" aria-hidden="true" />
            <span>Private Offline AI for Windows</span>
          </div>

          <h1 className="gb-hero-h1">
            Your files. Your AI.
            <br />
            Never in the cloud.
          </h1>

          <p className="gb-hero-sub">
            Ask anything across your contracts, PDFs, and spreadsheets — every answer opens the exact passage behind it.
          </p>

          <a
            href={R2_INSTALLER_URL}
            download={R2_INSTALLER_FILENAME}
            className="btn-mag gb-hero-cta"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Download for Windows</span>
          </a>

          <p className="gb-hero-trust">
            Windows 10/11 · Free · 100% Offline · No account required
          </p>

          <a
            href="#showcase"
            className="gb-hero-quiet"
            onClick={(e) => {
              e.preventDefault();
              document
                .getElementById('showcase')
                ?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            <span>See how it works</span>
            <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* 2. ONE "WOW" FLOATING 2-PANE PRODUCT SHOWCASE */}
      <section className="gb-showcase-sec" id="showcase">
        <div className="wrap">
          <div className="gb-chip-row" role="tablist" aria-label="Example queries">
            {PREVIEW_DOCUMENTS.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={activeIdx === idx}
                className={`gb-chip ${activeIdx === idx ? 'is-active' : ''}`}
                onClick={() => setActiveIdx(idx)}
              >
                {CHIP_LABELS[idx] ?? item.pillLabel}
              </button>
            ))}
          </div>

          <div className="gb-app-shell" role="tabpanel">
            <div className="gb-app-chrome">
              <div className="gb-chrome-dots" aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
              <div className="gb-chrome-file">
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{doc.name}</span>
              </div>
              <div className="gb-chrome-status">
                <Lock className="w-3 h-3" aria-hidden="true" />
                <span>Local</span>
              </div>
            </div>

            <div className="gb-app-panes" key={doc.id}>
              <div className="gb-pane-left">
                <div className="gb-q-label">Question</div>
                <p className="gb-q-text">{doc.prompt}</p>

                <div className="gb-a-meta">
                  <span>GhostBrain</span>
                  <span className="gb-a-sep" aria-hidden="true">·</span>
                  <span className="gb-a-speed">&lt; 20 ms · Local</span>
                </div>

                <p className="gb-a-text">
                  {doc.answerLead}
                  <strong>{doc.answerHighlight}</strong>
                  {doc.answerTail}
                </p>

                <button
                  type="button"
                  className="gb-s1-pill"
                  onClick={triggerCiteFocus}
                >
                  <span>[S1]</span>
                  <span>
                    {doc.name} · {doc.sectionLabel}
                  </span>
                </button>
              </div>

              <div className={`gb-pane-right ${citePulse ? 'is-pulsing' : ''}`}>
                <div className="gb-doc-head">
                  <span className="gb-doc-sec">{doc.sectionLabel}</span>
                  <span className="gb-doc-type">{doc.type}</span>
                </div>
                <h2 className="gb-doc-title">{doc.sectionHeading}</h2>
                <blockquote className="gb-doc-excerpt">
                  {doc.excerptBefore}
                  <mark>{doc.excerptHighlight}</mark>
                  {doc.excerptAfter}
                </blockquote>
                <div className="gb-doc-path">
                  {doc.folder} / {doc.name}
                </div>
              </div>
            </div>

            <div className="gb-app-foot">
              <span>0 KB uploaded</span>
              <span aria-hidden="true">·</span>
              <span>100% on-device</span>
              <span aria-hidden="true">·</span>
              <span>Auto .bak safe edits</span>
            </div>
          </div>
        </div>
      </section>

      {/* 3. BORDERLESS 3-PILLAR TRUST STRIP */}
      <section className="gb-pillars-sec" aria-label="Core pillars">
        <div className="wrap gb-pillars-grid">
          <div className="gb-pillar">
            <ShieldCheck className="gb-pillar-ico" aria-hidden="true" />
            <h2>100% Offline Privacy</h2>
            <p>
              Files stay inside folders you choose. Zero cloud uploads, zero telemetry, zero accounts.
            </p>
            <a
              href="/security"
              className="gb-pillar-link"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/security');
              }}
            >
              <span>Security details</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>

          <div className="gb-pillar">
            <Cpu className="gb-pillar-ico" aria-hidden="true" />
            <h2>Built for Your PC</h2>
            <p>
              Auto-tunes to your RAM with a 2 GB OS safety floor so your laptop stays effortless.
            </p>
            <a
              href="/hardware"
              className="gb-pillar-link"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/hardware');
              }}
            >
              <span>Hardware specs</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>

          <div className="gb-pillar">
            <Smartphone className="gb-pillar-ico" aria-hidden="true" />
            <h2>Encrypted Mobile Remote</h2>
            <p>
              Query your desktop securely from your phone via one-scan QR pairing. Nothing stays on mobile.
            </p>
            <a
              href="/remote"
              className="gb-pillar-link"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/remote');
              }}
            >
              <span>Open remote</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      {/* 4. ULTRA-CLEAN PRICING (3 CARDS + CLOUD+ ADD-ON BAR) */}
      <section className="gb-pricing-sec" id="pricing">
        <div className="wrap">
          <div className="gb-sec-head">
            <h2>Simple licensing.</h2>
            <p>Start free forever. Upgrade only if you need more folders or air-gap controls.</p>
          </div>

          <div className="gb-plans-3">
            {THREE_CARD_PLANS.map((plan) => {
              const checkoutUrl =
                'checkoutKey' in plan ? CHECKOUT_URLS[plan.checkoutKey] : '';
              const isFeatured = 'featured' in plan && plan.featured;

              return (
                <article
                  key={plan.id}
                  className={`gb-plan-card ${isFeatured ? 'is-featured' : ''}`}
                >
                  <div className="gb-plan-top">
                    <h3>{plan.name}</h3>
                    {'badge' in plan && plan.badge && (
                      <span className="gb-plan-badge">{plan.badge}</span>
                    )}
                  </div>

                  <div className="gb-plan-price">
                    <strong>{plan.price}</strong>
                    <span>{plan.period}</span>
                  </div>

                  <p className="gb-plan-tag">{plan.tagline}</p>

                  <ul className="gb-plan-list">
                    {plan.bullets.map((b) => (
                      <li key={b}>
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>

                  {plan.id === 'FREE_STARTER' ? (
                    <a
                      href={R2_INSTALLER_URL}
                      download={R2_INSTALLER_FILENAME}
                      className="gb-plan-btn"
                    >
                      <span>{plan.ctaLabel}</span>
                    </a>
                  ) : checkoutUrl ? (
                    <a
                      href={checkoutUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`gb-plan-btn ${isFeatured ? 'is-primary' : ''}`}
                    >
                      <span>{plan.ctaLabel}</span>
                      <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      className={`gb-plan-btn ${isFeatured ? 'is-primary' : ''}`}
                      onClick={() => setCheckoutNotice(plan.name)}
                    >
                      <span>{plan.ctaLabel}</span>
                    </button>
                  )}
                </article>
              );
            })}
          </div>

          {/* Sleek 1-line Cloud+ add-on bar */}
          <div className="gb-addon-bar">
            <div className="gb-addon-copy">
              <strong>Cloud+</strong>
              <span className="gb-addon-price">$4 / mo</span>
              <span className="gb-addon-desc">
                Personal Pro + Hosted Encrypted Mobile Remote
              </span>
            </div>
            {CHECKOUT_URLS.cloudPlus ? (
              <a
                href={CHECKOUT_URLS.cloudPlus}
                target="_blank"
                rel="noopener noreferrer"
                className="gb-addon-cta"
              >
                <span>Add Cloud+</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            ) : (
              <button
                type="button"
                className="gb-addon-cta"
                onClick={() => setCheckoutNotice('Cloud+')}
              >
                <span>Subscribe to Cloud+</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {checkoutNotice && (
            <div role="status" className="gb-checkout-inline">
              <KeyRound className="w-4 h-4 text-[#4ADE80] shrink-0" aria-hidden="true" />
              <p>
                Online checkout for <strong>{checkoutNotice}</strong> is opening shortly. Download{' '}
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
                className="gb-inline-close"
                onClick={() => setCheckoutNotice(null)}
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          <p className="gb-pricing-foot">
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

      {/* 5. MINIMAL CLOSING CTA */}
      <section className="gb-close-sec">
        <div className="wrap gb-close-inner">
          <h2>Take back your files.</h2>
          <a
            href={R2_INSTALLER_URL}
            download={R2_INSTALLER_FILENAME}
            className="btn-mag gb-hero-cta"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Download for Windows — Free</span>
          </a>
          <a
            href="/download"
            className="gb-close-meta"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/download');
            }}
          >
            v{R2_INSTALLER_VERSION} · Checksums &amp; macOS status &rarr;
          </a>
        </div>
      </section>
    </>
  );
};
