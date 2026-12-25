import { useCallback, useEffect, useMemo, useState } from 'react';
import { FolderOpen, Plus, RefreshCw, Pause, Play, FileText, FileSpreadsheet, BookOpen, Edit3, Search } from 'lucide-react';
import { Badge, Button, Dialog, EmptyState, Progress } from '../../../../../web/src/ui';
import type { WatchedDirectory } from '../types';
import type { WorkspaceFileItem } from '@ghostbrain/shared-types';
import { UserErrorBanner } from './UserErrorBanner';
import { toUserSafeError, type UserSafeError } from '../errors';
import './management.css';

interface Props {
  directories: WatchedDirectory[];
  onAddDirectory: (path?: string) => Promise<void>;
  onRemoveFolder: (id: string, path: string) => Promise<void>;
  onReindexFolder: (path: string) => Promise<void>;
  onOpenFile?: (path: string) => void;
}
interface IndexProgress {
  current?: string;
  total: number;
  indexed: number;
  skipped: number;
  folderPath?: string;
  done?: boolean;
}

export function KnowledgeManagement({
  directories,
  onAddDirectory,
  onRemoveFolder,
  onReindexFolder,
  onOpenFile
}: Props) {
  const [paused, setPaused] = useState<boolean | null>(null);
  const [progress, setProgress] = useState<IndexProgress | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState<UserSafeError | null>(null);
  const [remove, setRemove] = useState<WatchedDirectory | null>(null);
  const [failures, setFailures] = useState<Record<string, boolean>>({});
  const [files, setFiles] = useState<WorkspaceFileItem[]>([]);
  const [fileFilter, setFileFilter] = useState<'all' | 'docx' | 'pdf' | 'excel'>('all');
  const [fileSearch, setFileSearch] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const refreshFiles = useCallback(async () => {
    if (window.ghostbrain?.listWorkspaceFiles) {
      try {
        const list = await window.ghostbrain.listWorkspaceFiles();
        if (Array.isArray(list)) setFiles(list);
      } catch {}
    }
  }, []);

  useEffect(() => {
    let live = true;
    const update = (s: { isPaused: boolean }) => {
      if (live) setPaused(s.isPaused);
    };
    void window.ghostbrain?.getIndexStatus().then(update).catch(() => {
      if (live) setPaused(null);
    });
    void refreshFiles();
    const a = window.ghostbrain?.onIndexStatus(update);
    const b = window.ghostbrain?.onRagIndexProgress?.((p) => {
      if (live) {
        setProgress(p);
        if (p?.done) void refreshFiles();
      }
    });
    return () => {
      live = false;
      a?.();
      b?.();
    };
  }, [refreshFiles, directories.length]);

  const perform = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    setError(null);
    try {
      await fn();
      await refreshFiles();
      return true;
    } catch (err: any) {
      setError(toUserSafeError(err, 'files'));
      return false;
    } finally {
      setBusy('');
    }
  };

  const reindex = async (folder: WatchedDirectory) => {
    const ok = await perform('reindex:' + folder.id, () => onReindexFolder(folder.path));
    setFailures((prev) => ({ ...prev, [folder.id]: !ok }));
    setProgress((prev) => (prev?.folderPath === folder.path ? { ...prev, done: true } : prev));
  };

  const pause = () =>
    void perform('pause', async () => {
      if (paused === null || !window.ghostbrain) throw Error('Unavailable');
      if (!(await window.ghostbrain.pauseIndexing(!paused))) throw Error('Failed');
      setPaused((await window.ghostbrain.getIndexStatus()).isPaused);
    });

  const total = directories.reduce((sum, f) => sum + f.chunks, 0);
  const active =
    progress && !progress.done && progress.total > 0 && progress.indexed + progress.skipped < progress.total;

  const filteredFiles = useMemo(() => {
    const query = fileSearch.trim().toLowerCase();
    return files.filter((f) => {
      if (fileFilter === 'docx' && f.ext !== '.docx') return false;
      if (fileFilter === 'pdf' && f.ext !== '.pdf') return false;
      if (
        fileFilter === 'excel' &&
        f.ext !== '.xlsx' &&
        f.ext !== '.xlsb' &&
        f.ext !== '.xls'
      ) {
        return false;
      }
      if (!query) return true;
      return (
        (f.name || '').toLowerCase().includes(query) ||
        (f.relPath || '').toLowerCase().includes(query)
      );
    });
  }, [files, fileFilter, fileSearch]);

  return (
    <section
      className={`gb-destination gb-management gb-knowledge ${isDragging ? 'gb-knowledge-dragging' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragging) setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        const droppedPath = file
          ? (window.ghostbrain as any)?.getPathForFile?.(file) || (file as any)?.path
          : undefined;
        if (droppedPath) {
          void perform('add', () => onAddDirectory(droppedPath));
        } else {
          setError(toUserSafeError('EACCES', 'files'));
        }
      }}
    >
      <header>
        <div>
          <h1>Your knowledge, organized.</h1>
          <p>Choose what GhostBrain can search. Original files stay on your device.</p>
        </div>
        <Button disabled={!!busy || !window.ghostbrain} onClick={() => void perform('add', () => onAddDirectory())}>
          <Plus size={16} />
          Add folder
        </Button>
      </header>
      <div className="gb-management-summary">
        <div>
          <span>Connected folders</span>
          <strong>{directories.length}</strong>
        </div>
        <div>
          <span>Searchable sections</span>
          <strong>{total.toLocaleString()}</strong>
        </div>
        <div>
          <span>Folder monitoring</span>
          <strong>{paused === null ? 'Status unavailable' : paused ? 'Paused' : 'Enabled'}</strong>
        </div>
      </div>
      <div className="gb-management-toolbar">
        <h2>Connected sources</h2>
        <Button variant="secondary" disabled={!!busy || paused === null} onClick={pause}>
          {paused ? <Play size={16} /> : <Pause size={16} />} {paused ? 'Resume watching' : 'Pause watching'}
        </Button>
      </div>
      {error && (
        <UserErrorBanner
          error={error}
          onAction={() => {
            setError(null);
            void perform('add', () => onAddDirectory());
          }}
          onDismiss={() => setError(null)}
        />
      )}
      {active && (
        <Progress
          label="Indexing source"
          value={Math.min(100, ((progress.indexed + progress.skipped) / progress.total) * 100)}
        />
      )}
      {!directories.length ? (
        <EmptyState
          title="No knowledge sources"
          action={
            <Button disabled={!!busy || !window.ghostbrain} onClick={() => void perform('add', () => onAddDirectory())}>
              Add your first folder
            </Button>
          }
        >
          Connect a folder to make its supported files searchable. You can also drag and drop a folder anywhere here.
        </EmptyState>
      ) : (
        <div className="gb-source-list">
          {directories.map((folder) => {
            const state = failures[folder.id]
              ? 'Re-index failed'
              : busy === 'reindex:' + folder.id
              ? 'Indexing'
              : active && progress.folderPath === folder.path
              ? 'Indexing'
              : folder.chunks
              ? 'Searchable'
              : 'No indexed sections';
            return (
              <article key={folder.id} className="gb-source-card">
                <div className="gb-source-icon">
                  <FolderOpen size={20} />
                </div>
                <div className="gb-source-main">
                  <h2>{folder.path.split(/[\\/]/).pop() || 'Folder'}</h2>
                  <div className="gb-source-meta">
                    <span>{folder.chunks.toLocaleString()} searchable sections</span>
                    <span className={failures[folder.id] ? 'gb-error' : ''}>{state}</span>
                  </div>
                  <details className="gb-source-location">
                    <summary>Source location</summary>
                    <p>{folder.path}</p>
                  </details>
                </div>
                <div className="gb-source-actions">
                  <Button variant="secondary" disabled={!!busy} onClick={() => void reindex(folder)}>
                    <RefreshCw size={14} />
                    Re-index
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={!!busy}
                    onClick={() => {
                      setError(null);
                      setRemove(folder);
                    }}
                  >
                    Remove
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Documents & Spreadsheets */}
      <div className="gb-management-toolbar">
        <h2>Documents &amp; Spreadsheets</h2>
        <div className="gb-row">
          <Badge tone="success">Word .DOCX</Badge>
          <Badge tone="success">PDF .PDF</Badge>
          <Badge tone="success">Excel .XLSX / .XLSB</Badge>
        </div>
      </div>

      {files.length > 0 && (
        <div className="gb-addon-workspace-explorer">
          <div className="gb-file-filter-bar">
            <div className="gb-file-search-wrap" style={{ flex: '1 1 220px', maxWidth: '340px' }}>
              <Search size={14} className="gb-file-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="gb-file-search-input"
                data-purpose="knowledge-file-search"
                value={fileSearch}
                onChange={(e) => setFileSearch(e.target.value)}
                placeholder="Filter files by name or path…"
                aria-label="Filter workspace files by filename"
              />
            </div>
            <span className="gb-file-filter-count">
              Showing {Math.min(filteredFiles.length, 50)} of {filteredFiles.length} file{filteredFiles.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="gb-row">
            <Button variant={fileFilter === 'all' ? 'primary' : 'secondary'} onClick={() => setFileFilter('all')}>
              All files ({files.length})
            </Button>
            <Button variant={fileFilter === 'docx' ? 'primary' : 'secondary'} onClick={() => setFileFilter('docx')}>
              <FileText size={14} /> Word (.docx)
            </Button>
            <Button variant={fileFilter === 'pdf' ? 'primary' : 'secondary'} onClick={() => setFileFilter('pdf')}>
              <BookOpen size={14} /> PDF (.pdf)
            </Button>
            <Button variant={fileFilter === 'excel' ? 'primary' : 'secondary'} onClick={() => setFileFilter('excel')}>
              <FileSpreadsheet size={14} /> Excel (.xlsx / .xlsb)
            </Button>
          </div>

          {filteredFiles.length === 0 ? (
            <EmptyState title="No matching files">
              Try a different filename filter or select another file type tab above.
            </EmptyState>
          ) : (
            <div className="gb-source-list">
              {filteredFiles.slice(0, 50).map((file) => (
                <article key={file.path} className="gb-source-card">
                  <div className="gb-source-icon">
                    {file.ext === '.xlsx' || file.ext === '.xlsb' || file.ext === '.xls' ? (
                      <FileSpreadsheet size={18} />
                    ) : file.ext === '.pdf' ? (
                      <BookOpen size={18} />
                    ) : (
                      <FileText size={18} />
                    )}
                  </div>
                  <div className="gb-source-main">
                    <h2>{file.name || file.relPath}</h2>
                    <div className="gb-source-meta">
                      <span>{file.relPath}</span>
                      <span>{(file.size / 1024).toFixed(1)} KB</span>
                      <Badge>{(file.ext || '.file').slice(1).toUpperCase()}</Badge>
                    </div>
                  </div>
                  <div className="gb-source-actions">
                    <Button variant="secondary" onClick={() => onOpenFile?.(file.path)}>
                      <Edit3 size={14} /> View &amp; Edit
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      <p className="gb-management-note">
        Built-in Document Studio lets you view and edit .docx, .pdf, .xlsx, and .xlsb files directly in their native
        formats. Automatic backups (.bak) are saved before edits are written.
      </p>
      <Dialog
        open={!!remove}
        onClose={() => {
          if (!busy) setRemove(null);
        }}
        title="Remove from Knowledge & Documents?"
        description="GhostBrain will stop watching this folder and remove its indexed content. Original files are not deleted."
      >
        <div className="gb-row">
          <Button variant="secondary" disabled={!!busy} onClick={() => setRemove(null)}>
            Keep source
          </Button>
          <Button
            variant="danger"
            disabled={!!busy}
            onClick={() => {
              if (remove)
                void perform('remove', () => onRemoveFolder(remove.id, remove.path)).then((ok) => {
                  if (ok) setRemove(null);
                });
            }}
          >
            Remove index
          </Button>
        </div>
        {error && <UserErrorBanner error={error} onDismiss={() => setError(null)} />}
      </Dialog>
    </section>
  );
}
