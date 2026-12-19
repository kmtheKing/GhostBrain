import React from 'react';
import { logWebDiagnostic } from '../../lib/errors';

interface ErrorBoundaryProps {
  scope: string;
  variant?: 'dark' | 'light';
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
    logWebDiagnostic(this.props.scope, error, {
      componentStack: info?.componentStack || undefined
    });
  }

  private handleReload = (): void => {
    this.setState({ hasError: false });
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      const isDark = this.props.variant !== 'light';
      return (
        <div
          role="alert"
          style={{
            minHeight: '50vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: '48px 24px',
            background: isDark ? '#111412' : '#fbfaf7',
            color: isDark ? '#f5f3ee' : '#222820',
            gap: '12px'
          }}
        >
          <h2 style={{ margin: 0, fontFamily: 'Georgia, serif', fontSize: '28px', fontWeight: 400 }}>
            This view hit an unexpected snag
          </h2>
          <p style={{ margin: 0, maxWidth: '40ch', fontSize: '14px', lineHeight: 1.5, opacity: 0.8 }}>
            Nothing on your device was changed. Reload this view to pick up where you left off.
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            style={{
              marginTop: '8px',
              padding: '10px 20px',
              borderRadius: '999px',
              border: 'none',
              background: isDark ? '#f4f1ea' : '#20241e',
              color: isDark ? '#1a1e19' : '#fbfaf7',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            Reload View
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
