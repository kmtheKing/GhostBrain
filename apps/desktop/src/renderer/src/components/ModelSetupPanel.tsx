import { useCallback, useEffect, useRef, useState } from 'react';
import type { ModelCatalogItem, SystemTelemetry } from '@ghostbrain/shared-types';
import { Alert, Badge, Button, Dialog } from '../../../../../web/src/ui';
import { UserErrorBanner } from './UserErrorBanner';
import { toUserSafeError, type UserSafeError } from '../errors';
import type { HardwareProfileView, IntelligenceTierId } from '../env';

type TierCatalogItem = ModelCatalogItem & {
  displayName?: string;
  intelligenceTier?: IntelligenceTierId;
  tierLabel?: string;
  minRamGB?: number;
};

const TIER_RANK: Record<IntelligenceTierId, number> = {
  MID: 1,
  HIGH: 2,
  MAX: 3
};

const TIER_TRADEOFF_TEXT: Record<IntelligenceTierId, string> = {
  MID: 'Lightweight memory use with quick replies on standard laptops.',
  HIGH: 'This model uses more memory and may reply more slowly on 8 GB CPU-only laptops.',
  MAX: 'This model needs substantial free memory and will reply noticeably slower without >= 24 GB RAM or >= 8 GB GPU VRAM.'
};

function formatEta(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) return '';
  if (seconds < 60) return `${Math.round(seconds)}s left`;
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return `${mins}m ${secs}s left`;
}

