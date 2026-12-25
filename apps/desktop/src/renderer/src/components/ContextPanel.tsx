import { useEffect, useRef, useState, useMemo, useCallback, type ReactNode } from 'react';
import {
  FileText,
  X,
  Maximize2,
  Minimize2,
  Plus,
  ChevronLeft,
  ChevronRight,
  Save,
  Check,
  FolderOpen,
  Eye,
  Edit3,
  FileSpreadsheet,
  BookOpen,
  Search
} from 'lucide-react';
import { IconButton, Button, Dialog, EmptyState, Badge } from '../../../../../web/src/ui';
import { sourceName } from './MessageContent';
import { toUserSafeError } from '../errors';
import type { WorkspaceFileItem } from '@ghostbrain/shared-types';

export interface SourcePreview {
  path: string;
  content?: string;
  error?: string;
  type?: string;
  isBinary?: boolean;
  sheets?: Record<string, string[][]>;
  sheetNames?: string[];
  pages?: string[];
  pageCount?: number;
  rawText?: string;
  htmlContent?: string;
  excerpt?: string;
}

type PendingAction = { kind: 'close' } | { kind: 'select'; path: string };

function findExcerptMatchRange(
  haystack: string,
  rawExcerpt?: string
): { start: number; end: number } | null {
  if (!haystack || !rawExcerpt) return null;
  const cleaned = rawExcerpt.replace(/\s+/g, ' ').trim();
  if (!cleaned) return null;

  const lowerHaystack = haystack.toLowerCase();
  const directIdx = lowerHaystack.indexOf(rawExcerpt.trim().toLowerCase());
  if (directIdx !== -1) {
    return { start: directIdx, end: directIdx + rawExcerpt.trim().length };
  }

  // Fallback: match the first meaningful clause / prefix up to 56 chars
  const probe = cleaned.slice(0, Math.min(56, cleaned.length)).trim();
  if (probe.length >= 6) {
    const probeIdx = lowerHaystack.indexOf(probe.toLowerCase());
    if (probeIdx !== -1) {
      return { start: probeIdx, end: probeIdx + probe.length };
    }
  }

  const firstWords = cleaned.split(' ').slice(0, 5).join(' ');
  if (firstWords.length >= 6) {
    const wordIdx = lowerHaystack.indexOf(firstWords.toLowerCase());
    if (wordIdx !== -1) {
      return { start: wordIdx, end: wordIdx + firstWords.length };
    }
  }

  return null;
}

function renderHighlightedText(text: string, rawExcerpt?: string): ReactNode {
  const match = findExcerptMatchRange(text, rawExcerpt);
  if (!match) return text;
  return (
    <>
      {text.slice(0, match.start)}
      <mark className="gb-excerpt-mark">{text.slice(match.start, match.end)}</mark>
      {text.slice(match.end)}
    </>
  );
}

