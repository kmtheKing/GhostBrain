import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';

window.addEventListener('error', (event) => {
  void window.ghostbrain?.reportRendererError?.({
    scope: 'window:error',
    message: event.error?.message || event.message || 'Unhandled renderer error',
    stack: event.error?.stack
  });
});

window.addEventListener('unhandledrejection', (event) => {
  const reason = event.reason;
  void window.ghostbrain?.reportRendererError?.({
    scope: 'window:unhandledrejection',
    message: reason instanceof Error ? reason.message : String(reason || 'Unhandled promise rejection'),
    stack: reason instanceof Error ? reason.stack : undefined
  });
});

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <ErrorBoundary scope="desktop-shell">
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
