import { AlertCircle, X } from 'lucide-react';
import type { UserSafeError } from '../../lib/errors';

export interface UserErrorBannerProps {
  error: UserSafeError | null;
  onAction?: (error: UserSafeError) => void;
  onDismiss?: () => void;
  variant?: 'dark' | 'light';
  className?: string;
}

export function UserErrorBanner({
  error,
  onAction,
  onDismiss,
  variant = 'light',
  className = ''
}: UserErrorBannerProps) {
  if (!error) return null;

  const isDark = variant === 'dark';

  return (
    <div
      role="alert"
      className={className}
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: '10px',
        padding: '12px 14px',
        borderRadius: '10px',
        border: isDark ? '1px solid rgba(248,113,113,0.4)' : '1px solid #f0b8b8',
        background: isDark ? '#241819' : '#fdf2f2',
        color: isDark ? '#f6eeee' : '#5f2020'
      }}
    >
      <AlertCircle
        size={18}
        aria-hidden="true"
        style={{
          flexShrink: 0,
          marginTop: '2px',
          color: isDark ? '#f87171' : '#b42318'
        }}
      />
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.45 }}>{error.userMessage}</p>
        {error.actionLabel && onAction && (
          <button
            type="button"
            onClick={() => onAction(error)}
            style={{
              marginTop: '8px',
              padding: '6px 12px',
              borderRadius: '7px',
              border: isDark ? '1px solid rgba(244,241,234,0.35)' : '1px solid #d7a6a6',
              background: isDark ? '#f4f1ea' : '#ffffff',
              color: isDark ? '#1a1e19' : '#4a1818',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            {error.actionLabel}
          </button>
        )}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          style={{
            background: 'transparent',
            border: 'none',
            padding: '2px',
            color: 'inherit',
            opacity: 0.7,
            cursor: 'pointer',
            flexShrink: 0
          }}
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}