export function ModelSetupPanel({
  onChanged,
  compact = false,
  refreshKey = 0
}: {
  onChanged?: () => void;
  compact?: boolean;
  refreshKey?: number;
}) {
  const [catalog, setCatalog] = useState<TierCatalogItem[]>([]);
  const [system, setSystem] = useState<SystemTelemetry | null>(null);
  const [hardware, setHardware] = useState<HardwareProfileView | null>(null);
  const [selectedTier, setSelectedTier] = useState<IntelligenceTierId>('MID');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [lastFailedModel, setLastFailedModel] = useState<string | null>(null);
  const [progress, setProgress] = useState<any>(null);
  const [error, setError] = useState<UserSafeError | null>(null);
  const [notice, setNotice] = useState('');
  const [remove, setRemove] = useState<TierCatalogItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const deletingRef = useRef(false);

  const refresh = useCallback(async () => {
    const [models, telemetry, hwProfile] = await Promise.all([
      window.ghostbrain.getModelCatalog?.(),
      window.ghostbrain.getSystemTelemetry(),
      window.ghostbrain.getHardwareProfile?.().catch(() => null)
    ]);
    if (!models) throw new Error('Catalog unavailable');
    setCatalog(models as TierCatalogItem[]);
    setSystem(telemetry);
    if (hwProfile) {
      setHardware(hwProfile);
      setSelectedTier(hwProfile.selectedTier || hwProfile.recommendedTier || 'MID');
    } else {
      const rec = (models as TierCatalogItem[]).find((m) => m.isRecommended);
      if (rec?.intelligenceTier) setSelectedTier(rec.intelligenceTier);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh().catch((err) => {
      setLoading(false);
      setError(toUserSafeError(err, 'model'));
    });
    const unsub = window.ghostbrain.onModelInstallProgress?.(setProgress);
    return () => unsub?.();
  }, [refresh, refreshKey]);

  const perform = async (name: string, operation: () => Promise<any>) => {
    setBusy(name);
    setError(null);
    setNotice('');
    setProgress(null);
    try {
      const result = await operation();
      if (result?.canceled) {
        setNotice('Download paused. Progress has been saved — click Resume Download anytime.');
        await refresh();
        return;
      }
      if (result?.success === false) {
        throw new Error(result?.error || 'Operation failed');
      }
      setLastFailedModel(null);
      await refresh();
      onChanged?.();
      setNotice(result?.warning || 'Model ready for local offline answers.');
    } catch (err: any) {
      if (name !== 'custom') setLastFailedModel(name);
      setError(toUserSafeError(err, 'download model'));
      await refresh().catch(() => {});
    } finally {
      setBusy('');
      setProgress(null);
    }
  };

  const handleSelectTier = (tier: IntelligenceTierId) => {
    setSelectedTier(tier);
    void window.ghostbrain.setSelectedTier?.(tier).catch(() => {});
  };

  const handleErrorAction = (err: UserSafeError) => {
    setError(null);
    if (err.code === 'MODEL_DOWNLOAD_DISK_SPACE' || err.code === 'MODEL_OUT_OF_MEMORY') {
      const midModel = catalog.find((c) => c.intelligenceTier === 'MID') || catalog[0];
      if (midModel) {
        handleSelectTier('MID');
        if (midModel.isInstalled) {
          void perform(midModel.name, () => window.ghostbrain.activateModel!(midModel.name));
        } else {
          void perform(midModel.name, () => window.ghostbrain.installModel!(midModel.name));
        }
      }
      return;
    }
    if (lastFailedModel) {
      void perform(lastFailedModel, () => window.ghostbrain.installModel!(lastFailedModel));
      return;
    }
    void refresh().catch((e) => setError(toUserSafeError(e, 'model')));
  };

  const isLoaded = (item: TierCatalogItem) =>
    Boolean(system?.isModelOnline && (system?.activeModelName === item.name || system?.activeModelName === item.id));

  const orderedCatalog = [...catalog].sort((a, b) => {
    const orderA = a.intelligenceTier ? TIER_RANK[a.intelligenceTier] : 99;
    const orderB = b.intelligenceTier ? TIER_RANK[b.intelligenceTier] : 99;
    return orderA - orderB;
  });

  const recommendedTier: IntelligenceTierId = hardware?.recommendedTier || 'MID';
  const isSelectedAboveRecommendation = TIER_RANK[selectedTier] > TIER_RANK[recommendedTier];
  const gpuLabel = hardware
    ? hardware.isCpuOnly
      ? hardware.forceCpuOnly
        ? 'CPU-only (forced)'
        : 'CPU-only'
      : `${hardware.gpu.devices[0] || 'Dedicated GPU'} (${Math.round(hardware.dedicatedVramMB / 1024)} GB VRAM)`
    : null;

  return (
    <div className="gb-model-setup">
      <div className="gb-settings-card">
        <div className="gb-row">
          <h3>Local model status</h3>
          <Badge tone={system?.isModelOnline ? 'success' : 'warning'}>
            {loading
              ? 'Checking'
              : system?.isModelOnline
              ? `Ready (${system?.activeModelName || 'Loaded'})`
              : 'Not ready'}
          </Badge>
        </div>
        {hardware && (
          <p className="gb-muted" style={{ marginTop: '0.25rem' }}>
            Detected PC: {(hardware.totalRamMB / 1024).toFixed(1)} GB RAM (
            {(hardware.availableRamMB / 1024).toFixed(1)} GB free, 2.0 GB reserved for Windows) ·{' '}
            {hardware.cpuCores} CPU cores · {gpuLabel}
          </p>
        )}
        <p>
          {system?.isModelOnline
            ? `Active model loaded in memory: ${system?.activeModelName || 'Local AI'}.`
            : 'Choose Mid, High, or Max below. Fast local file search always works even without a downloaded model.'}
        </p>
        <div className="gb-row">
          <Button
            variant="secondary"
            disabled={!!busy || isDeleting}
            onClick={() => {
              setError(null);
              void refresh().catch((err) => setError(toUserSafeError(err, 'model')));
            }}
          >
            Refresh status
          </Button>
          {!compact && (
            <Button
              variant="secondary"
              disabled={!!busy || isDeleting}
              onClick={() =>
                void perform('custom', async () => {
                  const selected = await window.ghostbrain.selectModelFile();
                  return { success: true, cancelled: !selected };
                })
              }
            >
              Browse local GGUF
            </Button>
          )}
        </div>
      </div>

      {hardware?.isBelowMinimumRam && (
        <Alert title="Under 8 GB RAM detected" tone="warning">
          This PC has less than 8 GB of total memory. Instant local file search will stay fast, while local AI
          replies may be slower. The Mid model is the lightest option available.
        </Alert>
      )}

      {!hardware?.isBelowMinimumRam && isSelectedAboveRecommendation && (
        <Alert title="Above your PC’s recommended tier" tone="warning">
          {TIER_TRADEOFF_TEXT[selectedTier]} You can still download and use it, or pick{' '}
          {recommendedTier === 'MID' ? 'Mid' : 'High'} for smoother performance.
        </Alert>
      )}

      {error && (
        <UserErrorBanner error={error} onAction={handleErrorAction} onDismiss={() => setError(null)} />
      )}
      {notice && <p role="status">{notice}</p>}

      {(busy || orderedCatalog.some((item) => item.isDownloading)) && (
        <div className="gb-settings-card gb-download-card" data-purpose="download-progress-card">
          {progress ? (() => {
            const pct = Number.isFinite(progress.percent)
              ? Math.max(0, Math.min(100, Math.round(progress.percent)))
              : 0;
            const title =
              progress.status === 'verifying'
                ? `Verifying ${progress.modelName}…`
                : progress.status === 'activating'
                ? `Activating ${progress.modelName} in memory…`
                : `Downloading ${progress.modelName}`;
            const etaText = formatEta(progress.etaSeconds);
            return (
              <>
                <div className="gb-download-header">
                  <span className="gb-download-name" data-purpose="download-model-name">
                    {title}
                  </span>
                  <span className="gb-download-pct" data-purpose="download-model-pct">
                    {pct}%
                  </span>
                </div>
                <div
                  className="gb-download-track"
                  role="progressbar"
                  aria-label={title}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={pct}
                  data-purpose="model-download-progress"
                >
                  <div className="gb-download-fill" style={{ width: `${pct}%` }} />
                </div>
                {progress.status !== 'verifying' && progress.status !== 'activating' && (
                  <p className="gb-download-meta">
                    {progress.downloadedMB ?? 0} MB / {progress.totalMB ?? 0} MB
                    {progress.speedMBps > 0 ? ` · ${progress.speedMBps} MB/s` : ''}
                    {etaText ? ` · ${etaText}` : ''}
                  </p>
                )}
              </>
            );
          })() : (
            <p role="status" style={{ margin: 0 }}>Connecting to model server…</p>
          )}
          {(progress?.modelName || orderedCatalog.find((item) => item.isDownloading)?.name) &&
            progress?.status !== 'activating' &&
            progress?.status !== 'verifying' && (
              <div className="gb-download-actions">
                <Button
                  variant="danger"
                  data-purpose="pause-download-btn"
                  onClick={() => {
                    const name =
                      progress?.modelName || orderedCatalog.find((item) => item.isDownloading)?.name;
                    void window.ghostbrain
                      .cancelInstallModel?.(name)
                      .then(() => {
                        setNotice('Download paused. Progress is saved — click Resume download anytime.');
                        void refresh();
                      })
                      .catch((err) => setError(toUserSafeError(err, 'model')));
                  }}
                >
                  Pause download
                </Button>
              </div>
            )}
        </div>
      )}

      <div className="gb-model-catalog">
        {orderedCatalog.map((item) => {
          const itemTier: IntelligenceTierId = item.intelligenceTier || 'MID';
          const isRec = itemTier === recommendedTier || Boolean(item.isRecommended);
          const isSelected = selectedTier === itemTier;
          const aboveRec = TIER_RANK[itemTier] > TIER_RANK[recommendedTier];

          return (
            <article
              className="gb-settings-card"
              key={item.name}
              data-model-name={item.name}
              data-tier={itemTier}
              onClick={() => handleSelectTier(itemTier)}
              style={{
                cursor: 'pointer',
                outline: isSelected ? '2px solid var(--gb-accent, #5e8c67)' : undefined,
                outlineOffset: isSelected ? '1px' : undefined
              }}
            >
              <div className="gb-row">
                <h3>{item.displayName || item.name}</h3>
                <div className="gb-row" style={{ gap: '0.4rem' }}>
                  {isLoaded(item) && <Badge tone="success">Active</Badge>}
                  {isRec && <Badge tone="success">Recommended for your PC</Badge>}
                </div>
              </div>
              <p>
                {item.sizeFormatted} download · {item.recommendedFor}
              </p>
              <p className="gb-muted">{item.description}</p>
              {aboveRec && !isRec && (
                <p style={{ fontSize: '0.8rem', opacity: 0.9, marginTop: '0.25rem' }}>
                  Performance note: May use more memory or reply more slowly on your current hardware.
                </p>
              )}
              <p>
                {isLoaded(item)
                  ? 'Loaded into memory and ready for local answers.'
                  : item.isInstalled
                  ? 'Downloaded on this PC. Click Activate to load it into memory.'
                  : item.hasPartial
                  ? `Paused at ${Math.round((item.partialSizeBytes || 0) / (1024 * 1024))} MB. Click Resume download to continue.`
                  : 'Not downloaded yet'}
              </p>
              <div className="gb-row" onClick={(e) => e.stopPropagation()}>
                {item.isInstalled ? (
                  <Button
                    variant={isLoaded(item) ? 'secondary' : 'primary'}
                    disabled={!!busy || isDeleting || isLoaded(item)}
                    onClick={() => {
                      handleSelectTier(itemTier);
                      void perform(item.name, async () => {
                        const res = await window.ghostbrain.activateModel!(item.name);
                        if (res?.success === false) throw new Error(res?.error || 'Failed to activate model');
                        return res;
                      });
                    }}
                  >
                    {isLoaded(item) ? 'Active in Memory' : 'Activate'}
                  </Button>
                ) : (
                  <Button
                    variant={item.hasPartial || isRec ? 'primary' : 'secondary'}
                    data-purpose={item.hasPartial ? 'resume-download-btn' : `download-${itemTier.toLowerCase()}-btn`}
                    disabled={!!busy || isDeleting || !!item.isDownloading || !item.downloadUrl}
                    onClick={() => {
                      handleSelectTier(itemTier);
                      void perform(item.name, () => window.ghostbrain.installModel!(item.name));
                    }}
                  >
                    {item.hasPartial ? 'Resume download' : `Download ${item.tierLabel || ''}`.trim()}
                  </Button>
                )}
                {(item.isInstalled || item.hasPartial) && (
                  <Button
                    variant="secondary"
                    disabled={!!busy || isDeleting || !!item.isDownloading}
                    onClick={() => setRemove(item)}
                  >
                    Remove
                  </Button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {!loading && !orderedCatalog.length && (
        <p>No model choices are available right now. Refresh status to try again.</p>
      )}

      <Dialog
        open={!!remove}
        onClose={() => {
          if (!busy && !isDeleting && !deletingRef.current) setRemove(null);
        }}
        title="Remove model files?"
        description="This removes downloaded model weights and partial downloads. It does not remove your indexed folders or conversations."
      >
        <div className="gb-row">
          <Button variant="secondary" disabled={!!busy || isDeleting} onClick={() => setRemove(null)}>
            Keep model
          </Button>
          <Button
            variant="danger"
            disabled={!!busy || isDeleting}
            onClick={() => {
              if (remove && !busy && !isDeleting && !deletingRef.current) {
                deletingRef.current = true;
                setIsDeleting(true);
                void perform(remove.name, async () => {
                  try {
                    const result = await window.ghostbrain.deleteModel!(remove.name);
                    if (result?.success !== false) setRemove(null);
                    return result;
                  } finally {
                    deletingRef.current = false;
                    setIsDeleting(false);
                  }
                });
              }
            }}
          >
            {isDeleting ? 'Removing…' : 'Confirm remove'}
          </Button>
        </div>
        {error && <UserErrorBanner error={error} onDismiss={() => setError(null)} />}
      </Dialog>
    </div>
  );
}
