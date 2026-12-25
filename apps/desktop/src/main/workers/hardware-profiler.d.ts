export type IntelligenceTier = 'MID' | 'HIGH' | 'MAX';

export interface GpuCapabilities {
  hasGpu: boolean;
  isCpuOnly: boolean;
  backend: string;
  dedicatedVramMB: number;
  vramMB?: number;
  devices: string[];
  forceCpuOnly?: boolean;
}

export interface ModelConfig {
  model: string | null;
  gpuLayers: string | number;
  ctxSize: number;
  topKChunks: number;
  threads: number;
  embedBatchSize: number;
  llmEnabled: boolean;
}

export interface HardwareProfile {
  tier: 'GPU_HIGH' | 'CPU_LITE' | 'SEARCH_ONLY';
  recommendedTier: IntelligenceTier;
  intelligenceTier: IntelligenceTier;
  totalMemGB: number;
  totalRamMB: number;
  availableRamMB: number;
  osHeadroomReserveMB: number;
  usableRamAfterReserveMB: number;
  cpuCores: number;
  cpuModel: string;
  cpus: number;
  dedicatedVramMB: number;
  isCpuOnly: boolean;
  forceCpuOnly: boolean;
  isBelowMinimumRam: boolean;
  gpu: GpuCapabilities;
  modelConfig: ModelConfig;
}

export interface ProfileOptions {
  forceGpu?: boolean;
  forceCpuOnly?: boolean;
  forceGpuBackend?: string;
  forceVramMB?: number;
  forceTotalMemBytes?: number;
  forceFreeMemBytes?: number;
  forceCpus?: number;
  forceCpuModel?: string;
  enforceLiveHeadroom?: boolean;
}

export const OS_HEADROOM_RESERVE_MB: number;
export const MIN_DEDICATED_VRAM_MB: number;
export const INTELLIGENCE_TIER_MODELS: Record<IntelligenceTier, string>;

export function configureNvidiaVulkanDriver(): Record<string, string>;
export function detectGpuCapabilities(options?: ProfileOptions): Promise<GpuCapabilities>;
export function recommendIntelligenceTier(params: {
  totalRamMB: number;
  availableRamMB: number;
  dedicatedVramMB?: number;
  isCpuOnly?: boolean;
  enforceLiveHeadroom?: boolean;
}): IntelligenceTier;
export function profileHardware(options?: ProfileOptions): Promise<HardwareProfile>;
