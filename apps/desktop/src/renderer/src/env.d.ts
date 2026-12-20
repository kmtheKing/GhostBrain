/// <reference types="vite/client" />
import type { GhostBrainApi, ActivityCategory, ActivityEvent } from '@ghostbrain/shared-types';
import type { IpcResult } from './errors';

export type IntelligenceTierId = 'MID' | 'HIGH' | 'MAX';

export interface HardwareProfileView {
  recommendedTier: IntelligenceTierId;
  selectedTier: IntelligenceTierId;
  tier: 'GPU_HIGH' | 'CPU_LITE' | 'SEARCH_ONLY';
  totalRamMB: number;
  availableRamMB: number;
  osHeadroomReserveMB: number;
  usableRamAfterReserveMB: number;
  totalMemGB: number;
  cpuCores: number;
  cpuModel: string;
  dedicatedVramMB: number;
  isCpuOnly: boolean;
  forceCpuOnly: boolean;
  isBelowMinimumRam: boolean;
  gpu: {
    hasGpu: boolean;
    isCpuOnly: boolean;
    backend: string;
    dedicatedVramMB: number;
    devices: string[];
    forceCpuOnly?: boolean;
  };
}

export interface RagProgressEvent {
  streamId: string;
  stage: 'searching' | 'reading_sources' | 'generating';
  label: string;
  matchCount?: number;
  confidence?: 'SUPPORTED' | 'PARTIAL' | 'ABSTAIN';
  timestamp: number;
}

export interface ExtendedGhostBrainApi extends GhostBrainApi {
  invokeSafe?: <T = unknown>(channel: string, ...args: unknown[]) => Promise<IpcResult<T>>;
  reportRendererError?: (payload: {
    scope: string;
    message: string;
    stack?: string;
    componentStack?: string;
  }) => Promise<IpcResult<boolean>>;
  getHardwareProfile?: () => Promise<HardwareProfileView>;
  setForceCpuOnly?: (enabled: boolean) => Promise<HardwareProfileView>;
  setSelectedTier?: (tier: IntelligenceTierId) => Promise<HardwareProfileView>;
  onRagProgress?: (callback: (progress: RagProgressEvent) => void) => () => void;
  listActivity?: (options?: { category?: ActivityCategory | 'all'; limit?: number }) => Promise<ActivityEvent[]>;
  recordActivity?: (event: Omit<ActivityEvent, 'id' | 'createdAt'> & { createdAt?: number }) => Promise<ActivityEvent>;
  clearActivity?: () => Promise<boolean>;
  onActivityRecorded?: (callback: (event: ActivityEvent) => void) => () => void;
}

declare global {
  interface Window {
    ghostbrain: ExtendedGhostBrainApi;
  }
}
