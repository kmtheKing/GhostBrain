export interface ResourceGovernorEvaluation {
  operatingState: 'OPTIMAL' | 'LIMITED' | 'EMERGENCY';
  ladderLevel: number;
  ladderId: string;
  ladderLabel: string;
  searchMode: 'hybrid' | 'fts_only';
  allowVectorMath: boolean;
  allowHeavyLocalModel: boolean;
  preferStandbyModel: boolean;
  shouldEmergencyUnload: boolean;
  maxTopK: number;
  maxCtxSize: number;
  totalRamMB: number;
  freeRamMB: number;
  usedRamMB: number;
  protectedHeadroomMB: number;
  availableBudgetMB: number;
  processRssMB: number;
  processHeapMB: number;
  reason: string;
  timestamp: number;
}

export declare const DEFAULT_PROTECTED_HEADROOM_MB: number;
export declare const EMERGENCY_FLOOR_MB: number;
export declare const RAG_LADDER_LEVELS: Record<string, any>;

export function evaluateSystemResources(options?: {
  forceTotalMemMB?: number;
  forceFreeMemMB?: number;
  protectedHeadroomMB?: number;
}): ResourceGovernorEvaluation;

export function canAdmitModelLoad(
  modelSizeBytes?: number,
  options?: any
): {
  safe: boolean;
  projectedFreeMB: number;
  modelSizeMB: number;
  state: ResourceGovernorEvaluation;
};

