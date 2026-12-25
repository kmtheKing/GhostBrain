import { contextBridge, ipcRenderer, webUtils, type IpcRendererEvent } from 'electron';
import type {
  GhostBrainApi,
  PowerMode,
  SearchQueryPayload,
  ChatAskPayload,
  IndexStatus,
  ChatTokenPayload,
  ChatDonePayload,
  RelayStatus,
  SystemTelemetry,
  PairedDeviceRecord,
  PairingSessionInfo
} from '@ghostbrain/shared-types';
import {
  attachUserSafeError,
  isIpcResult,
  toUserSafeError,
  type IpcResult
} from '../main/errors.js';

async function invokeEnvelope<T>(channel: string, ...args: unknown[]): Promise<IpcResult<T>> {
  try {
    const raw = await ipcRenderer.invoke(channel, ...args);
    if (isIpcResult<T>(raw)) {
      return raw;
    }
    return { ok: true, data: raw as T };
  } catch (err) {
    return { ok: false, error: toUserSafeError(err, channel) };
  }
}

async function invokeData<T>(channel: string, ...args: unknown[]): Promise<T> {
  const envelope = await invokeEnvelope<T>(channel, ...args);
  if (!envelope.ok) {
    throw attachUserSafeError(envelope.error);
  }
  return envelope.data;
}

