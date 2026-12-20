import { useCallback, useEffect, useState } from 'react';
import type { LicenseStatus, SystemTelemetry, WatchedFolder } from '@ghostbrain/shared-types';
import {
  Sun,
  Moon,
  Check,
  FolderPlus,
  FolderOpen,
  Search,
  Sparkles,
  FileEdit,
  Smartphone,
  ShieldCheck,
  KeyRound,
  ChevronDown,
  ChevronUp,
  Cpu,
  HardDrive,
  ArrowRight
} from 'lucide-react';
import { Alert, Badge, Button, Input, Progress } from '../../../../../web/src/ui';
import { Brand } from '../../../../../web/src/ui/Brand';
import { ModelSetupPanel } from './ModelSetupPanel';
import { UserErrorBanner } from './UserErrorBanner';
import { toUserSafeError, type UserSafeError } from '../errors';
import type { HardwareProfileView } from '../env';
import type { ThemePreference } from './SettingsModal';
import './settings.css';

type Step = 'welcome' | 'ai' | 'knowledge' | 'guide';
const steps: Step[] = ['welcome', 'ai', 'knowledge', 'guide'];
const titles: Record<Step, string> = {
  welcome: 'Welcome & Theme',
  ai: 'Local AI Engine',
  knowledge: 'Add Knowledge',
  guide: 'Quick Walkthrough'
};