export function ContextPanel({
  source,
  onClose,
  onSelectFile
}: {
  source: SourcePreview | null;
  onClose: () => void;
  onSelectFile?: (path: string) => void;
}) {
  const panel = useRef<HTMLElement>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');
  const [saveError, setSaveError] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [activeExcerpt, setActiveExcerpt] = useState<string>('');
  const [docxHighlightActive, setDocxHighlightActive] = useState<boolean>(false);

  // Workspace File Browser, Filter & Search state
  const [workspaceFiles, setWorkspaceFiles] = useState<WorkspaceFileItem[]>([]);
  const [addonFilter, setAddonFilter] = useState<'all' | 'docx' | 'pdf' | 'excel'>('all');
  const [fileSearch, setFileSearch] = useState<string>('');
  const [showFilePicker, setShowFilePicker] = useState(false);

  // Spreadsheet state (.xlsx, .xls, .xlsb)
  const [activeSheet, setActiveSheet] = useState<string>('Sheet1');
  const [sheetsData, setSheetsData] = useState<Record<string, string[][]>>({});
  const [savedSheetsSnap, setSavedSheetsSnap] = useState<string>('');
  const [selectedCell, setSelectedCell] = useState<{ r: number; c: number }>({ r: 0, c: 0 });

  // Document state (.docx)
  const [docText, setDocText] = useState<string>('');
  const [savedDocText, setSavedDocText] = useState<string>('');
  const [docViewMode, setDocViewMode] = useState<'visual' | 'text'>('visual');
  const visualDocRef = useRef<HTMLDivElement>(null);
  const textEditorRef = useRef<HTMLTextAreaElement>(null);

  // PDF state (.pdf)
  const [activePdfPage, setActivePdfPage] = useState<number>(1);
  const [pdfPages, setPdfPages] = useState<string[]>([]);
  const [savedPdfSnap, setSavedPdfSnap] = useState<string>('');
  const [pdfViewMode, setPdfViewMode] = useState<'reader' | 'edit'>('edit');

  // Code / Markdown / Text state
  const [codeText, setCodeText] = useState<string>('');
  const [savedCodeText, setSavedCodeText] = useState<string>('');

  const loadFiles = useCallback(async () => {
    if (window.ghostbrain?.listWorkspaceFiles) {
      try {
        const list = await window.ghostbrain.listWorkspaceFiles();
        if (Array.isArray(list)) {
          setWorkspaceFiles(list);
        }
      } catch {}
    }
  }, []);

  useEffect(() => {
    void loadFiles();
  }, [loadFiles, source?.path]);

  const ext = useMemo(() => {
    if (!source?.path) return '';
    const idx = source.path.lastIndexOf('.');
    return idx >= 0 ? source.path.slice(idx).toLowerCase() : '';
  }, [source?.path]);

  const isSpreadsheet = ext === '.xlsx' || ext === '.xls' || ext === '.xlsb';
  const isDocx = ext === '.docx';
  const isPdf = ext === '.pdf';

  const headerTitle = useMemo(() => {
    if (isSpreadsheet) return 'Spreadsheet Editor';
    if (isDocx) return 'Document Editor';
    if (isPdf) return 'PDF Viewer';
    if (ext) return `File Editor (${ext.slice(1).toUpperCase()})`;
    return 'Document Studio';
  }, [isSpreadsheet, isDocx, isPdf, ext]);

  const isEditableLoaded = Boolean(source && !source.error && source.content !== undefined);

  const isDirty = useMemo(() => {
    if (!isEditableLoaded) return false;
    if (isSpreadsheet) return JSON.stringify(sheetsData) !== savedSheetsSnap;
    if (isDocx) return docText !== savedDocText;
    if (isPdf) return JSON.stringify(pdfPages) !== savedPdfSnap;
    return codeText !== savedCodeText;
  }, [
    isEditableLoaded,
    isSpreadsheet,
    isDocx,
    isPdf,
    sheetsData,
    savedSheetsSnap,
    docText,
    savedDocText,
    pdfPages,
    savedPdfSnap,
    codeText,
    savedCodeText
  ]);

  // Synchronize internal editor state when source changes
  useEffect(() => {
    if (!source) {
      setSheetsData({});
      setSavedSheetsSnap('');
      setDocText('');
      setSavedDocText('');
      setPdfPages([]);
      setSavedPdfSnap('');
      setCodeText('');
      setSavedCodeText('');
      setActiveExcerpt('');
      setDocxHighlightActive(false);
      setSaveStatus('');
      setSaveError(false);
      return;
    }

    const nextExcerpt = source.excerpt?.trim() || '';
    setActiveExcerpt(nextExcerpt);
    setDocxHighlightActive(Boolean(nextExcerpt));

    if (source.sheets && Object.keys(source.sheets).length > 0) {
      const cloned = JSON.parse(JSON.stringify(source.sheets));
      setSheetsData(cloned);
      setSavedSheetsSnap(JSON.stringify(cloned));
      const initialSheet = source.sheetNames?.[0] || Object.keys(source.sheets)[0] || 'Sheet1';
      setActiveSheet(initialSheet);
      setSelectedCell({ r: 0, c: 0 });
    } else if (isSpreadsheet) {
      const initial = { Sheet1: [['', '', ''], ['', '', '']] };
      setSheetsData(initial);
      setSavedSheetsSnap(JSON.stringify(initial));
      setActiveSheet('Sheet1');
      setSelectedCell({ r: 0, c: 0 });
    }

    if (source.rawText !== undefined) {
      setDocText(source.rawText);
      setSavedDocText(source.rawText);
    } else if (isDocx) {
      const text = source.content || '';
      setDocText(text);
      setSavedDocText(text);
    }

    if (source.pages && source.pages.length > 0) {
      const pagesCopy = [...source.pages];
      setPdfPages(pagesCopy);
      setSavedPdfSnap(JSON.stringify(pagesCopy));
      if (nextExcerpt) {
        const hitPageIdx = pagesCopy.findIndex((p) => Boolean(findExcerptMatchRange(p, nextExcerpt)));
        setActivePdfPage(hitPageIdx >= 0 ? hitPageIdx + 1 : 1);
        setPdfViewMode('reader');
      } else {
        setActivePdfPage(1);
      }
    } else if (isPdf) {
      const pagesCopy = [source.content || ''];
      setPdfPages(pagesCopy);
      setSavedPdfSnap(JSON.stringify(pagesCopy));
      setActivePdfPage(1);
      if (nextExcerpt) setPdfViewMode('reader');
    }

    if (source.content !== undefined) {
      setCodeText(source.content);
      setSavedCodeText(source.content);
    }

    setShowFilePicker(false);
    setSaveStatus('');
    setSaveError(false);
  }, [source, isSpreadsheet, isDocx, isPdf]);

  useEffect(() => {
    const activePath = source?.path || null;
    (window as any).__gbActiveFilePath = activePath;
    window.dispatchEvent(new CustomEvent('ghostbrain:active-file-changed', { detail: { path: activePath } }));
  }, [source?.path]);

  useEffect(() => {
    return () => {
      (window as any).__gbActiveFilePath = null;
      window.dispatchEvent(new CustomEvent('ghostbrain:active-file-changed', { detail: { path: null } }));
    };
  }, []);

  useEffect(() => {
    panel.current?.querySelector<HTMLButtonElement>('button')?.focus();
  }, []);

  const executeAction = useCallback(
    (action: PendingAction) => {
      if (action.kind === 'close') {
        onClose();
      } else if (action.kind === 'select') {
        setShowFilePicker(false);
        onSelectFile?.(action.path);
      }
    },
    [onClose, onSelectFile]
  );

  const requestClose = () => {
    if (isDirty) {
      setPendingAction({ kind: 'close' });
      return;
    }
    onClose();
  };

  const requestSelectFile = (path: string) => {
    if (source?.path === path) {
      setShowFilePicker(false);
      return;
    }
    if (isDirty) {
      setPendingAction({ kind: 'select', path });
      return;
    }
    setShowFilePicker(false);
    onSelectFile?.(path);
  };

  // Spreadsheet cell change
  const handleCellChange = (rowIndex: number, colIndex: number, value: string) => {
    setSheetsData((prev) => {
      const sheet = prev[activeSheet] ? prev[activeSheet].map((r) => [...r]) : [];
      while (sheet.length <= rowIndex) {
        sheet.push([]);
      }
      const row = sheet[rowIndex] ? [...sheet[rowIndex]] : [];
      while (row.length <= colIndex) {
        row.push('');
      }
      row[colIndex] = value;
      sheet[rowIndex] = row;
      return { ...prev, [activeSheet]: sheet };
    });
  };

  const handleAddRow = () => {
    setSheetsData((prev) => {
      const sheet = prev[activeSheet] ? prev[activeSheet].map((r) => [...r]) : [];
      const colCount = Math.max(1, ...sheet.map((r) => r.length));
      sheet.push(new Array(colCount).fill(''));
      return { ...prev, [activeSheet]: sheet };
    });
  };

  const handleAddCol = () => {
    setSheetsData((prev) => {
      const sheet = prev[activeSheet] ? prev[activeSheet].map((r) => [...r]) : [];
      const newSheet = sheet.map((row) => [...row, '']);
      if (newSheet.length === 0) newSheet.push(['']);
      return { ...prev, [activeSheet]: newSheet };
    });
  };

  const handleAddSheet = () => {
    const newName = `Sheet${Object.keys(sheetsData).length + 1}`;
    setSheetsData((prev) => ({
      ...prev,
      [newName]: [
        ['', ''],
        ['', '']
      ]
    }));
    setActiveSheet(newName);
  };

  const handlePageTextChange = (pageIndex: number, text: string) => {
    setPdfPages((prev) => {
      const copy = [...prev];
      copy[pageIndex] = text;
      return copy;
    });
  };

  const handleAddPdfPage = () => {
    setPdfPages((prev) => {
      const next = [...prev, ''];
      setActivePdfPage(next.length);
      return next;
    });
    setPdfViewMode('edit');
  };

  const handleSave = async (): Promise<boolean> => {
    if (!source?.path || !window.ghostbrain?.writeRagFile || isSaving) return false;
    setIsSaving(true);
    setSaveStatus('');
    setSaveError(false);

    try {
      let payload: any;
      let latestDocText = docText;
      if (isSpreadsheet) {
        payload = JSON.stringify({ sheets: sheetsData });
      } else if (isDocx) {
        latestDocText =
          docViewMode === 'visual' && visualDocRef.current && !docxHighlightActive
            ? visualDocRef.current.innerText
            : docText;
        setDocText(latestDocText);
        payload = JSON.stringify({ rawText: latestDocText });
      } else if (isPdf) {
        payload = JSON.stringify({ pages: pdfPages });
      } else {
        payload = codeText;
      }

      const result: any = await window.ghostbrain.writeRagFile(source.path, payload);
      if (isSpreadsheet) setSavedSheetsSnap(JSON.stringify(sheetsData));
      else if (isDocx) setSavedDocText(latestDocText);
      else if (isPdf) setSavedPdfSnap(JSON.stringify(pdfPages));
      else setSavedCodeText(codeText);

      const backupLabel = result?.backupPath ? sourceName(String(result.backupPath)) : '.bak';
      setSaveStatus(`Saved — backup created (${backupLabel}) & synced to AI`);
      setTimeout(() => setSaveStatus(''), 4500);
      return true;
    } catch (err: any) {
      setSaveError(true);
      setSaveStatus(toUserSafeError(err, 'files').userMessage);
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleJumpToExcerpt = () => {
    if (!activeExcerpt) return;
    if (isPdf) {
      const idx = pdfPages.findIndex((p) => Boolean(findExcerptMatchRange(p, activeExcerpt)));
      if (idx >= 0) {
        setActivePdfPage(idx + 1);
        setPdfViewMode('reader');
      }
      return;
    }
    const targetText = isDocx ? docText : codeText;
    const match = findExcerptMatchRange(targetText, activeExcerpt);
    if (!match) return;
    if (isDocx && docViewMode === 'visual') {
      setDocxHighlightActive(true);
      return;
    }
    const el = textEditorRef.current;
    if (el) {
      el.focus();
      el.setSelectionRange(match.start, match.end);
    }
  };

  // Generate column labels (A, B, C, ... AA, AB)
  const getColHeader = (index: number) => {
    let result = '';
    let n = index;
    while (n >= 0) {
      result = String.fromCharCode((n % 26) + 65) + result;
      n = Math.floor(n / 26) - 1;
    }
    return result;
  };

  const currentSheetRows = sheetsData[activeSheet] || [[]];
  const maxCols = Math.max(1, ...currentSheetRows.map((r) => r.length));
  const activeCellValue =
    currentSheetRows[selectedCell.r]?.[selectedCell.c] !== undefined
      ? String(currentSheetRows[selectedCell.r][selectedCell.c])
      : '';

  const filteredFiles = useMemo(() => {
    const query = fileSearch.trim().toLowerCase();
    return workspaceFiles.filter((f) => {
      if (addonFilter === 'docx' && f.ext !== '.docx') return false;
      if (addonFilter === 'pdf' && f.ext !== '.pdf') return false;
      if (
        addonFilter === 'excel' &&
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
  }, [workspaceFiles, addonFilter, fileSearch]);

  const canJumpInTextarea = Boolean(
    activeExcerpt &&
      ((isPdf && pdfPages.some((p) => Boolean(findExcerptMatchRange(p, activeExcerpt)))) ||
        (!isSpreadsheet && findExcerptMatchRange(isDocx ? docText : codeText, activeExcerpt)))
  );

  return (
    <aside
      ref={panel}
      id="context-panel"
      data-purpose="source-preview-panel"
      data-active-file={source?.path || ''}
      data-dirty={isDirty ? 'true' : 'false'}
      className={`gb-context-panel ${isExpanded ? 'gb-context-panel-expanded' : ''}`}
      aria-label="Document Studio"
      onKeyDown={(event) => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
          if (isEditableLoaded) {
            event.preventDefault();
            event.stopPropagation();
            void handleSave();
          }
          return;
        }
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          requestClose();
        }
      }}
    >
      <header className="gb-context-header" style={{ flexWrap: 'wrap', gap: '8px' }}>
        <h2 style={{ minWidth: 0, flex: '1 1 180px' }}>
          {isSpreadsheet ? <FileSpreadsheet size={18} /> : isPdf ? <BookOpen size={18} /> : <FileText size={18} />}
          <span>{source ? headerTitle : 'Document Studio'}</span>
          {isDirty && (
            <span
              className="gb-unsaved-badge"
              data-purpose="unsaved-indicator"
              title="You have unsaved changes. Press Ctrl+S to save."
            >
              • Unsaved
            </span>
          )}
        </h2>
        <div className="gb-context-actions" style={{ flexWrap: 'wrap', gap: '6px' }}>
          {source && onSelectFile && (
            <Button
              variant="secondary"
              onClick={() => setShowFilePicker((v) => !v)}
              title="Browse workspace files (.docx, .pdf, .xlsx, .xlsb)"
            >
              <FolderOpen size={14} /> Files
            </Button>
          )}
          {isEditableLoaded && (
            <Button
              variant="primary"
              disabled={isSaving}
              onClick={() => void handleSave()}
              title="Save changes (Ctrl+S)"
            >
              {isSaving ? 'Saving…' : <><Save size={14} /> Save</>}
            </Button>
          )}
          <IconButton
            label={isExpanded ? 'Collapse panel width' : 'Expand panel width'}
            variant="ghost"
            onClick={() => setIsExpanded(!isExpanded)}
          >
            {isExpanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </IconButton>
          <Button
            variant="secondary"
            data-purpose="close-addons-btn"
            onClick={requestClose}
            aria-label="Back to workspace"
          >
            <ChevronLeft size={15} /> Back
          </Button>
          <IconButton label="Close context panel" variant="ghost" onClick={requestClose}>
            <X size={18} />
          </IconButton>
        </div>
      </header>

      {/* Quick File Switcher Drawer when browsing inside ContextPanel */}
      {(!source || showFilePicker) && (
        <div className="gb-addon-browser">
          <div className="gb-file-search-wrap">
            <Search size={14} className="gb-file-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="gb-file-search-input"
              data-purpose="context-file-search"
              value={fileSearch}
              onChange={(e) => setFileSearch(e.target.value)}
              placeholder="Filter files by name…"
              aria-label="Filter files by filename"
            />
          </div>

          <div className="gb-addon-pills" role="tablist" aria-label="File Type Filters">
            <button
              type="button"
              className={`gb-sheet-tab ${addonFilter === 'all' ? 'gb-sheet-tab-active' : ''}`}
              onClick={() => setAddonFilter('all')}
            >
              All ({workspaceFiles.length})
            </button>
            <button
              type="button"
              className={`gb-sheet-tab ${addonFilter === 'docx' ? 'gb-sheet-tab-active' : ''}`}
              onClick={() => setAddonFilter('docx')}
            >
              Word .DOCX
            </button>
            <button
              type="button"
              className={`gb-sheet-tab ${addonFilter === 'pdf' ? 'gb-sheet-tab-active' : ''}`}
              onClick={() => setAddonFilter('pdf')}
            >
              PDF .PDF
            </button>
            <button
              type="button"
              className={`gb-sheet-tab ${addonFilter === 'excel' ? 'gb-sheet-tab-active' : ''}`}
              onClick={() => setAddonFilter('excel')}
            >
              Excel .XLSX / .XLSB
            </button>
          </div>

          {filteredFiles.length > 0 ? (
            <div className="gb-addon-file-list">
              {filteredFiles.slice(0, 50).map((f) => (
                <button
                  key={f.path}
                  type="button"
                  className={`gb-addon-file-item ${source?.path === f.path ? 'is-active' : ''}`}
                  onClick={() => requestSelectFile(f.path)}
                >
                  <span className="gb-addon-file-name">{f.name || f.relPath}</span>
                  <Badge>{(f.ext || '.file').slice(1).toUpperCase()}</Badge>
                </button>
              ))}
            </div>
          ) : (
            <EmptyState title="No matching files in workspace">
              {fileSearch
                ? 'Try a different filename filter or clear the search box.'
                : 'Open a citation in the Assistant or add a folder with .docx, .pdf, .xlsx, or .xlsb files in Knowledge & Documents.'}
            </EmptyState>
          )}
        </div>
      )}

      {source && !showFilePicker ? (
        <div className="gb-context-content">
          <div className="gb-source-header-meta">
            <h3 className="gb-source-name">{sourceName(source.path)}</h3>
            <div className="gb-source-badges">
              {ext && <Badge>{ext.slice(1).toUpperCase()}</Badge>}
              {saveStatus && (
                <span className={`gb-save-status ${saveError ? 'is-error' : ''}`} role="status">
                  {!saveError && <Check size={12} />} {saveStatus}
                </span>
              )}
            </div>
          </div>
          <p className="gb-source-path" title={source.path}>
            {source.path}
          </p>

          {activeExcerpt && !source.error && source.content !== undefined && (
            <div className="gb-excerpt-card" data-purpose="citation-excerpt-highlight">
              <div className="gb-excerpt-card-head">
                <strong>Cited excerpt</strong>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {canJumpInTextarea && (
                    <button
                      type="button"
                      className="gb-excerpt-jump-btn"
                      onClick={handleJumpToExcerpt}
                    >
                      Jump to match
                    </button>
                  )}
                  <button
                    type="button"
                    className="gb-excerpt-dismiss"
                    aria-label="Dismiss excerpt highlight"
                    onClick={() => {
                      setActiveExcerpt('');
                      setDocxHighlightActive(false);
                    }}
                  >
                    <X size={12} />
                  </button>
                </div>
              </div>
              <p className="gb-excerpt-card-body">
                <mark className="gb-excerpt-mark">{activeExcerpt}</mark>
              </p>
            </div>
          )}

          {source.error ? (
            <div role="alert" className="gb-source-unavailable">
              <strong>Source unavailable</strong>
              <p>
                The file may have moved, been removed, or no longer be authorized. Check the source in Knowledge & Documents.
              </p>
            </div>
          ) : source.content === undefined ? (
            <p role="status">Reading source…</p>
          ) : isSpreadsheet ? (
            /* Interactive Spreadsheet Editor (.xlsx, .xlsb, .xls) */
            <div className="gb-spreadsheet-container">
              <div className="gb-spreadsheet-tabs">
                {Object.keys(sheetsData).map((name) => (
                  <button
                    key={name}
                    type="button"
                    className={`gb-sheet-tab ${name === activeSheet ? 'gb-sheet-tab-active' : ''}`}
                    onClick={() => {
                      setActiveSheet(name);
                      setSelectedCell({ r: 0, c: 0 });
                    }}
                  >
                    {name}
                  </button>
                ))}
                <button
                  type="button"
                  className="gb-sheet-tab gb-sheet-tab-add"
                  onClick={handleAddSheet}
                  title="Add new sheet tab"
                >
                  <Plus size={12} /> Sheet
                </button>
              </div>

              <div className="gb-spreadsheet-toolbar">
                <span className="gb-cell-coord-badge">
                  {getColHeader(selectedCell.c)}{selectedCell.r + 1}
                </span>
                <input
                  className="gb-formula-bar-input"
                  value={activeCellValue}
                  onChange={(e) => handleCellChange(selectedCell.r, selectedCell.c, e.target.value)}
                  placeholder="Selected cell value..."
                  aria-label="Selected cell value bar"
                />
                <Button variant="secondary" onClick={handleAddRow}>
                  <Plus size={12} /> Row
                </Button>
                <Button variant="secondary" onClick={handleAddCol}>
                  <Plus size={12} /> Column
                </Button>
                <span className="gb-spreadsheet-dim-meta">
                  {currentSheetRows.length} rows × {maxCols} cols
                </span>
              </div>

              <div className="gb-spreadsheet-table-wrapper">
                <table className="gb-spreadsheet-grid">
                  <thead>
                    <tr>
                      <th className="gb-row-header-th">#</th>
                      {Array.from({ length: maxCols }).map((_, cIdx) => (
                        <th key={cIdx}>{getColHeader(cIdx)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {currentSheetRows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        <th className="gb-row-header-th">{rIdx + 1}</th>
                        {Array.from({ length: maxCols }).map((_, cIdx) => {
                          const val = row[cIdx] !== undefined ? String(row[cIdx]) : '';
                          return (
                            <td key={cIdx}>
                              <input
                                className="gb-spreadsheet-cell-input"
                                value={val}
                                onFocus={() => setSelectedCell({ r: rIdx, c: cIdx })}
                                onChange={(e) => handleCellChange(rIdx, cIdx, e.target.value)}
                                aria-label={`Cell ${getColHeader(cIdx)}${rIdx + 1}`}
                              />
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : isDocx ? (
            /* Document Editor (.docx) - Rich Visual & Plain Text Editor */
            <div className="gb-doc-editor-container">
              <div className="gb-editor-toolbar">
                <span className="gb-editor-header-note">Document Editor</span>
                <div className="gb-editor-mode-switch">
                  <button
                    type="button"
                    className={`gb-sheet-tab ${docViewMode === 'visual' ? 'gb-sheet-tab-active' : ''}`}
                    onClick={() => setDocViewMode('visual')}
                  >
                    <Eye size={12} /> Visual Document
                  </button>
                  <button
                    type="button"
                    className={`gb-sheet-tab ${docViewMode === 'text' ? 'gb-sheet-tab-active' : ''}`}
                    onClick={() => {
                      if (docViewMode === 'visual' && visualDocRef.current && !docxHighlightActive) {
                        setDocText(visualDocRef.current.innerText);
                      }
                      setDocxHighlightActive(false);
                      setDocViewMode('text');
                    }}
                  >
                    <Edit3 size={12} /> Plain Text
                  </button>
                </div>
              </div>

              {docViewMode === 'visual' ? (
                <div
                  ref={visualDocRef}
                  className="gb-docx-visual-surface"
                  contentEditable={!docxHighlightActive}
                  suppressContentEditableWarning
                  onClick={() => {
                    if (docxHighlightActive) setDocxHighlightActive(false);
                  }}
                  onInput={(e) => {
                    setDocText(e.currentTarget.innerText);
                  }}
                  onBlur={(e) => {
                    if (!docxHighlightActive) setDocText(e.currentTarget.innerText);
                  }}
                  title={docxHighlightActive ? 'Click anywhere to edit document' : undefined}
                  aria-label="DOCX visual document editor"
                >
                  {docText.split('\n').map((line, idx) => (
                    <p key={idx}>
                      {line
                        ? docxHighlightActive && activeExcerpt
                          ? renderHighlightedText(line, activeExcerpt)
                          : line
                        : '\u00A0'}
                    </p>
                  ))}
                </div>
              ) : (
                <textarea
                  ref={textEditorRef}
                  className="gb-doc-editor-textarea"
                  value={docText}
                  onChange={(e) => setDocText(e.target.value)}
                  aria-label="DOCX document content"
                  placeholder="Type document content here..."
                  spellCheck={false}
                />
              )}
            </div>
          ) : isPdf ? (
            /* Multi-Page PDF Viewer (.pdf) - Reader & Page Editor */
            <div className="gb-pdf-container">
              <div className="gb-pdf-page-controls">
                <span>
                  Page {activePdfPage} of {Math.max(1, pdfPages.length)}
                </span>
                <div className="gb-pdf-nav-buttons">
                  <button
                    type="button"
                    className={`gb-sheet-tab ${pdfViewMode === 'reader' ? 'gb-sheet-tab-active' : ''}`}
                    onClick={() => setPdfViewMode('reader')}
                  >
                    <Eye size={12} /> Reader
                  </button>
                  <button
                    type="button"
                    className={`gb-sheet-tab ${pdfViewMode === 'edit' ? 'gb-sheet-tab-active' : ''}`}
                    onClick={() => setPdfViewMode('edit')}
                  >
                    <Edit3 size={12} /> Edit Page
                  </button>
                  <Button variant="secondary" onClick={handleAddPdfPage} title="Add new PDF page">
                    <Plus size={12} /> Page
                  </Button>
                  <IconButton
                    label="Previous page"
                    variant="ghost"
                    disabled={activePdfPage <= 1}
                    onClick={() => setActivePdfPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft size={16} />
                  </IconButton>
                  <IconButton
                    label="Next page"
                    variant="ghost"
                    disabled={activePdfPage >= pdfPages.length}
                    onClick={() => setActivePdfPage((p) => Math.min(pdfPages.length, p + 1))}
                  >
                    <ChevronRight size={16} />
                  </IconButton>
                </div>
              </div>

              {pdfViewMode === 'reader' ? (
                <div className="gb-pdf-page-sheet" onClick={() => setPdfViewMode('edit')} title="Click to edit page text">
                  <div className="gb-pdf-page-watermark">PDF PAGE {activePdfPage}</div>
                  <div className="gb-pdf-page-body">
                    {pdfPages[activePdfPage - 1]
                      ? renderHighlightedText(pdfPages[activePdfPage - 1], activeExcerpt)
                      : '(Empty page)'}
                  </div>
                </div>
              ) : (
                <textarea
                  ref={textEditorRef}
                  className="gb-doc-editor-textarea"
                  value={pdfPages[activePdfPage - 1] || ''}
                  onChange={(e) => handlePageTextChange(activePdfPage - 1, e.target.value)}
                  aria-label={`PDF Page ${activePdfPage} content`}
                  placeholder={`Page ${activePdfPage} text content...`}
                  spellCheck={false}
                />
              )}
            </div>
          ) : (
            /* Syntax & Text Editor for Code, Markdown, Text */
            <div className="gb-code-container">
              <textarea
                ref={textEditorRef}
                className="gb-code-editor-textarea"
                value={codeText}
                onChange={(e) => setCodeText(e.target.value)}
                aria-label="File source editor"
                spellCheck={false}
              />
            </div>
          )}
        </div>
      ) : null}

      <Dialog
        open={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        title="Unsaved changes"
        description={`Save your edits to ${source ? sourceName(source.path) : 'this file'} before leaving? A .bak backup is created automatically when saving.`}
      >
        <div className="gb-row">
          <Button variant="secondary" onClick={() => setPendingAction(null)}>
            Keep editing
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              const action = pendingAction;
              setPendingAction(null);
              if (action) executeAction(action);
            }}
          >
            Discard changes
          </Button>
          <Button
            variant="primary"
            disabled={isSaving}
            onClick={() => {
              const action = pendingAction;
              void handleSave().then((ok) => {
                if (ok && action) {
                  setPendingAction(null);
                  executeAction(action);
                }
              });
            }}
          >
            Save &amp; continue
          </Button>
        </div>
      </Dialog>
    </aside>
  );
}
