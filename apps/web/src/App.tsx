import React, { useCallback, useEffect, useState } from 'react';
import { SiteLayout, HomePageContent } from './components/landing/LandingPage';
import {
  HardwarePageView,
  SecurityPageView,
  DownloadAndQuickstartView,
  LegalPageView,
} from './components/landing/SecondaryPages';
import {
  WhyGhostBrainPage,
  UseCasesPage,
  HowItWorksPage,
  DocsHubPage,
} from './components/landing/ProductGuidePages';
import { SiteRoute } from './components/landing/siteData';
import RemoteExperience from './components/remote/RemoteExperience';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { ClaimPage } from './components/claim/ClaimPage';

const VALID_SITE_ROUTES: ReadonlySet<string> = new Set([
  '/',
  '/why-ghostbrain',
  '/use-cases',
  '/how-it-works',
  '/docs',
  '/hardware',
  '/security',
  '/download',
  '/quickstart',
  '/privacy',
  '/terms',
  '/refunds',
  '/claim',
  '/remote',
]);

function normalizePathname(rawPath: string): SiteRoute {
  const cleaned = rawPath.replace(/\/+$/, '') || '/';
  if (cleaned === '/pricing') {
    return '/';
  }
  if (VALID_SITE_ROUTES.has(cleaned)) {
    return cleaned as SiteRoute;
  }
  return '/';
}

function isPricingPath(pathname: string): boolean {
  return (pathname.replace(/\/+$/, '') || '/') === '/pricing';
}

function resolveInitialRoute(): SiteRoute {
  const { pathname, search, hash } = window.location;
  const params = new URLSearchParams(search);
  if (
    pathname.startsWith('/remote') ||
    hash.startsWith('#/remote') ||
    params.get('view') === 'remote' ||
    Boolean(params.get('session') || params.get('s') || hash.includes('token='))
  ) {
    return '/remote';
  }
  return normalizePathname(pathname);
}

function scrollToSectionId(sectionId: string) {
  let attempts = 0;
  const tryScroll = () => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (attempts < 8) {
      attempts += 1;
      window.requestAnimationFrame(tryScroll);
    }
  };
  window.requestAnimationFrame(tryScroll);
}

export function App() {
  const [route, setRoute] = useState<SiteRoute>(() => resolveInitialRoute());

  const redirectPricingIfNeeded = useCallback(() => {
    if (isPricingPath(window.location.pathname)) {
      window.history.replaceState({}, '', '/#pricing');
      setRoute('/');
      scrollToSectionId('pricing');
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    if (!redirectPricingIfNeeded()) {
      const hash = window.location.hash;
      if (resolveInitialRoute() === '/' && hash && hash.length > 1 && !hash.startsWith('#/')) {
        scrollToSectionId(hash.slice(1));
      }
    }

    const syncRoute = () => {
      if (redirectPricingIfNeeded()) return;
      setRoute(resolveInitialRoute());
      const hash = window.location.hash;
      if (resolveInitialRoute() === '/' && hash && hash.length > 1 && !hash.startsWith('#/')) {
        scrollToSectionId(hash.slice(1));
      }
    };

    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, [redirectPricingIfNeeded]);

  const navigate = useCallback((nextRoute: SiteRoute | string) => {
    if (nextRoute === '/pricing' || nextRoute === '/#pricing') {
      if (window.location.pathname !== '/' || window.location.hash !== '#pricing') {
        window.history.pushState({}, '', '/#pricing');
      }
      setRoute('/');
      scrollToSectionId('pricing');
      return;
    }

    if (nextRoute.startsWith('/#')) {
      const targetId = nextRoute.slice(2);
      if (window.location.pathname !== '/' || window.location.hash !== `#${targetId}`) {
        window.history.pushState({}, '', nextRoute);
      }
      setRoute('/');
      scrollToSectionId(targetId);
      return;
    }

    const normalized = normalizePathname(nextRoute);
    if (window.location.pathname !== normalized || window.location.hash) {
      window.history.pushState({}, '', normalized);
    }
    setRoute(normalized);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  if (route === '/remote') {
    return (
      <ErrorBoundary scope="remote-companion" variant="light">
        <RemoteExperience />
      </ErrorBoundary>
    );
  }

  return (
    <SiteLayout
      currentRoute={route}
      onNavigate={navigate}
      onEnterRemote={() => navigate('/remote')}
    >
      {route === '/' && <HomePageContent onNavigate={navigate} />}
      {route === '/why-ghostbrain' && <WhyGhostBrainPage onNavigate={navigate} />}
      {route === '/use-cases' && <UseCasesPage onNavigate={navigate} />}
      {route === '/how-it-works' && <HowItWorksPage onNavigate={navigate} />}
      {route === '/docs' && <DocsHubPage onNavigate={navigate} />}
      {route === '/hardware' && <HardwarePageView onNavigate={navigate} />}
      {route === '/security' && <SecurityPageView onNavigate={navigate} />}
      {route === '/download' && (
        <DownloadAndQuickstartView mode="download" onNavigate={navigate} />
      )}
      {route === '/quickstart' && (
        <DownloadAndQuickstartView mode="quickstart" onNavigate={navigate} />
      )}
      {route === '/privacy' && (
        <LegalPageView kind="privacy" onNavigate={navigate} />
      )}
      {route === '/terms' && (
        <LegalPageView kind="terms" onNavigate={navigate} />
      )}
      {route === '/refunds' && (
        <LegalPageView kind="refunds" onNavigate={navigate} />
      )}
      {route === '/claim' && <ClaimPage onNavigate={navigate} />}
    </SiteLayout>
  );
}

export default App;