function formatPlanTier(raw?: string | null): string {
  if (!raw || raw === 'FREE_STARTER') return 'Free Starter';
  if (raw === 'PERSONAL') return 'Personal';
  if (raw === 'PRO') return 'Pro';
  if (raw === 'CLOUD+') return 'Cloud+';
  if (raw === 'CLINIC' || raw === 'TEAM') return raw === 'CLINIC' ? 'Clinic' : 'Team';
  return raw.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

function readInitialStep(): Step {
  try {
    const saved = localStorage.getItem('ghostbrain_onboarding_step');
    if (saved === 'welcome' || saved === 'ai' || saved === 'knowledge' || saved === 'guide') {
      return saved;
    }
    if (saved === 'system') return 'ai';
    if (saved === 'ready') return 'guide';
  } catch {}
  return 'welcome';
}

export function shouldShowOnboarding(
  folders: number | Array<{ absPath?: string; path?: string }>,
  modelReady: boolean,
  installedModels: string[]
): boolean {
  try {
    if (localStorage.getItem('ghostbrain_onboarding_complete') === '1') return false;
    if (localStorage.getItem('ghostbrain_onboarding_step')) return true;
  } catch {
    return true;
  }
  const customFolderCount = Array.isArray(folders)
    ? folders.filter((f) => !/[\\/]Welcome-Workspace$/i.test(String(f?.absPath || f?.path || ''))).length
    : folders;
  if (modelReady || installedModels.length > 0 || customFolderCount > 0) return false;
  return true;
}

interface Props {
  folders: number;
  modelReady: boolean;
  installedModels: string[];
  theme: 'light' | 'dark';
  onThemeChange: (theme: ThemePreference) => boolean;
  onComplete: () => void;
}

export function Onboarding({ theme, onThemeChange, onComplete }: Props) {
  const [step, setStep] = useState<Step>(readInitialStep);
  const [system, setSystem] = useState<SystemTelemetry | null>(null);
  const [hardware, setHardware] = useState<HardwareProfileView | null>(null);
  const [folderList, setFolderList] = useState<WatchedFolder[]>([]);
  const [license, setLicense] = useState<
    (LicenseStatus & { effectiveTier?: string; email?: string; folderLimit?: number | null; checkoutUrl?: string }) | null
  >(null);
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [licenseKey, setLicenseKey] = useState('');
  const [licenseSuccess, setLicenseSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<UserSafeError | null>(null);
  const [progress, setProgress] = useState<any>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [searchOnlyPicked, setSearchOnlyPicked] = useState(false);
  const [bgDownload, setBgDownload] = useState<{
    modelName?: string;
    percent?: number;
    status?: string;
  } | null>(null);
  const [activeGuideIdx, setActiveGuideIdx] = useState(0);

  const index = steps.indexOf(step);

  const refresh = useCallback(async () => {
    const [sys, sources, lic, hw] = await Promise.all([
      window.ghostbrain.getSystemTelemetry(),
      window.ghostbrain.listFolders(),
      window.ghostbrain.getLicenseStatus().catch(() => null),
      window.ghostbrain.getHardwareProfile?.().catch(() => null)
    ]);
    setSystem(sys);
    setFolderList(Array.isArray(sources) ? sources : []);
    setLicense(lic as any);
    if (hw) setHardware(hw);
    return { sys, sources, lic, hw };
  }, []);

  useEffect(() => {
    setChecking(true);
    void refresh()
      .catch((err) => setError(toUserSafeError(err, 'system')))
      .finally(() => setChecking(false));
  }, [step, refresh]);

  useEffect(() => {
    const unsubRag = window.ghostbrain.onRagIndexProgress?.(setProgress);
    const unsubDl = window.ghostbrain.onModelInstallProgress?.((p: any) => {
      if (!p) return;
      if (p.status === 'done' || p.status === 'complete' || p.status === 'error' || p.status === 'canceled') {
        setBgDownload(null);
      } else {
        setBgDownload({
          modelName: p.modelName,
          percent: Number.isFinite(p.percent) ? Math.max(0, Math.min(100, Math.round(p.percent))) : undefined,
          status: p.status
        });
      }
    });
    return () => {
      unsubRag?.();
      unsubDl?.();
    };
  }, []);

  const go = (value: Step) => {
    try {
      localStorage.setItem('ghostbrain_onboarding_step', value);
      setError(null);
      setStep(value);
    } catch (err) {
      setError(toUserSafeError(err, 'system'));
    }
  };

  const addFolder = async (folderPath?: string) => {
    setBusy(true);
    setError(null);
    setProgress(null);
    try {
      const folder = await window.ghostbrain.addFolder(folderPath);
      if (folder) await refresh();
    } catch (err: any) {
      setError(toUserSafeError(err, 'files'));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const handleActivateLicense = async () => {
    if (!licenseKey.trim()) return;
    setBusy(true);
    setError(null);
    setLicenseSuccess('');
    try {
      await window.ghostbrain.activateLicense(licenseKey.trim());
      const updated = await window.ghostbrain.getLicenseStatus();
      setLicense(updated as any);
      setLicenseKey('');
      setLicenseSuccess(`License activated: ${formatPlanTier((updated as any).effectiveTier || updated.tier)}`);
    } catch (err: any) {
      setError(toUserSafeError(err, 'license'));
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    setBusy(true);
    setError(null);
    try {
      await refresh().catch(() => {});
      localStorage.setItem('ghostbrain_onboarding_complete', '1');
      localStorage.removeItem('ghostbrain_onboarding_step');
      onComplete();
    } catch (err) {
      setError(toUserSafeError(err, 'system'));
    } finally {
      setBusy(false);
    }
  };

  const activeTierLabel = formatPlanTier(license?.effectiveTier || (license?.status === 'active' ? license.tier : null));
  const recommendedLabel = hardware
    ? hardware.recommendedTier === 'MAX'
      ? 'Max'
      : hardware.recommendedTier === 'HIGH'
      ? 'High'
      : 'Mid'
    : 'Mid';
  const gpuLabel = hardware
    ? hardware.isCpuOnly
      ? 'CPU-only mode'
      : `${hardware.gpu.devices[0] || 'Dedicated GPU'} (${Math.round(hardware.dedicatedVramMB / 1024)} GB VRAM)`
    : 'Checking…';
  const isDownloadingInBg = Boolean(bgDownload && bgDownload.modelName && step !== 'ai');

  const guideItems = [
    {
      id: 'cite',
      icon: Sparkles,
      title: 'Ask & verify [S1] passages',
      badge: 'Verified citations',
      description:
        'Click any inline [S1]–[S4] citation pill inside an answer to open the source file with the exact matched passage highlighted.',
      preview: (
        <div className="gb-guide-preview">
          <span>
            “Contract renewal is due <strong>May 15</strong>”{' '}
            <span className="gb-guide-cite-chip">[S1]</span>
          </span>
        </div>
      )
    },
    {
      id: 'studio',
      icon: FileEdit,
      title: 'Edit .docx, .xlsx & .pdf safely',
      badge: 'Auto .bak backup',
      description:
        'Open Word, Excel, and PDF files right inside Document Studio. Save with Ctrl+S and GhostBrain automatically creates a .bak backup first.',
      preview: (
        <div className="gb-guide-preview">
          <span className="gb-guide-mono">Q3-Report.docx · Saved (.bak)</span>
        </div>
      )
    },
    {
      id: 'remote',
      icon: Smartphone,
      title: 'Optional encrypted /remote pairing',
      badge: 'Zero cloud storage',
      description:
        'Connect your phone anytime in Connected Devices by scanning a QR code. Ask questions from anywhere while every file stays on your PC.',
      preview: (
        <div className="gb-guide-preview">
          <span className="gb-guide-dot" />
          <span>Private · Phone Linked</span>
        </div>
      )
    }
  ] as const;

  return (
    <div
      className="gb-standalone-setup gb-ui"
      data-purpose="standalone-onboarding"
      aria-labelledby="onboarding-title"
    >
      <section className="gb-onboarding gb-onboarding-v2">
        <aside className="gb-onboarding-rail">
          <Brand kind="lockup" />
          <ol>
            {steps.map((item, i) => {
              const isDone = i < index;
              const isCurrent = item === step;
              return (
                <li
                  key={item}
                  className={isCurrent ? 'active' : isDone ? 'done' : undefined}
                  aria-current={isCurrent ? 'step' : undefined}
                >
                  <button
                    type="button"
                    className="gb-rail-step-btn"
                    onClick={() => go(item)}
                    disabled={busy && item !== step}
                  >
                    <span className="gb-rail-num">{isDone ? <Check size={12} /> : i + 1}</span>
                    <span>{titles[item]}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="gb-rail-footer">
            <ShieldCheck size={14} aria-hidden="true" />
            <span>Everything stays on this computer. Your progress saves automatically.</span>
          </p>
        </aside>

        <main className="gb-onboarding-main">
          <header className="gb-onboarding-topbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <Badge>GhostBrain setup</Badge>
              {isDownloadingInBg && (
                <Badge tone="success" data-purpose="onboarding-bg-download-badge">
                  Downloading {bgDownload?.modelName}
                  {typeof bgDownload?.percent === 'number' ? ` · ${bgDownload.percent}%` : '…'}
                </Badge>
              )}
            </div>
            <span className="gb-code">
              Step {index + 1} of {steps.length}
            </span>
          </header>

          {error && (
            <UserErrorBanner
              error={error}
              onAction={() => {
                setError(null);
                setChecking(true);
                void refresh()
                  .catch((err) => setError(toUserSafeError(err, 'system')))
                  .finally(() => setChecking(false));
              }}
              onDismiss={() => setError(null)}
            />
          )}
          {licenseSuccess && (
            <Alert title="License verified" tone="success">
              {licenseSuccess}
            </Alert>
          )}

          <div className="gb-onboarding-content gb-onboarding-content-wide">
            {step === 'welcome' && (
              <>
                <h1 id="onboarding-title">
                  Welcome to GhostBrain.
                  <br />
                  Your private AI workspace.
                </h1>
                <p>
                  Search and chat with your documents completely offline. Pick the look that feels right for your desk —
                  you can switch anytime in Settings.
                </p>

                <div className="gb-theme-card-grid" role="radiogroup" aria-label="Choose workspace theme">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={theme === 'dark'}
                    data-purpose="onboarding-theme-dark"
                    className={`gb-theme-card ${theme === 'dark' ? 'is-selected' : ''}`}
                    onClick={() => onThemeChange('dark')}
                  >
                    <div className="gb-theme-preview gb-theme-preview-dark" aria-hidden="true">
                      <div className="gb-tp-bar">
                        <span className="gb-tp-dot" />
                        <span className="gb-tp-line" />
                      </div>
                      <div className="gb-tp-body">
                        <div className="gb-tp-side" />
                        <div className="gb-tp-main">
                          <span className="gb-tp-pill" />
                          <span className="gb-tp-block" />
                        </div>
                      </div>
                    </div>
                    <div className="gb-theme-card-meta">
                      <div>
                        <strong>
                          <Moon size={15} aria-hidden="true" /> Dark
                        </strong>
                        <span>Obsidian canvas, calm low glare</span>
                      </div>
                      {theme === 'dark' && (
                        <span className="gb-theme-check" aria-hidden="true">
                          <Check size={14} />
                        </span>
                      )}
                    </div>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={theme === 'light'}
                    data-purpose="onboarding-theme-light"
                    className={`gb-theme-card ${theme === 'light' ? 'is-selected' : ''}`}
                    onClick={() => onThemeChange('light')}
                  >
                    <div className="gb-theme-preview gb-theme-preview-light" aria-hidden="true">
                      <div className="gb-tp-bar">
                        <span className="gb-tp-dot" />
                        <span className="gb-tp-line" />
                      </div>
                      <div className="gb-tp-body">
                        <div className="gb-tp-side" />
                        <div className="gb-tp-main">
                          <span className="gb-tp-pill" />
                          <span className="gb-tp-block" />
                        </div>
                      </div>
                    </div>
                    <div className="gb-theme-card-meta">
                      <div>
                        <strong>
                          <Sun size={15} aria-hidden="true" /> Light
                        </strong>
                        <span>Clean paper surface for bright rooms</span>
                      </div>
                      {theme === 'light' && (
                        <span className="gb-theme-check" aria-hidden="true">
                          <Check size={14} />
                        </span>
                      )}
                    </div>
                  </button>
                </div>

                <div className="gb-onboarding-key-toggle">
                  <button
                    type="button"
                    className="gb-quiet-link"
                    onClick={() => setShowKeyInput((v) => !v)}
                    aria-expanded={showKeyInput}
                  >
                    <KeyRound size={13} aria-hidden="true" />
                    <span>Have a license key?</span>
                    {showKeyInput ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                  </button>
                  <span className="gb-plan-hint">Current plan: {activeTierLabel}</span>
                </div>

                {showKeyInput && (
                  <div className="gb-settings-card gb-key-drawer">
                    <Input
                      id="onboarding-license-key"
                      label="Offline license key (starts with GB1…)"
                      value={licenseKey}
                      onChange={(e) => setLicenseKey(e.target.value)}
                      placeholder="GB1.eyJ0aWVyIjoiUEVSU09OQUwi..."
                      spellCheck={false}
                    />
                    <div>
                      <Button
                        variant="secondary"
                        disabled={busy || !licenseKey.trim()}
                        onClick={() => void handleActivateLicense()}
                      >
                        Activate license
                      </Button>
                    </div>
                  </div>
                )}

                <div className="gb-onboarding-primary-cta">
                  <Button variant="primary" data-purpose="onboarding-next-btn" onClick={() => go('ai')}>
                    Continue <ArrowRight size={15} />
                  </Button>
                </div>
              </>
            )}

            {step === 'ai' && (
              <>
                <h1 id="onboarding-title">Local AI Engine</h1>
                <p>
                  Choose a local model tier matched to your PC, or stick with instant Search Only. All models run 100%
                  offline — you can continue setup while a download finishes in the background.
                </p>

                <div className="gb-hw-strip" data-purpose="onboarding-hw-summary">
                  <div>
                    <Cpu size={14} aria-hidden="true" />
                    <span>
                      <strong>{hardware?.cpuCores || system?.cpuCores || '?'} cores</strong> ·{' '}
                      {hardware?.cpuModel || system?.cpuModel || 'CPU detected'}
                    </span>
                  </div>
                  <div>
                    <HardDrive size={14} aria-hidden="true" />
                    <span>
                      {system
                        ? `${(system.totalRamMB / 1024).toFixed(1)} GB RAM · ${(system.freeRamMB / 1024).toFixed(1)} GB free`
                        : 'Checking RAM…'}
                    </span>
                  </div>
                  <Badge tone="success">
                    Recommended: {recommendedLabel} · {gpuLabel}
                  </Badge>
                </div>

                <ModelSetupPanel
                  compact
                  onChanged={() => {
                    setSearchOnlyPicked(false);
                    void refresh().catch((err) => setError(toUserSafeError(err, 'system')));
                  }}
                />

                <div
                  className={`gb-search-only-card ${searchOnlyPicked && !system?.isModelOnline ? 'is-selected' : ''}`}
                >
                  <div>
                    <strong>
                      <Search size={15} aria-hidden="true" /> Search Only (No download needed)
                    </strong>
                    <span>
                      Skip model downloads for now. Instant hybrid search and Document Studio work immediately; add a
                      local AI model anytime in Settings.
                    </span>
                  </div>
                  <Button
                    variant={searchOnlyPicked ? 'primary' : 'secondary'}
                    data-purpose="onboarding-search-only-btn"
                    onClick={() => {
                      setSearchOnlyPicked(true);
                      go('knowledge');
                    }}
                  >
                    {searchOnlyPicked ? 'Selected' : 'Use Search Only'}
                  </Button>
                </div>
              </>
            )}

            {step === 'knowledge' && (
              <>
                <h1 id="onboarding-title">Add your knowledge</h1>
                <p>
                  Choose or drop folders containing the documents, spreadsheets, or PDFs you want searchable. Your
                  original files never leave your computer.
                </p>

                <div
                  className={`gb-onboarding-dropzone ${isDragging ? 'is-dragging' : ''}`}
                  data-purpose="onboarding-folder-dropzone"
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
                      void addFolder(droppedPath);
                    } else {
                      setError(toUserSafeError('EACCES', 'files'));
                    }
                  }}
                >
                  <FolderPlus size={26} aria-hidden="true" />
                  <strong>Drag &amp; drop a folder here</strong>
                  <span>Supports Word (.docx), Excel (.xlsx/.xlsb), PDF, Markdown, and code files</span>
                  <Button variant="primary" disabled={busy} onClick={() => void addFolder()}>
                    <FolderOpen size={15} /> Choose folder…
                  </Button>
                </div>

                {busy && (
                  <div className="gb-setup-progress">
                    <Progress
                      label="Indexing selected folder"
                      value={
                        progress?.total > 0
                          ? Math.round((((progress.indexed || 0) + (progress.skipped || 0)) / progress.total) * 100)
                          : undefined
                      }
                    />
                  </div>
                )}

                {folderList.length > 0 && (
                  <div className="gb-onboarding-folders" aria-label="Connected folders">
                    {folderList.map((f) => {
                      const folderName = f.absPath.split(/[\\/]/).filter(Boolean).pop() || f.absPath;
                      return (
                        <div key={f.id} className="gb-onboarding-folder-row">
                          <FolderOpen size={15} aria-hidden="true" />
                          <span title={f.absPath}>{folderName}</span>
                          <Badge tone="success">
                            {f.chunkCount ? `${f.chunkCount.toLocaleString()} sections` : 'Added'}
                          </Badge>
                        </div>
                      );
                    })}
                  </div>
                )}

                <p className="gb-onboarding-tier-note">
                  {activeTierLabel} plan includes{' '}
                  {license?.folderLimit ? `${license.folderLimit} watched folder` : activeTierLabel === 'Free Starter' ? '1 watched folder' : 'unlimited watched folders'}.
                  Original files are never modified during indexing.
                </p>
              </>
            )}

            {step === 'guide' && (
              <>
                <h1 id="onboarding-title">How to use GhostBrain</h1>
                <p>Three quick things to know before you dive in.</p>

                <div className="gb-guide-grid" role="list" aria-label="Quick walkthrough">
                  {guideItems.map((item, idx) => {
                    const Icon = item.icon;
                    const selected = activeGuideIdx === idx;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="listitem"
                        className={`gb-guide-card ${selected ? 'is-selected' : ''}`}
                        onClick={() => setActiveGuideIdx(idx)}
                      >
                        <div className="gb-guide-card-head">
                          <span className="gb-guide-icon" aria-hidden="true">
                            <Icon size={18} />
                          </span>
                          <Badge tone={selected ? 'success' : undefined}>{item.badge}</Badge>
                        </div>
                        <h3>{item.title}</h3>
                        <p>{item.description}</p>
                        {item.preview}
                      </button>
                    );
                  })}
                </div>

                <div className="gb-ready-summary">
                  <span>
                    Theme: <strong>{theme === 'dark' ? 'Dark' : 'Light'}</strong>
                  </span>
                  <span>
                    AI:{' '}
                    <strong>
                      {system?.isModelOnline
                        ? system.activeModelName || 'Local model ready'
                        : bgDownload?.modelName
                        ? `Downloading ${bgDownload.modelName}`
                        : 'Search ready (add AI anytime)'}
                    </strong>
                  </span>
                  <span>
                    Knowledge: <strong>{folderList.length} folder{folderList.length === 1 ? '' : 's'}</strong>
                  </span>
                </div>

                <div className="gb-onboarding-primary-cta">
                  <Button
                    variant="primary"
                    data-purpose="open-ghostbrain-btn"
                    disabled={busy}
                    onClick={() => void finish()}
                  >
                    Open GhostBrain <ArrowRight size={16} />
                  </Button>
                </div>
              </>
            )}
          </div>

          {step !== 'welcome' && (
            <footer className="gb-onboarding-actions gb-onboarding-footer-bar">
              <Button variant="secondary" disabled={busy} onClick={() => go(steps[index - 1])}>
                Back
              </Button>
              {step !== 'guide' && (
                <Button
                  variant={step === 'knowledge' && folderList.length === 0 ? 'secondary' : 'primary'}
                  data-purpose="onboarding-next-btn"
                  disabled={busy}
                  onClick={() => go(steps[index + 1])}
                >
                  {step === 'ai' && bgDownload?.modelName
                    ? 'Continue while downloading'
                    : step === 'knowledge' && folderList.length === 0
                    ? 'Skip for now'
                    : 'Continue'}
                  <ArrowRight size={15} />
                </Button>
              )}
            </footer>
          )}
        </main>
      </section>
    </div>
  );
}
