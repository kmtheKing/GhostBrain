export function getRuntimeStatus(governorOptions?: any): {
  modelLoaded: boolean;
  modelPath: string | null;
  tier: string;
  hasOpenRouter?: boolean;
  governor?: {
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
  };
};
export function getModelsDirectory(): string;
export function setModelsDirectory(dir: string): void;
export function findLocalGgufModel(modelsDir?: string, options?: { preferStandby?: boolean }): string | null;
export function hotLoadModel(modelPath: string, governorOptions?: any): Promise<{ success: boolean; reason?: string }>;
export function unloadModel(): Promise<boolean>;
export function initWorker(options?: any): Promise<{ activeProfile: any; dbPath: string; governor?: any }>;
export function classifySemanticIntent(rawQuery: string, history?: any[]): 'CHIT_CHAT' | 'KNOWLEDGE_SEARCH' | 'WORKSPACE_EDIT';
export function shouldInjectWorkspaceContext(rawQuery: string, hits?: any[]): boolean;
export function filterRelevantHits(rawQuery: string, hits?: any[]): any[];
export function extractMemoriesFromHistory(
  dbOrStore: any,
  messages: Array<{ role?: string; content: string }>,
  config?: { isAirGapped?: boolean; customFetch?: (prompt: string, transcript: string) => Promise<string> }
): Promise<{ extracted: string[]; inserted: number; source: string }>;

export function getVectorStore(): any;
export function setVectorStore(store: any): void;

export function getWatchedFolders(dbOrStore: any): string[];
export function getRecentChatHistory(dbOrStore: any, limit?: number, conversationId?: string | number): Array<{ role: string; content: string; citations?: any[] }>;

export function listWatchedFiles(folders?: string[]): Array<{
  path: string;
  name?: string;
  relPath: string;
  folderPath?: string;
  size: number;
  mtime?: number;
  ext: string;
}>;

export function summarizeFile(filePath: string, allowedRoots?: string[]): Promise<{
  path: string;
  type: string;
  lineCount: number;
  charCount: number;
  headings: string[];
  summary: string;
}>;

export function indexFolder(
  folderPath: string,
  onProgress?: (progress: { current: string; total: number; indexed: number; skipped: number }) => void,
  customStore?: any
): Promise<{
  folderPath: string;
  totalFiles: number;
  filesIndexed: number;
  filesSkipped: number;
  durationMs: number;
}>;

export function executeSearch(
  dbOrStore: any,
  payload: {
    query: string;
    limit?: number;
    ftsOnly?: boolean;
    activeFilePath?: string | null;
    scope?: 'active_file' | 'all_folders';
    governorOptions?: any;
  },
  profile?: any
): {
  hits: any[];
  latencyMs: number;
  mode?: string;
  error?: string;
};

export interface RagProgressEvent {
  streamId: string;
  stage: 'searching' | 'reading_sources' | 'generating';
  label: string;
  matchCount?: number;
  confidence?: 'SUPPORTED' | 'PARTIAL' | 'ABSTAIN';
  timestamp: number;
}

export function processChatStream(
  dbOrStore: any,
  payload: {
    query: string;
    streamId?: string;
    conversationId?: number | string;
    activeFilePath?: string | null;
    scope?: 'active_file' | 'all_folders';
    forceOpenRouter?: boolean;
    forceLocalLlm?: boolean;
    isAirGapped?: boolean;
    triggerMemoryExtraction?: boolean;
    timeoutMs?: number;
    engineMode?: 'auto' | 'openrouter' | 'local';
    contextMode?: 'auto' | 'workspace' | 'chat';
    history?: Array<{ role: string; content: string; citations?: any[] }>;
    governorOptions?: any;
  },
  onToken: (token: { streamId: string; delta: string }) => void,
  onDone: (done: {
    streamId: string;
    citations: any[];
    latencyMs: number;
    tier?: string;
    confidence?: 'SUPPORTED' | 'PARTIAL' | 'ABSTAIN';
    intent?: 'CHITCHAT' | 'DOC_QA' | 'DOC_DRAFT';
    ttftMs?: number | null;
    tokensPerSec?: number | null;
    rewrittenQuery?: string | null;
  }) => void,
  profile?: any,
  onThought?: ((step: string) => void) | null,
  onProgress?: ((progress: RagProgressEvent) => void) | null
): Promise<{
  streamId: string;
  totalLatency?: number;
  systemPromptUsed?: string;
  intent?: string;
  ragIntent?: 'CHITCHAT' | 'DOC_QA' | 'DOC_DRAFT';
  confidence?: 'SUPPORTED' | 'PARTIAL' | 'ABSTAIN';
  ttftMs?: number | null;
  tokensPerSec?: number | null;
  rewrittenQuery?: string | null;
}>;

export function safeReadFile(filePath: string, allowedRoots?: string[], options?: any): Promise<{
  path: string;
  content: string;
  isBinary?: boolean;
  previewMarkdown?: string;
}>;

export function safeWriteFile(filePath: string, content: string, allowedRoots?: string[], options?: any): Promise<{
  path: string;
  backupPath?: string;
  isCompanion: boolean;
}>;
