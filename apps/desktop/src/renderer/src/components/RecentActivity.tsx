import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FolderOpen,
  FileEdit,
  Search,
  Cpu,
  Settings,
  ArrowRight,
  Trash2,
  RefreshCw,
  MessageSquare
} from 'lucide-react';
import type { ActivityCategory, ActivityEvent } from '@ghostbrain/shared-types';
import { Alert, Badge, Button, Dialog, EmptyState } from '../../../../../web/src/ui';

type FilterTab = 'all' | ActivityCategory;

const FILTER_PILLS: Array<{ id: FilterTab; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'indexed', label: 'Indexed' },
  { id: 'modified', label: 'Modified' },
  { id: 'search', label: 'Searches' },
  { id: 'model', label: 'Models' },
  { id: 'system', label: 'System' }
];

const CATEGORY_META: Record<
  ActivityCategory,
  { label: string; Icon: typeof FolderOpen; tone: 'success' | 'warning' | undefined; colorClass: string }
> = {
  indexed: { label: 'Indexed', Icon: FolderOpen, tone: 'success', colorClass: 'is-indexed' },
  modified: { label: 'Modified', Icon: FileEdit, tone: 'warning', colorClass: 'is-modified' },
  search: { label: 'Search', Icon: Search, tone: undefined, colorClass: 'is-search' },
  model: { label: 'Model', Icon: Cpu, tone: 'success', colorClass: 'is-model' },
  system: { label: 'System', Icon: Settings, tone: undefined, colorClass: 'is-system' }
};

function formatTime(ts?: number): string {
  if (!ts || !Number.isFinite(ts)) return 'Time unavailable';
  const date = new Date(ts);
  return Number.isFinite(date.getTime()) ? date.toLocaleString() : 'Time unavailable';
}

