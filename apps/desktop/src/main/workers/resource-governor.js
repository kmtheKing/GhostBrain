import os from 'os';

export const DEFAULT_PROTECTED_HEADROOM_MB = 2048; // 2.0 GB strict OS Protected Headroom
export const EMERGENCY_FLOOR_MB = 1100;            // 1.1 GB critical OOM prevention floor

/**
 * 5-Level Adaptive RAG Fallback Ladder Definitions
 */
export const RAG_LADDER_LEVELS = {
  L1_FULL_HYBRID: {
    level: 1,
    id: 'L1_FULL_HYBRID',
    label: 'Level 1 · Full Hybrid RAG',
    operatingState: 'OPTIMAL',
    searchMode: 'hybrid',
    allowVectorMath: true,
    allowHeavyLocalModel: true,
    preferStandbyModel: false,
    shouldEmergencyUnload: false,
    maxTopK: 5,
    maxCtxSize: 4096
  },
  L2_COMPACT_HYBRID: {
    level: 2,
    id: 'L2_COMPACT_HYBRID',
    label: 'Level 2 · Compact Hybrid RAG',
    operatingState: 'OPTIMAL',
    searchMode: 'hybrid',
    allowVectorMath: true,
    allowHeavyLocalModel: true,
    preferStandbyModel: false,
    shouldEmergencyUnload: false,
    maxTopK: 3,
    maxCtxSize: 2048
  },
  L3_FTS5_KEYWORD: {
    level: 3,
    id: 'L3_FTS5_KEYWORD',
    label: 'Level 3 · FTS5 Keyword + LLM',
    operatingState: 'LIMITED',
    searchMode: 'fts_only',
    allowVectorMath: false,
    allowHeavyLocalModel: true,
    preferStandbyModel: false,
    shouldEmergencyUnload: false,
    maxTopK: 3,
    maxCtxSize: 1536
  },
  L4_STANDBY_MODEL: {
    level: 4,
    id: 'L4_STANDBY_MODEL',
    label: 'Level 4 · Standby 0.6B / Cloud + FTS5',
    operatingState: 'LIMITED',
    searchMode: 'fts_only',
    allowVectorMath: false,
    allowHeavyLocalModel: false,
    preferStandbyModel: true,
    shouldEmergencyUnload: false,
    maxTopK: 2,
    maxCtxSize: 1024
  },
  L5_EMERGENCY_SEARCH_ONLY: {
    level: 5,
    id: 'L5_EMERGENCY_SEARCH_ONLY',
    label: 'Level 5 · Emergency Search-Only',
    operatingState: 'EMERGENCY',
    searchMode: 'fts_only',
    allowVectorMath: false,
    allowHeavyLocalModel: false,
    preferStandbyModel: false,
    shouldEmergencyUnload: true,
    maxTopK: 2,
    maxCtxSize: 0
  }
};

/**
 * Evaluates live physical RAM, V8 heap, and OS Protected Headroom budget before admitting inference or retrieval tasks.
 */
export function evaluateSystemResources(options = {}) {
  const totalRamMB = options.forceTotalMemMB ?? Math.round(os.totalmem() / (1024 * 1024));
  const freeRamMB = options.forceFreeMemMB ?? Math.round(os.freemem() / (1024 * 1024));
  const usedRamMB = Math.max(0, totalRamMB - freeRamMB);
  const protectedHeadroomMB = options.protectedHeadroomMB ?? DEFAULT_PROTECTED_HEADROOM_MB;

  const memUsage = process.memoryUsage();
  const processRssMB = Math.round(memUsage.rss / (1024 * 1024));
  const processHeapMB = Math.round(memUsage.heapUsed / (1024 * 1024));
  const availableBudgetMB = Math.max(0, freeRamMB - protectedHeadroomMB);

  let selected = RAG_LADDER_LEVELS.L1_FULL_HYBRID;
  let reason = `Optimal headroom (${freeRamMB} MB free, ${protectedHeadroomMB} MB OS reserve intact). Full Hybrid RRF + LLM active.`;

  if (freeRamMB < EMERGENCY_FLOOR_MB) {
    selected = RAG_LADDER_LEVELS.L5_EMERGENCY_SEARCH_ONLY;
    reason = `Emergency RAM floor triggered (${freeRamMB} MB free < ${EMERGENCY_FLOOR_MB} MB minimum). Local GGUF weights unloaded to prevent V8 OOM; using Zero-LLM FTS5 Search.`;
  } else if (freeRamMB < 1500) {
    selected = RAG_LADDER_LEVELS.L4_STANDBY_MODEL;
    reason = `High memory pressure (${freeRamMB} MB free < ${protectedHeadroomMB} MB protected reserve). Stepped down to FTS5 Keyword retrieval + Standby 0.6B / Cloud Co-processor.`;
  } else if (freeRamMB < protectedHeadroomMB) {
    selected = RAG_LADDER_LEVELS.L3_FTS5_KEYWORD;
    reason = `Memory constrained (${freeRamMB} MB free < ${protectedHeadroomMB} MB protected reserve). Bypassing vector math in RAM; using fast SQLite FTS5 BM25 keyword retrieval.`;
  } else if (freeRamMB < 2560) {
    selected = RAG_LADDER_LEVELS.L2_COMPACT_HYBRID;
    reason = `Protected 2.0 GB OS headroom active (${freeRamMB} MB free). Running Compact Hybrid RRF (topK=3, 2048 context).`;
  }

  return {
    operatingState: selected.operatingState,
    ladderLevel: selected.level,
    ladderId: selected.id,
    ladderLabel: selected.label,
    searchMode: selected.searchMode,
    allowVectorMath: selected.allowVectorMath,
    allowHeavyLocalModel: selected.allowHeavyLocalModel,
    preferStandbyModel: selected.preferStandbyModel,
    shouldEmergencyUnload: selected.shouldEmergencyUnload,
    maxTopK: selected.maxTopK,
    maxCtxSize: selected.maxCtxSize,
    totalRamMB,
    freeRamMB,
    usedRamMB,
    protectedHeadroomMB,
    availableBudgetMB,
    processRssMB,
    processHeapMB,
    reason,
    timestamp: Date.now()
  };
}

/**
 * Checks whether loading a specific model size (in bytes) is safe without violating the OS Protected Headroom floor.
 */
export function canAdmitModelLoad(modelSizeBytes = 0, options = {}) {
  const state = evaluateSystemResources(options);
  const modelSizeMB = Math.round(modelSizeBytes / (1024 * 1024));
  // Enforce strict OS Protected Headroom (2,048 MB default) after model load
  const projectedFreeMB = state.freeRamMB - modelSizeMB;
  const safe = projectedFreeMB >= state.protectedHeadroomMB && !state.shouldEmergencyUnload;
  return {
    safe,
    projectedFreeMB,
    modelSizeMB,
    state
  };
}

