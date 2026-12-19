import { AlertCircle, X } from 'lucide-react';
import { Button, IconButton } from '../../../../../web/src/ui';
import type { UserSafeError } from '../errors';

export interface UserErrorBannerProps {
  error: UserSafeError | null;
  onAction?: (error: UserSafeError) => void;
  onDismiss?: () => void;
  className?: string;
}

export function UserErrorBanner({ error, onAction, onDismiss, className = '' }: UserErrorBannerProps) {
  if (!error) return null;

  return (
    <div
      role="alert"
      className={`gb-alert gb-user-error-banner ${className}`.trim()}
      data-tone="error"
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: '0.75rem',
        padding: '0.85rem 1rem',
        borderRadius: '10px',
        marginBlock: '0.5rem'
      }}
    >
      <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ margin: 0, lineHeight: 1.45, fontSize: '0.875rem' }}>{error.userMessage}</p>
        {error.actionLabel && onAction && (
          <div style={{ marginTop: '0.6rem' }}>
            <Button variant="secondary" onClick={() => onAction(error)}>
              {error.actionLabel}
            </Button>
          </div>
        )}
      </div>
      {onDismiss && (
        <IconButton label="Dismiss message" variant="ghost" onClick={onDismiss}>
          <X size={16} />
        </IconButton>
      )}
    </div>
  );
}
