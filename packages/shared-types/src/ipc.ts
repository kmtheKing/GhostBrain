export type PowerMode = 'performance' | 'balanced' | 'low-power';

export interface WatchedFolder {
  id: number;
  absPath: string;
  label?: string;
  isEnabled: boolean;
  createdAt: number;
  chunkCount?: number;
}

export interface IndexStatus {
  pending: number;
  indexed: number;
  errors: number;
  etaSec: number;
  isPaused: boolean;
}

export interface SearchHit {
  chunkId: number;
  documentId: number;
  relPath: string;
  headingPath?: string;
  text: string;
  rrfScore: number;
}

export interface SearchQueryPayload {
  query: string;
  scope?: {
    allowedFolderIds?: number[];
  };
  limit?: number;
}

export interface ChatCitation {
  chunkId: number;
  documentId: number;
  relPath: string;
  score: number;
  tag?: string;
  headingPath?: string | null;
}

export interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
  citations?: Array<{ relPath?: string; docPath?: string }>;
}

export interface ChatAskPayload {
  conversationId?: number;
  query: string;
  history?: ChatHistoryTurn[];
  pinnedFiles?: string[];
  engineMode?: 'auto' | 'openrouter' | 'local';
  contextMode?: 'auto' | 'workspace' | 'chat';
  isAirGapped?: boolean;
}

export interface ChatAskResponse {
  streamId: string;
}

export interface ChatTokenPayload {
  streamId: string;
  delta: string;
}

export interface ChatDonePayload {
  streamId: string;
  citations: ChatCitation[];
  latencyMs: number;
  tier?: string;
}

export interface RelayStatus {
  connected: boolean;
  deviceId?: string;
  peersCount: number;
  activeSessions?: number;
}

export interface LicenseStatus {
  tier: 'PERSONAL' | 'CLOUD+' | 'CLINIC';
  status: 'active' | 'grace' | 'degraded' | 'unlicensed';
  validUntil?: number;
  updatesUntil?: number;
  offlineGraceRemainingDays?: number;
}

export interface PairedDeviceRecord {
  id: string;
  name: string;
  kind: 'mobile' | 'tablet' | 'laptop';
  fingerprint: string;
  connectionType: string;
  ip?: string;
  permissions: string;
  status: 'active' | 'syncing' | 'idle' | 'revoked';
  lastPingAt?: number;
  createdAt: number;
}

export interface PairingSessionInfo {
  userCode: string;
  qrPayload: string;
  expiresInSec: number;
  fingerprint: string;
}

export interface SystemTelemetry {
  cpuLoad: number;
  cpuCores: number;
  cpuModel: string;
  totalRamMB: number;
  freeRamMB: number;
  usedRamMB: number;
  processHeapMB: number;
  processRssMB: number;
  platform: string;
  arch: string;
  hostname: string;
  uptimeSec: number;
  isModelOnline: boolean;
  hasOpenRouter?: boolean;
  activeModelName?: string | null;
  installedModels: string[];
  operatingState?: 'OPTIMAL' | 'LIMITED' | 'EMERGENCY';
  ladderLevel?: number;
  ladderLabel?: string;
  protectedHeadroomMB?: number;
  availableBudgetMB?: number;
  governorReason?: string;
}

export interface ModelCatalogItem {
  id: string;
  name: string;
  tier: 'GPU_HIGH' | 'CPU_LITE' | 'STANDBY_LIGHT' | 'UNIVERSAL_EMBEDDER';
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

export interface ModelDownloadProgressPayload {
  modelName: string;
  percent: number;
  downloadedMB: number;
  totalMB: number;
  speedMBps: number;
  downloadedBytes: number;
  totalBytes: number;
}

export interface WorkspaceFileItem {
  path: string;
  name?: string;
  relPath: string;
  folderPath?: string;
  size: number;
  mtime?: number;
  ext: string;
}

// IPC Channels Typed Interface
export interface GhostBrainApi {
  // Folders
  listFolders: () => Promise<WatchedFolder[]>;
  addFolder: (absPath?: string) => Promise<WatchedFolder | null>;
  removeFolder: (folderId: number) => Promise<boolean>;
  reindexFolder?: (folderPath: string) => Promise<any>;
  onFoldersUpdated?: (callback: () => void) => () => void;
  listWorkspaceFiles?: () => Promise<WorkspaceFileItem[]>;

  // Indexing
  getIndexStatus: () => Promise<IndexStatus>;
  onIndexStatus: (callback: (status: IndexStatus) => void) => () => void;
  pauseIndexing: (pause: boolean) => Promise<boolean>;

  // Search & Chat
  search: (payload: SearchQueryPayload) => Promise<SearchHit[]>;
  ask: (payload: ChatAskPayload) => Promise<ChatAskResponse>;
  onChatToken: (callback: (payload: ChatTokenPayload) => void) => () => void;
  onChatDone: (callback: (payload: ChatDonePayload) => void) => () => void;

  // Power Modes
  getPowerMode: () => Promise<PowerMode>;
  setPowerMode: (mode: PowerMode) => Promise<boolean>;

