import React from 'react';
import { Button } from '../../../../../web/src/ui';

interface ErrorBoundaryProps {
  scope: string;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    try {
      void window.ghostbrain?.reportRendererError?.({
        scope: this.props.scope,
        message: error?.message || 'Unexpected renderer error',
        stack: error?.stack,
        componentStack: info?.componentStack || undefined
      });
    } catch {
      // Never throw inside ErrorBoundary reporting
    }
    try {
      console.error('[GhostBrain UI Boundary]', this.props.scope, error);
    } catch {}
  }

  private handleReload = (): void => {
    this.setState({ hasError: false });
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="gb-ui"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: '2.5rem 1.5rem',
            minHeight: '260px',
            gap: '0.75rem'
          }}
        >
          <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600 }}>
            This view hit an unexpected snag
          </h2>
          <p style={{ margin: 0, maxWidth: '38ch', opacity: 0.8, lineHeight: 1.5 }}>
            Your local files and conversations are safe. Reload this view to keep working.
          </p>
          <div style={{ marginTop: '0.5rem' }}>
            <Button onClick={this.handleReload}>Reload View</Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
