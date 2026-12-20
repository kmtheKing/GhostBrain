import React, { useEffect, useState } from 'react';
import { SiteLayout, HomePageContent } from './components/landing/LandingPage';
import {
  HardwarePageView,
  PricingPageView,
  SecurityPageView,
  DownloadAndQuickstartView,
  LegalPageView,
} from './components/landing/SecondaryPages';
import { SiteRoute } from './components/landing/siteData';
import RemoteExperience from './components/remote/RemoteExperience';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { ClaimPage } from './components/claim/ClaimPage';

const VALID_SITE_ROUTES: ReadonlySet<string> = new Set([
  '/',
  '/hardware',
  '/pricing',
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
  if (VALID_SITE_ROUTES.has(cleaned)) {
    return cleaned as SiteRoute;
  }
  return '/';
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

export function App() {
  const [route, setRoute] = useState<SiteRoute>(() => resolveInitialRoute());

  useEffect(() => {
    const syncRoute = () => setRoute(resolveInitialRoute());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  const navigate = (nextRoute: SiteRoute) => {
    if (window.location.pathname !== nextRoute) {
      window.history.pushState({}, '', nextRoute);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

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
      {route === '/hardware' && <HardwarePageView onNavigate={navigate} />}
      {route === '/pricing' && <PricingPageView onNavigate={navigate} />}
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