export function RecentActivity({
  active,
  onOpenMessage,
  onOpenFile
}: {
  active: boolean;
  onOpenMessage: (id: string) => void;
  onOpenFile?: (path: string) => void;
}) {
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [confirmClear, setConfirmClear] = useState(false);

  const loadActivities = useCallback(async () => {
    setLoading(true);
    try {
      if (window.ghostbrain?.listActivity) {
        const list = await window.ghostbrain.listActivity({ limit: 300 });
        setEvents(Array.isArray(list) ? list : []);
        setError('');
        return;
      }
      if (window.ghostbrain?.getChatHistory) {
        const rows = await window.ghostbrain.getChatHistory();
        const mapped: ActivityEvent[] = (Array.isArray(rows) ? rows : [])
          .filter((r) => r.role === 'user')
          .slice(-30)
          .reverse()
          .map((m) => ({
            id: m.id,
            category: 'search',
            title: 'Asked GhostBrain',
            detail: String(m.content || '').replace(/\s+/g, ' ').slice(0, 160),
            messageId: m.id,
            createdAt: Number(m.createdAt || Date.now())
          }));
        setEvents(mapped);
        setError('');
        return;
      }
      setError('Restart GhostBrain to reconnect to saved activity.');
    } catch {
      setError('Saved activity could not be loaded. Try opening this page again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!active) return;
    void loadActivities();
  }, [active, loadActivities]);

  // Live updates whenever anything happens anywhere in the app
  useEffect(() => {
    if (!window.ghostbrain?.onActivityRecorded) return;
    const unsub = window.ghostbrain.onActivityRecorded((entry) => {
      if (!entry?.id) return;
      setEvents((prev) => {
        if (prev.some((item) => item.id === entry.id)) return prev;
        return [entry, ...prev].slice(0, 300);
      });
    });
    return () => unsub?.();
  }, []);

  const counts = useMemo(() => {
    const map: Record<FilterTab, number> = {
      all: events.length,
      indexed: 0,
      modified: 0,
      search: 0,
      model: 0,
      system: 0
    };
    for (const ev of events) {
      if (ev.category in map) map[ev.category]++;
    }
    return map;
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return events.filter((ev) => {
      if (filter !== 'all' && ev.category !== filter) return false;
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        (ev.detail || '').toLowerCase().includes(q) ||
        (ev.targetPath || '').toLowerCase().includes(q)
      );
    });
  }, [events, filter, query]);

  const handleClear = async () => {
    try {
      if (window.ghostbrain?.clearActivity) {
        await window.ghostbrain.clearActivity();
      }
      setEvents([]);
      setConfirmClear(false);
    } catch {
      setError('Could not clear activity history. Please try again.');
      setConfirmClear(false);
    }
  };

  return (
    <section className="gb-destination gb-management" data-purpose="activities-view">
      <header>
        <div>
          <h1>Activities</h1>
          <p>
            Real-time log of documents indexed, edits saved, searches run, model switches, and workspace changes —
            stored strictly on this computer.
          </p>
        </div>
        <div className="gb-row">
          <Button variant="secondary" onClick={() => void loadActivities()} disabled={loading}>
            <RefreshCw size={14} aria-hidden="true" /> Refresh
          </Button>
          {events.length > 0 && window.ghostbrain?.clearActivity && (
            <Button variant="secondary" onClick={() => setConfirmClear(true)}>
              <Trash2 size={14} aria-hidden="true" /> Clear log
            </Button>
          )}
        </div>
      </header>

      <div className="gb-activity-toolbar">
        <div className="gb-activity-pills" role="tablist" aria-label="Filter activities by category">
          {FILTER_PILLS.map((pill) => (
            <button
              key={pill.id}
              type="button"
              role="tab"
              aria-selected={filter === pill.id}
              data-purpose={`activity-filter-${pill.id}`}
              className={`gb-activity-pill ${filter === pill.id ? 'is-active' : ''}`}
              onClick={() => setFilter(pill.id)}
            >
              <span>{pill.label}</span>
              <span className="gb-activity-pill-count">{counts[pill.id]}</span>
            </button>
          ))}
        </div>

        <div className="gb-file-search-wrap" style={{ maxWidth: '280px' }}>
          <Search size={14} className="gb-file-search-icon" aria-hidden="true" />
          <input
            type="search"
            className="gb-file-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter activity…"
            aria-label="Filter activities"
          />
        </div>
      </div>

      {error ? (
        <Alert tone="error" title="Activity unavailable">
          {error}
        </Alert>
      ) : loading ? (
        <p role="status">Loading workspace activity…</p>
      ) : filteredEvents.length > 0 ? (
        <ol className="gb-compact-activity" data-purpose="activity-feed-list">
          {filteredEvents.map((ev) => {
            const meta = CATEGORY_META[ev.category] || CATEGORY_META.system;
            const Icon = meta.Icon;
            const iso =
              ev.createdAt && Number.isFinite(new Date(ev.createdAt).getTime())
                ? new Date(ev.createdAt).toISOString()
                : undefined;
            return (
              <li key={ev.id} className="gb-activity-row" data-activity-category={ev.category}>
                <span className={`gb-activity-icon-badge ${meta.colorClass}`} aria-hidden="true">
                  <Icon size={17} />
                </span>
                <div className="gb-activity-row-body">
                  <div className="gb-activity-row-head">
                    <strong>{ev.title}</strong>
                    <Badge tone={ev.status === 'warning' ? 'warning' : meta.tone}>{meta.label}</Badge>
                  </div>
                  {ev.detail && <p>{ev.detail}</p>}
                  <time dateTime={iso}>{formatTime(ev.createdAt)}</time>
                </div>
                <div className="gb-activity-row-actions">
                  {ev.targetPath && onOpenFile && ev.category === 'modified' && (
                    <Button
                      variant="secondary"
                      onClick={() => onOpenFile(ev.targetPath!)}
                      aria-label={`Open ${ev.title}`}
                    >
                      Open
                    </Button>
                  )}
                  {ev.messageId && (
                    <Button
                      variant="ghost"
                      aria-label="Open conversation"
                      onClick={() => onOpenMessage(ev.messageId!)}
                    >
                      <MessageSquare size={15} aria-hidden="true" />
                      <ArrowRight size={15} aria-hidden="true" />
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <EmptyState title={events.length ? 'No matching activity' : 'No activity recorded yet'}>
          {events.length
            ? 'Try choosing another category pill or clearing your search filter.'
            : 'Index a folder, save a document edit, ask GhostBrain a question, download a model, or pair a device — every event will appear here automatically.'}
        </EmptyState>
      )}

      <p className="gb-management-note">
        Stored locally inside your GhostBrain data directory (capped at the latest 500 events). Nothing is uploaded.
      </p>

      <Dialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Clear activity log?"
        description="This clears your saved event history only. Your documents, search indexes, and conversations are not affected."
      >
        <div className="gb-row">
          <Button variant="secondary" onClick={() => setConfirmClear(false)}>
            Keep log
          </Button>
          <Button variant="danger" onClick={() => void handleClear()}>
            Clear log
          </Button>
        </div>
      </Dialog>
    </section>
  );
}
