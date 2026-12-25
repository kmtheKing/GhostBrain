import { useCallback, useEffect, useState } from 'react';
import { Cpu, HardDrive, Sparkles, SlidersHorizontal } from 'lucide-react';
import type { SystemTelemetry } from '@ghostbrain/shared-types';
import { Badge, Button } from '../../../../../web/src/ui';
import { ModelSetupPanel } from './ModelSetupPanel';
import type { HardwareProfileView } from '../env';

interface AiModelsViewProps {
  active: boolean;
  onChanged: () => void;
  onOpenAdvancedSettings: () => void;
}

export function AiModelsView({ active, onChanged, onOpenAdvancedSettings }: AiModelsViewProps) {
  const [system, setSystem] = useState<SystemTelemetry | null>(null);
  const [hardware, setHardware] = useState<HardwareProfileView | null>(null);

  const loadHardware = useCallback(async () => {
    const [sys, hw] = await Promise.all([
      window.ghostbrain?.getSystemTelemetry?.().catch(() => null) ?? Promise.resolve(null),
      window.ghostbrain?.getHardwareProfile?.().catch(() => null) ?? Promise.resolve(null)
    ]);
    if (sys) setSystem(sys);
    if (hw) setHardware(hw);
  }, []);

  useEffect(() => {
    if (!active) return;
    void loadHardware();
  }, [active, loadHardware]);

  const gpuLabel = hardware
    ? hardware.isCpuOnly
      ? hardware.forceCpuOnly
        ? 'CPU-only (forced for testing)'
        : 'CPU-only mode'
      : `${hardware.gpu.devices[0] || 'Dedicated GPU'} (${Math.round(hardware.dedicatedVramMB / 1024)} GB VRAM)`
    : 'Detecting…';

  const recommendedLabel = hardware
    ? hardware.recommendedTier === 'MAX'
      ? 'Max'
      : hardware.recommendedTier === 'HIGH'
      ? 'High'
      : 'Mid'
    : 'Mid';

  return (
    <section className="gb-destination gb-management" data-purpose="ai-models-view">
      <header>
        <div>
          <h1>AI Models</h1>
          <p>
            Download, switch, and manage local offline AI models directly on this computer. Your PC’s recommended tier
            keeps 2.0 GB of RAM free for smooth everyday work.
          </p>
        </div>
        <Button variant="secondary" onClick={onOpenAdvancedSettings}>
          <SlidersHorizontal size={15} aria-hidden="true" /> Compute &amp; Advanced
        </Button>
      </header>

      <div className="gb-privacy-stats">
        <div className="gb-privacy-stat">
          <span>
            <Sparkles size={13} aria-hidden="true" /> Active engine
          </span>
          <strong>{system?.isModelOnline ? 'Local AI' : 'Search Only'}</strong>
          <small>{system?.isModelOnline ? system.activeModelName || 'Loaded in memory' : 'Instant search always ready'}</small>
        </div>
        <div className="gb-privacy-stat">
          <span>
            <Cpu size={13} aria-hidden="true" /> Processor
          </span>
          <strong>{hardware?.cpuCores || system?.cpuCores || '—'} cores</strong>
          <small>{hardware?.cpuModel || system?.cpuModel || 'Detecting CPU'}</small>
        </div>
        <div className="gb-privacy-stat">
          <span>
            <HardDrive size={13} aria-hidden="true" /> Memory headroom
          </span>
          <strong>{system ? `${(system.freeRamMB / 1024).toFixed(1)} GB` : '—'}</strong>
          <small>{system ? `free of ${(system.totalRamMB / 1024).toFixed(1)} GB total` : 'Checking RAM'}</small>
        </div>
        <div className="gb-privacy-stat is-accent">
          <span>Recommended tier</span>
          <strong>{recommendedLabel}</strong>
          <small>{gpuLabel}</small>
        </div>
      </div>

      <ModelSetupPanel
        onChanged={() => {
          void loadHardware();
          onChanged();
        }}
      />

      <div className="gb-management-note" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <Badge tone="success">100% Offline Inference</Badge>
        <span>All downloaded models stay on your drive and run locally with zero cloud API keys or usage fees.</span>
      </div>
    </section>
  );
}