  // Relay
  getRelayStatus: () => Promise<RelayStatus>;
  onRelayStatus: (callback: (status: RelayStatus) => void) => () => void;

  // Licensing
  getLicenseStatus: () => Promise<LicenseStatus>;
  activateLicense: (key: string) => Promise<boolean>;

  // Device Pairing & Keychain
  generatePairingSession: () => Promise<PairingSessionInfo>;
  listPairedDevices: () => Promise<PairedDeviceRecord[]>;
  getDeviceHistory?: () => Promise<{ devices: any[]; capturedItems: any[] }>;
  revokePairedDevice: (deviceId: string) => Promise<boolean>;

  // Tier-based LLM Setup & On-Demand Catalog Installer
  setupTier?: (tier: 'low' | 'balanced' | 'high') => Promise<{ success: boolean; model: string }>;
  onPullProgress?: (callback: (progress: any) => void) => () => void;
  getModelCatalog?: () => Promise<ModelCatalogItem[]>;
  installRecommendedModel?: () => Promise<{ success: boolean; modelName?: string; tier?: string; path?: string; error?: string }>;
  installModel?: (modelName: string) => Promise<{ success: boolean; modelName?: string; path?: string; error?: string }>;
  activateModel?: (modelName: string) => Promise<{ success: boolean; error?: string }>;
  cancelInstallModel?: (modelName: string) => Promise<boolean>;
  deleteModel?: (modelName: string) => Promise<{ success: boolean; modelName: string; freedBytes: number }>;
  unloadModel?: () => Promise<boolean>;
  onModelInstallProgress?: (callback: (progress: ModelDownloadProgressPayload) => void) => () => void;
  // System Telemetry & Native Dialogs
  getSystemTelemetry: () => Promise<SystemTelemetry>;
  selectModelFile: () => Promise<string | null>;
  copyText?: (text: string) => Promise<boolean>;

  // Master RAG Foundation Channels & Unified Aliases
  selectRagFolder?: () => Promise<string | null>;
  selectFolder?: () => Promise<string | null>;
  indexRagFolder?: (folderPath: string) => Promise<any>;
  indexFolder?: (folderPath: string) => Promise<any>;
  ragSearch?: (query: string, limit?: number) => Promise<any>;
  searchRag?: (payload: { query: string; limit?: number }) => Promise<any>;
  readRagFile?: (filePath: string) => Promise<{
    path: string;
    content: string;
    type?: string;
    isBinary?: boolean;
    isCompanion?: boolean;
    previewMarkdown?: string;
    sheets?: Record<string, string[][]>;
    sheetNames?: string[];
    pages?: string[];
    pageCount?: number;
    rawText?: string;
    htmlContent?: string;
  }>;
  writeRagFile?: (filePath: string, content: string | any) => Promise<{ path: string; backupPath?: string; isCompanion: boolean }>;
  onRagIndexProgress?: (callback: (progress: any) => void) => () => void;
  onIndexProgress?: (callback: (progress: any) => void) => () => void;
  cancelInstall?: (modelName: string) => Promise<boolean>;
  onDownloadProgress?: (callback: (progress: any) => void) => () => void;

  // Continuous Chat Timeline Persistence
  getChatHistory?: (conversationId?: string) => Promise<PersistedChatMessage[]>;
  saveChatMessage?: (msg: PersistedChatMessage) => Promise<boolean>;
  clearChatHistory?: (conversationId?: string) => Promise<boolean>;
  resetAppData?: (options?: { keepModels?: boolean }) => Promise<{ success: boolean; error?: string }>;
  onThoughtStep?: (callback: (step: string) => void) => () => void;
  onDevicesUpdated?: (callback: (devices: PairedDeviceRecord[]) => void) => () => void;
  onRemoteMessage?: (callback: (msg: any) => void) => () => void;

  // Sandboxed Drag-and-Drop File Path Bridge
  getPathForFile?: (file: File) => string;

  // Persisted Workspace Activity Feed
  listActivity?: (options?: { category?: ActivityCategory | 'all'; limit?: number }) => Promise<ActivityEvent[]>;
  recordActivity?: (event: Omit<ActivityEvent, 'id' | 'createdAt'> & { createdAt?: number }) => Promise<ActivityEvent>;
  clearActivity?: () => Promise<boolean>;
  onActivityRecorded?: (callback: (event: ActivityEvent) => void) => () => void;

  // Window
  minimizeWindow: () => void;
  maximizeWindow: () => void;
  closeWindow: () => void;
  onMaximizeChange?: (callback: (isMaximized: boolean) => void) => () => void;
}

export type ActivityCategory = 'indexed' | 'modified' | 'search' | 'model' | 'system';

export interface ActivityEvent {
  id: string;
  category: ActivityCategory;
  title: string;
  detail?: string;
  targetPath?: string;
  messageId?: string;
  status?: 'ok' | 'info' | 'warning';
  createdAt: number;
}

export interface PersistedChatMessage {
  id: string;
  conversationId?: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  thoughts?: any;
  toolCalls?: any;
  citations?: any;
  createdAt?: number;
}
