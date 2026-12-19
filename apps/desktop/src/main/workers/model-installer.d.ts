export interface CatalogModelEntry {
  id: string;
  name: string;
  displayName?: string;
  intelligenceTier?: 'MID' | 'HIGH' | 'MAX';
  tier: 'GPU_HIGH' | 'CPU_LITE' | 'UNIVERSAL_EMBEDDER';
  tierLabel?: string;
  minRamGB?: number;
  recommendedFor: string;
  sizeBytes: number;
  sizeFormatted: string;
  hfRepo: string;
  hfFile?: string;
  downloadUrl?: string;
  contextLength?: number;
  quant: string;
  description: string;
  isInstalled?: boolean;
  installedPath?: string;
  installedSizeBytes?: number;
  hasPartial?: boolean;
  partialSizeBytes?: number;
  isRecommended?: boolean;
  isStandby?: boolean;
  isDownloading?: boolean;
}

export interface ModelDownloadProgress {
  status?: 'starting' | 'downloading' | 'verifying' | 'activating' | 'completed';
  modelName: string;
  bytesDownloaded?: number;
  downloadedBytes: number;
  totalBytes: number;
  percent: number;
  speedBps?: number;
  speedMBps: number;
  etaSeconds?: number | null;
  downloadedMB: number;
  totalMB: number;
}

export interface DownloadResult {
  success: boolean;
  modelName: string;
  path?: string;
  sizeBytes?: number;
  sha256?: string;
  canceled?: boolean;
  error?: string;
}

export interface DeleteResult {
  success: boolean;
  modelName: string;
  freedBytes: number;
  alreadyRemoved?: boolean;
}

export declare const DEFAULT_USER_AGENT: string;
export declare const MODEL_CATALOG: Record<string, CatalogModelEntry>;
export declare function getDefaultModelsDir(explicitUserDataDir?: string): string;
export declare function getModelsDirectory(explicitUserDataDir?: string): string;
export declare function hasValidGgufHeader(filePath: string): boolean;
export declare function normalizeTierKey(tier?: string): 'MID' | 'HIGH' | 'MAX' | 'SEARCH_ONLY';
export declare function getModelCatalog(
  modelsDir?: string,
  currentTier?: string,
  options?: { minSizeBytes?: number; skipHeaderCheck?: boolean }
): CatalogModelEntry[];
export declare function getRecommendedModelForTier(tier?: string): CatalogModelEntry | null;
export declare const getRecommendedModel: typeof getRecommendedModelForTier;
export declare function fetchFollowingRedirects(
  url: string,
  options?: { headers?: Record<string, string>; signal?: AbortSignal; maxRedirects?: number; method?: string }
): Promise<{ response: Response; finalUrl: string; hops: number }>;
export declare function downloadModel(
  modelName: string,
  onProgress?: (p: ModelDownloadProgress) => void,
  options?: {
    modelsDir?: string;
    urlOverride?: string;
    expectedSizeBytes?: number;
    minValidBytes?: number;
    diskHeadroomBytes?: number;
    expectedSha256?: string;
  }
): Promise<DownloadResult>;
export declare function cancelDownload(
  modelName: string,
  options?: { deletePartial?: boolean; modelsDir?: string }
): boolean;
export declare function deleteModel(modelName: string, modelsDir?: string): DeleteResult;
