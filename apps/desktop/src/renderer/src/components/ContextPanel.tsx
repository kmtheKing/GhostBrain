import { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import {
  FileText,
  X,
  Maximize2,
  Minimize2,
  Table,
  Plus,
  ChevronLeft,
  ChevronRight,
  Save,
  Check,
  FolderOpen,
  Eye,
  Edit3,
  FileSpreadsheet,
  BookOpen
} from 'lucide-react';
import { IconButton, Button, EmptyState, Badge } from '../../../../../web/src/ui';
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

  // Workspace File Browser & Addon Filter state
  const [workspaceFiles, setWorkspaceFiles] = useState<WorkspaceFileItem[]>([]);
  const [addonFilter, setAddonFilter] = useState<'all' | 'docx' | 'pdf' | 'excel'>('all');
  const [showFilePicker, setShowFilePicker] = useState(false);

  // Spreadsheet state (.xlsx, .xls, .xlsb)
  const [activeSheet, setActiveSheet] = useState<string>('Sheet1');
  const [sheetsData, setSheetsData] = useState<Record<string, string[][]>>({});
  const [selectedCell, setSelectedCell] = useState<{ r: number; c: number }>({ r: 0, c: 0 });

  // Document state (.docx)
  const [docText, setDocText] = useState<string>('');
  const [docViewMode, setDocViewMode] = useState<'visual' | 'text'>('visual');
  const visualDocRef = useRef<HTMLDivElement>(null);

  // PDF state (.pdf)
  const [activePdfPage, setActivePdfPage] = useState<number>(1);
  const [pdfPages, setPdfPages] = useState<string[]>([]);
  const [pdfViewMode, setPdfViewMode] = useState<'reader' | 'edit'>('edit');

  // Code / Markdown / Text state
  const [codeText, setCodeText] = useState<string>('');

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

  const addonLabel = useMemo(() => {
    if (isSpreadsheet) return ext === '.xlsb' ? 'Excel Binary Addon (.XLSB)' : 'Excel Spreadsheet Addon (.XLSX)';
    if (isDocx) return 'Word Document Addon (.DOCX)';
    if (isPdf) return 'PDF Document Addon (.PDF)';
    if (ext) return `Source Editor (${ext.toUpperCase()})`;
    return 'Document Studio';
  }, [isSpreadsheet, isDocx, isPdf, ext]);

  // Synchronize internal editor state when source changes
  useEffect(() => {
    if (!source) {
      setSheetsData({});
      setDocText('');
      setPdfPages([]);
      setCodeText('');
      setSaveStatus('');
      return;
    }

    if (source.sheets && Object.keys(source.sheets).length > 0) {
      setSheetsData(JSON.parse(JSON.stringify(source.sheets)));
      const initialSheet = source.sheetNames?.[0] || Object.keys(source.sheets)[0] || 'Sheet1';
      setActiveSheet(initialSheet);
      setSelectedCell({ r: 0, c: 0 });
    } else if (isSpreadsheet) {
      setSheetsData({ Sheet1: [['', '', ''], ['', '', '']] });
      setActiveSheet('Sheet1');
      setSelectedCell({ r: 0, c: 0 });
    }

    if (source.rawText !== undefined) {
      setDocText(source.rawText);
    } else if (isDocx) {
      setDocText(source.content || '');
    }

    if (source.pages && source.pages.length > 0) {
      setPdfPages([...source.pages]);
      setActivePdfPage(1);
    } else if (isPdf) {
      setPdfPages([source.content || '']);
      setActivePdfPage(1);
    }

    if (source.content !== undefined) {
      setCodeText(source.content);
    }

    setShowFilePicker(false);
    setSaveStatus('');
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

  const handleSave = async () => {
    if (!source?.path || !window.ghostbrain?.writeRagFile) return;
    setIsSaving(true);
    setSaveStatus('');

    try {
      let payload: any;
      if (isSpreadsheet) {
        payload = JSON.stringify({ sheets: sheetsData });
      } else if (isDocx) {
        const latestText =
          docViewMode === 'visual' && visualDocRef.current
            ? visualDocRef.current.innerText || docText
            : docText;
        setDocText(latestText);
        payload = JSON.stringify({ rawText: latestText });
      } else if (isPdf) {
        payload = JSON.stringify({ pages: pdfPages });
      } else {
        payload = codeText;
      }

      await window.ghostbrain.writeRagFile(source.path, payload);
      setSaveStatus('Saved natively & synced to AI');
      setTimeout(() => setSaveStatus(''), 3500);
    } catch (err: any) {
      setSaveStatus(toUserSafeError(err, 'files').userMessage);
    } finally {
      setIsSaving(false);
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
    return workspaceFiles.filter((f) => {
      if (addonFilter === 'docx') return f.ext === '.docx';
      if (addonFilter === 'pdf') return f.ext === '.pdf';
      if (addonFilter === 'excel') return f.ext === '.xlsx' || f.ext === '.xlsb' || f.ext === '.xls';
      return true;
    });
  }, [workspaceFiles, addonFilter]);

  return (
    <aside
      ref={panel}
      id="context-panel"
      data-purpose="source-preview-panel"
      data-active-file={source?.path || ''}
      className={`gb-context-panel ${isExpanded ? 'gb-context-panel-expanded' : ''}`}
      aria-label="Source context"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }
      }}
    >
      <header className="gb-context-header" style={{ flexWrap: 'wrap', gap: '8px' }}>
        <h2 style={{ minWidth: 0, flex: '1 1 180px' }}>
          {isSpreadsheet ? <FileSpreadsheet size={18} /> : isPdf ? <BookOpen size={18} /> : <FileText size={18} />}
          {source ? addonLabel : 'Office & Document Addons'}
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
          {source && !source.error && source.content !== undefined && (
            <Button
              variant="primary"
              disabled={isSaving}
              onClick={() => void handleSave()}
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
            onClick={onClose}
            aria-label="Back to workspace"
          >
            <ChevronLeft size={15} /> Back
          </Button>
          <IconButton label="Close context panel" variant="ghost" onClick={onClose}>
            <X size={18} />
          </IconButton>
        </div>
      </header>

      {/* Quick File Switcher Drawer when browsing inside ContextPanel */}
      {(!source || showFilePicker) && (
        <div className="gb-addon-browser">
          <div className="gb-addon-pills" role="tablist" aria-label="Document Addon Filters">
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
              {filteredFiles.slice(0, 40).map((f) => (
                <button
                  key={f.path}
                  type="button"
                  className={`gb-addon-file-item ${source?.path === f.path ? 'is-active' : ''}`}
                  onClick={() => {
                    setShowFilePicker(false);
                    onSelectFile?.(f.path);
                  }}
                >
                  <span className="gb-addon-file-name">{f.name || f.relPath}</span>
                  <Badge>{(f.ext || '.file').slice(1).toUpperCase()}</Badge>
                </button>
              ))}
            </div>
          ) : (
            <EmptyState title="No matching files in workspace">
              Open a citation in the Assistant or add a folder with .docx, .pdf, .xlsx, or .xlsb files in My Knowledge.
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
                <span className="gb-save-status">
                  <Check size={12} /> {saveStatus}
                </span>
              )}
            </div>
          </div>
          <p className="gb-source-path" title={source.path}>
            {source.path}
          </p>

          {source.error ? (
            <div role="alert" className="gb-source-unavailable">
              <strong>Source unavailable</strong>
              <p>
                The file may have moved, been removed, or no longer be authorized. Check the source in My Knowledge.
              </p>
            </div>
          ) : source.content === undefined ? (
            <p role="status">Reading source…</p>
          ) : isSpreadsheet ? (
            /* Interactive Excel Addon (.xlsx, .xlsb, .xls) */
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
            /* Word Document Addon (.docx) - Rich Visual & Text Editor */
            <div className="gb-doc-editor-container">
              <div className="gb-editor-toolbar">
                <span className="gb-editor-header-note">Word Addon (.docx)</span>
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
                      if (docViewMode === 'visual' && visualDocRef.current) {
                        setDocText(visualDocRef.current.innerText || docText);
                      }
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
                  contentEditable
                  suppressContentEditableWarning
                  onBlur={(e) => setDocText(e.currentTarget.innerText)}
                  aria-label="DOCX visual document editor"
                >
                  {docText.split('\n').map((line, idx) => (
                    <p key={idx}>{line || '\u00A0'}</p>
                  ))}
                </div>
              ) : (
                <textarea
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
            /* Multi-Page PDF Addon (.pdf) - Reader & Page Editor */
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
                  <div className="gb-pdf-page-body">{pdfPages[activePdfPage - 1] || '(Empty page)'}</div>
                </div>
              ) : (
                <textarea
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
    </aside>
  );
}