const api: GhostBrainApi & {
  invokeSafe: <T = unknown>(channel: string, ...args: unknown[]) => Promise<IpcResult<T>>;
  reportRendererError: (payload: {
    scope: string;
    message: string;
    stack?: string;
    componentStack?: string;
  }) => Promise<IpcResult<boolean>>;
  getHardwareProfile: () => Promise<any>;
  setForceCpuOnly: (enabled: boolean) => Promise<any>;
  setSelectedTier: (tier: 'MID' | 'HIGH' | 'MAX') => Promise<any>;
  getPathForFile: (file: File) => string;
  onRagProgress: (callback: (progress: any) => void) => () => void;
} = {
  invokeSafe: <T = unknown>(channel: string, ...args: unknown[]) => invokeEnvelope<T>(channel, ...args),
  reportRendererError: (payload) => invokeEnvelope<boolean>('logger:renderer-error', payload),
  getHardwareProfile: () => invokeData('hardware:get-profile'),
  setForceCpuOnly: (enabled: boolean) => invokeData('hardware:set-force-cpu', enabled),
  setSelectedTier: (tier: 'MID' | 'HIGH' | 'MAX') => invokeData('hardware:set-tier', tier),
  getPathForFile: (file: File): string => {
    try {
      if (webUtils && typeof webUtils.getPathForFile === 'function') {
        return webUtils.getPathForFile(file) || '';
      }
    } catch {
      // Safe fallback when webUtils is unavailable or file is not backed by disk
    }
    return '';
  },

  // Folders
  listFolders: () => invokeData('folders:list'),
  addFolder: (absPath?: string) => invokeData('folders:add', absPath),
  removeFolder: (folderId: number) => invokeData('folders:remove', folderId),
  reindexFolder: (folderPath: string) => invokeData('rag:reindex-folder', folderPath),
  onFoldersUpdated: (callback: () => void) => {
    const handler = (): void => callback();
    ipcRenderer.on('folders:updated', handler);
    return () => ipcRenderer.removeListener('folders:updated', handler);
  },

  // Indexing
  getIndexStatus: () => invokeData('index:status'),
  onIndexStatus: (callback: (status: IndexStatus) => void) => {
    const handler = (_: IpcRendererEvent, status: IndexStatus): void => callback(status);
    ipcRenderer.on('index:status', handler);
    return () => ipcRenderer.removeListener('index:status', handler);
  },
  pauseIndexing: (pause: boolean) => invokeData('index:pause', pause),

  // Search & Chat
  search: (payload: SearchQueryPayload) => invokeData('search:query', payload),
  ask: (payload: ChatAskPayload) => invokeData('chat:ask', payload),
  onChatToken: (callback: (payload: ChatTokenPayload) => void) => {
    const handler = (_: IpcRendererEvent, payload: ChatTokenPayload): void => callback(payload);
    ipcRenderer.on('chat:token', handler);
    return () => ipcRenderer.removeListener('chat:token', handler);
  },
  onChatDone: (callback: (payload: ChatDonePayload) => void) => {
    const handler = (_: IpcRendererEvent, payload: ChatDonePayload): void => callback(payload);
    ipcRenderer.on('chat:done', handler);
    return () => ipcRenderer.removeListener('chat:done', handler);
  },

  // Power Modes
  getPowerMode: () => invokeData('power:get'),
  setPowerMode: (mode: PowerMode) => invokeData('power:set', mode),

  // Relay
  getRelayStatus: () => invokeData('relay:status'),
  onRelayStatus: (callback: (status: RelayStatus) => void) => {
    const handler = (_: IpcRendererEvent, status: RelayStatus): void => callback(status);
    ipcRenderer.on('relay:status', handler);
    return () => ipcRenderer.removeListener('relay:status', handler);
  },

  // Licensing
  getLicenseStatus: () => invokeData('license:status'),
  activateLicense: (key: string) => invokeData('license:activate', key),

  // Device Pairing & Keychain
  generatePairingSession: (): Promise<PairingSessionInfo> => invokeData('devices:generatePairing'),
  listPairedDevices: (): Promise<PairedDeviceRecord[]> => invokeData('devices:list'),
  getDeviceHistory: (): Promise<{ devices: any[]; capturedItems: any[] }> => invokeData('devices:history'),
  revokePairedDevice: (deviceId: string): Promise<boolean> => invokeData('devices:revoke', deviceId),

  // Tier-based LLM Setup & Model Catalog Installer
  setupTier: (tier: 'low' | 'balanced' | 'high') => invokeData('llm:setupTier', tier),
  onPullProgress: (callback: (progress: any) => void) => {
    const handler = (_: IpcRendererEvent, p: any) => callback(p);
    ipcRenderer.on('llm:pull-progress', handler);
    return () => ipcRenderer.removeListener('llm:pull-progress', handler);
  },
  getModelCatalog: () => invokeData('llm:get-catalog'),
  installRecommendedModel: () => invokeData('llm:install-recommended'),
  installModel: (modelName: string) => invokeData('llm:install-model', modelName),
  activateModel: (modelName: string) => invokeData('llm:activateModel', modelName),
  cancelInstallModel: (modelName: string) => invokeData('llm:cancel-install', modelName),
  cancelInstall: (modelName: string) => invokeData('llm:cancel-install', modelName),
  deleteModel: (modelName: string) => invokeData('llm:delete-model', modelName),
  unloadModel: () => invokeData('llm:unload-model'),
  onModelInstallProgress: (callback: (progress: any) => void) => {
    const handler = (_: IpcRendererEvent, p: any) => callback(p);
    ipcRenderer.on('llm:download-progress', handler);
    return () => ipcRenderer.removeListener('llm:download-progress', handler);
  },
  onDownloadProgress: (callback: (progress: any) => void) => {
    const handler = (_: IpcRendererEvent, p: any) => callback(p);
    ipcRenderer.on('llm:download-progress', handler);
    return () => ipcRenderer.removeListener('llm:download-progress', handler);
  },
  // System Telemetry & Native Dialogs
  getSystemTelemetry: (): Promise<SystemTelemetry> => invokeData('system:telemetry'),
  selectModelFile: (): Promise<string | null> => invokeData('dialog:selectModelFile'),
  copyText: (text: string): Promise<boolean> => invokeData('system:copy-text', text),

  // Window Controls
  minimizeWindow: () => ipcRenderer.send('window:minimize'),
  maximizeWindow: () => ipcRenderer.send('window:maximize'),
  closeWindow: () => ipcRenderer.send('window:close'),
  onMaximizeChange: (callback: (isMaximized: boolean) => void) => {
    const handler = (_: IpcRendererEvent, isMax: boolean): void => callback(isMax);
    ipcRenderer.on('window:maximize-change', handler);
    return () => ipcRenderer.removeListener('window:maximize-change', handler);
  },

  // Master RAG Operations (Universal Ingestion & Safe Write)
  selectRagFolder: () => invokeData('rag:select-folder'),
  selectFolder: () => invokeData('rag:select-folder'),
  indexRagFolder: (folderPath: string) => invokeData('rag:index-folder', folderPath),
  indexFolder: (folderPath: string) => invokeData('rag:index-folder', folderPath),
  ragSearch: (query: string, limit?: number, options?: { activeFilePath?: string | null; scope?: 'active_file' | 'all_folders' }) =>
    invokeData('rag:search', { query, limit, ...(options || {}) }),
  listWorkspaceFiles: () => invokeData('rag:list-files'),
  readRagFile: (targetPath: string) => invokeData('rag:read-file', targetPath),
  writeRagFile: (targetPath: string, content: string) => invokeData('rag:write-file', targetPath, content),
  onRagIndexProgress: (callback: (progress: any) => void) => {
    const handler = (_: IpcRendererEvent, p: any): void => callback(p);
    ipcRenderer.on('rag:index-progress', handler);
    return () => ipcRenderer.removeListener('rag:index-progress', handler);
  },
  onIndexProgress: (callback: (progress: any) => void) => {
    const handler = (_: IpcRendererEvent, p: any): void => callback(p);
    ipcRenderer.on('rag:index-progress', handler);
    return () => ipcRenderer.removeListener('rag:index-progress', handler);
  },

  // Continuous Chat Timeline Persistence
  getChatHistory: (conversationId?: string) => invokeData('chat:get-history', conversationId),
  saveChatMessage: (msg: any) => invokeData('chat:save-message', msg),
  clearChatHistory: (conversationId?: string) => invokeData('chat:clear-history', conversationId),
  resetAppData: (options?: { keepModels?: boolean }) => invokeData('system:reset-data', options),
  onThoughtStep: (callback: (step: string) => void) => {
    const handler = (_: IpcRendererEvent, step: string): void => callback(step);
    ipcRenderer.on('rag:thought-step', handler);
    return () => ipcRenderer.removeListener('rag:thought-step', handler);
  },
  onRagProgress: (callback: (progress: any) => void) => {
    const handler = (_: IpcRendererEvent, progress: any): void => callback(progress);
    ipcRenderer.on('rag:progress', handler);
    return () => ipcRenderer.removeListener('rag:progress', handler);
  },
  onDevicesUpdated: (callback: (devices: any[]) => void) => {
    const handler = (_: IpcRendererEvent, devices: any[]): void => callback(devices);
    ipcRenderer.on('devices:updated', handler);
    return () => ipcRenderer.removeListener('devices:updated', handler);
  },
  onRemoteMessage: (callback: (msg: any) => void) => {
    const handler = (_: IpcRendererEvent, msg: any): void => callback(msg);
    ipcRenderer.on('chat:remote-message', handler);
    return () => ipcRenderer.removeListener('chat:remote-message', handler);
  },

  // Persisted Workspace Activity Feed
  listActivity: (options?: { category?: 'indexed' | 'modified' | 'search' | 'model' | 'system' | 'all'; limit?: number }) =>
    invokeData('activity:list', options),
  recordActivity: (event: any) => invokeData('activity:record', event),
  clearActivity: () => invokeData('activity:clear'),
  onActivityRecorded: (callback: (event: any) => void) => {
    const handler = (_: IpcRendererEvent, event: any): void => callback(event);
    ipcRenderer.on('activity:recorded', handler);
    return () => ipcRenderer.removeListener('activity:recorded', handler);
  }
};

// Expose safe context bridge
try {
  contextBridge.exposeInMainWorld('ghostbrain', api);
} catch (error) {
  console.error('[Preload] Failed to expose ghostbrain API:', error);
}
