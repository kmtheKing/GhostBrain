import { useRef } from 'react';
import { ArrowUp, Square } from 'lucide-react';
import { Button } from '../../../../../web/src/ui';

export function Composer({
  value,
  onChange,
  onSubmit,
  onStop,
  busy,
  modelReady
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onStop?: () => void;
  busy: boolean;
  modelReady: boolean;
}) {
  const composing = useRef(false);
  return (
    <div className="gb-composer-wrap">
      <form
        className="gb-composer"
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy) onSubmit();
        }}
      >
        <textarea
          aria-label="Ask GhostBrain"
          aria-describedby="composer-help"
          rows={2}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={
            modelReady
              ? 'Ask about your documents, compare files, or draft a summary…'
              : 'Search deadlines, notes, numbers, or filenames…'
          }
          onCompositionStart={() => {
            composing.current = true;
          }}
          onCompositionEnd={() => {
            composing.current = false;
          }}
          onKeyDown={(event) => {
            if (
              event.key === 'Enter' &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing &&
              !composing.current
            ) {
              event.preventDefault();
              if (!busy && value.trim()) onSubmit();
            }
          }}
        />
        <div className="gb-composer-actions">
          <span id="composer-help">
            {busy
              ? 'Generating answer… click Stop to cancel'
              : `Enter to ${modelReady ? 'send' : 'search'} · Shift+Enter for a new line`}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {busy && onStop ? (
              <Button
                type="button"
                variant="secondary"
                className="gb-stop-btn"
                data-purpose="stop-stream-btn"
                aria-label="Stop generating"
                onClick={onStop}
              >
                <Square size={12} fill="currentColor" aria-hidden="true" />
                Stop
              </Button>
            ) : (
              <Button type="submit" disabled={!value.trim() || busy} aria-busy={busy || undefined}>
                {busy ? 'Working…' : modelReady ? 'Send' : 'Search'}
                <ArrowUp size={16} aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
