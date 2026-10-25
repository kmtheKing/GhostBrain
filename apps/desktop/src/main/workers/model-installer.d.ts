export interface CatalogModelEntry {
  id: string;
  name: string;
  tier: 'GPU_HIGH' | 'CPU_LITE' | 'UNIVERSAL_EMBEDDER';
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
  isDownloading?: boolean;
}

export interface ModelDownloadProgress {
  modelName: string;
  percent: number;
  downloadedMB: number;
  totalMB: number;
  speedMBps: number;
  downloadedBytes: number;
  totalBytes: number;
}

export interface DownloadResult {
  success: boolean;
  modelName: string;
  path?: string;
  sizeBytes?: number;
  canceled?: boolean;
  error?: string;
}

export interface DeleteResult {
  success: boolean;
  modelName: string;
  freedBytes: number;
}

export declare const MODEL_CATALOG: Record<string, CatalogModelEntry>;
export declare function getDefaultModelsDir(): string;
export declare function getModelsDirectory(): string;
export declare function getModelCatalog(modelsDir?: string, currentTier?: string, options?: { minSizeBytes?: number }): CatalogModelEntry[];
export declare function getRecommendedModelForTier(tier?: string): CatalogModelEntry | null;
export declare const getRecommendedModel: typeof getRecommendedModelForTier;
export declare function downloadModel(
  modelName: string,
  onProgress?: (p: ModelDownloadProgress) => void,
  options?: { modelsDir?: string }
): Promise<DownloadResult>;
export declare function cancelDownload(modelName: string): boolean;
export declare function deleteModel(modelName: string, modelsDir?: string): DeleteResult;
