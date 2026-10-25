import fs from 'fs';
import path from 'path';
import { Worker } from 'worker_threads';
import { profileHardware } from './hardware-profiler.js';
import { executeSearch, processChatStream, indexFolder, setVectorStore, hotLoadModel, setModelsDirectory } from './rag-worker.js';
import { safeWriteFile, safeReadFile } from './safe-write.js';
import { VectorStore } from '../db/vector-store.js';
import { getDatabasePath } from '../db/index.js';
import type { Database } from 'better-sqlite3-multiple-ciphers';
import type { SearchHit, SearchQueryPayload, ChatAskPayload, ChatCitation } from '@ghostbrain/shared-types';

export interface HardwareProfile {
  tier: 'GPU_HIGH' | 'CPU_LITE' | 'SEARCH_ONLY';
  totalMemGB: number;
  cpus: number;
  gpu: {
    hasGpu: boolean;
    backend: string;
    devices: string[];
  };
  modelConfig: {
    model: string | null;
    gpuLayers: string | number;
    ctxSize: number;
    topKChunks: number;
    threads: number;
    embedBatchSize: number;
    llmEnabled: boolean;
  };
}

import { fileURLToPath } from 'url';

export class WorkerManager {
  private static instance: WorkerManager | null = null;
  private profile: HardwareProfile | null = null;
  private db: Database | null = null;
  private vectorStore: any = null;
  private worker: Worker | null = null;
  private isWorkerReady = false;
  private reqIdCounter = 0;

  private pendingRequests = new Map<
    number,
    {
      resolve: (val: any) => void;
      reject: (err: any) => void;
      onProgress?: (p: any) => void;
    }
  >();

  private streamCallbacks = new Map<
    string,
    {
      onToken: (token: { streamId: string; delta: string }) => void;
      onDone: (done: { streamId: string; citations: ChatCitation[]; latencyMs: number; tier?: string }) => void;
      onThought?: (step: string) => void;
      resolve: (val: any) => void;
      reject: (err: any) => void;
    }
  >();

  private constructor() {}

  public static getInstance(): WorkerManager {
    if (!WorkerManager.instance) {
      WorkerManager.instance = new WorkerManager();
    }
    return WorkerManager.instance;
  }

  private resolveWorkerPath(): string | null {
    let currentDir = '';
    try {
      currentDir = typeof __dirname !== 'undefined' ? __dirname : path.dirname(fileURLToPath(import.meta.url));
    } catch {
      currentDir = process.cwd();
    }

    const candidates = [
      path.join(currentDir, 'workers', 'rag-worker.js'),
      path.join(currentDir, 'rag-worker.js'),
      path.join(process.cwd(), 'out', 'main', 'workers', 'rag-worker.js'),
      path.join(process.cwd(), 'apps', 'desktop', 'out', 'main', 'workers', 'rag-worker.js'),
      path.join(process.cwd(), 'apps', 'desktop', 'src', 'main', 'workers', 'rag-worker.js')
    ];
    for (const c of candidates) {
      if (fs.existsSync(c)) {
        return c;
      }
    }
    return null;
  }

  public async init(db: Database, options?: any): Promise<HardwareProfile> {
    this.db = db;
    let dbPath = options?.dbPath;
    if (!dbPath) {
      try {
        dbPath = (db as any)?.name || getDatabasePath();
      } catch {
        dbPath = path.join(process.cwd(), 'brain.sqlite');
      }
    }

    let modelsDir = options?.modelsDir;
    if (!modelsDir) {
      try {
        const { app } = await import('electron');
        modelsDir = path.join(app.getPath('userData'), 'models');
      } catch {
        modelsDir = path.join(process.cwd(), 'models');
      }
    }

    try {
      this.vectorStore = new VectorStore(db);
      setVectorStore(this.vectorStore);
      setModelsDirectory(modelsDir);
    } catch (err) {
      console.warn('[WorkerManager] Failed to wrap db in VectorStore:', err);
    }

    // Attempt to spawn Worker Thread
    const workerFile = this.resolveWorkerPath();
    if (workerFile && !process.env.VITEST) {
      try {
        console.log(`[WorkerManager] Spawning worker thread from: ${workerFile}`);
        this.worker = new Worker(workerFile);

        this.worker.on('message', (msg: any) => {
          this.handleWorkerMessage(msg);
        });

        this.worker.on('error', (err) => {
          console.error('[WorkerManager] Worker thread error:', err);
        });

        this.worker.on('exit', (code) => {
          if (code !== 0) {
            console.warn(`[WorkerManager] Worker thread exited with code ${code}`);
          }
          this.isWorkerReady = false;
          this.worker = null;
        });

        const readyPromise = new Promise<HardwareProfile>((resolve, reject) => {
          const timeout = setTimeout(() => {
            console.warn('[WorkerManager] Worker init timeout; falling back to in-process execution.');
            this.fallbackInProcess(options).then(resolve).catch(reject);
          }, 6000);

          const initHandler = (msg: any) => {
            if (msg.type === 'READY') {
              clearTimeout(timeout);
              this.isWorkerReady = true;
              this.profile = msg.payload.activeProfile as HardwareProfile;
              console.log(
                `[WorkerManager] Worker Thread READY | Tier: ${this.profile.tier} | DB: ${msg.payload.dbPath}`
              );
              resolve(this.profile);
            }
          };

          this.worker?.once('message', initHandler);
          this.worker?.postMessage({
            type: 'INIT',
            payload: {
              options: {
                dbPath,
                modelsDir,
                ...options
              }
            }
          });
        });

        return await readyPromise;
      } catch (workerSpawnErr: any) {
        console.warn(`[WorkerManager] Worker thread spawn failed (${workerSpawnErr.message}), falling back in-process`);
      }
    }

    return await this.fallbackInProcess(options);
  }

  private async fallbackInProcess(options?: any): Promise<HardwareProfile> {
    this.profile = (await profileHardware(options)) as HardwareProfile;
    console.log(
      `[SilentHardwareSwitcher] Initialized in-process tier: ${this.profile.tier} | Host RAM: ${this.profile.totalMemGB} GB | Threads: ${this.profile.modelConfig.threads} | Model: ${this.profile.modelConfig.model || 'None (Fast Search Only)'}`
    );
    return this.profile;
  }

  private handleWorkerMessage(msg: any) {
    if (msg.id && this.pendingRequests.has(msg.id)) {
      const entry = this.pendingRequests.get(msg.id)!;
      if (msg.type === 'INDEX_PROGRESS') {
        entry.onProgress?.(msg.payload);
        return;
      }
      if (msg.type === 'INDEX_DONE' || msg.type === 'SEARCH_RESULT' || msg.type === 'HOT_LOAD_DONE' || msg.type === 'READ_FILE_RESULT' || msg.type === 'WRITE_FILE_RESULT') {
        this.pendingRequests.delete(msg.id);
        entry.resolve(msg.payload);
        return;
      }
      if (msg.type === 'ERROR') {
        this.pendingRequests.delete(msg.id);
        entry.reject(new Error(msg.error));
        return;
      }
    }

    if (msg.streamId && this.streamCallbacks.has(msg.streamId)) {
      const stream = this.streamCallbacks.get(msg.streamId)!;
      if (msg.type === 'CHAT_TOKEN') {
        stream.onToken(msg.payload);
        return;
      }
      if (msg.type === 'THOUGHT_STEP') {
        stream.onThought?.(msg.payload);
        return;
      }
      if (msg.type === 'CHAT_DONE') {
        stream.onDone(msg.payload);
        stream.resolve({ streamId: msg.streamId });
        this.streamCallbacks.delete(msg.streamId);
        return;
      }
    }
  }

  public getProfile(): HardwareProfile | null {
    return this.profile;
  }

  public async search(payload: SearchQueryPayload): Promise<SearchHit[]> {
    if (this.worker && this.isWorkerReady) {
      const id = ++this.reqIdCounter;
      const res = await new Promise<any>((resolve, reject) => {
        this.pendingRequests.set(id, { resolve, reject });
        this.worker!.postMessage({ type: 'SEARCH', id, payload });
      });
      return (res?.hits || []) as SearchHit[];
    }

    if (!this.db && !this.vectorStore) return [];
    const result = executeSearch(this.vectorStore || this.db, payload, this.profile);
    return (result.hits || []) as SearchHit[];
  }

  public async indexFolder(folderPath: string, onProgress?: (p: any) => void): Promise<any> {
    if (this.worker && this.isWorkerReady) {
      const id = ++this.reqIdCounter;
      return await new Promise<any>((resolve, reject) => {
        this.pendingRequests.set(id, { resolve, reject, onProgress });
        this.worker!.postMessage({ type: 'INDEX_FOLDER', id, payload: { folderPath } });
      });
    }

    return await indexFolder(folderPath, onProgress, this.vectorStore);
  }

  public async readFile(targetPath: string): Promise<any> {
    if (this.worker && this.isWorkerReady) {
      const id = ++this.reqIdCounter;
      return await new Promise<any>((resolve, reject) => {
        this.pendingRequests.set(id, { resolve, reject });
        this.worker!.postMessage({ type: 'READ_FILE', id, payload: { targetPath } });
      });
    }
    return await safeReadFile(targetPath);
  }

  public async writeFile(targetPath: string, content: string): Promise<any> {
    if (this.worker && this.isWorkerReady) {
      const id = ++this.reqIdCounter;
      return await new Promise<any>((resolve, reject) => {
        this.pendingRequests.set(id, { resolve, reject });
        this.worker!.postMessage({ type: 'WRITE_FILE', id, payload: { targetPath, content } });
      });
    }
    return await safeWriteFile(targetPath, content);
  }

  public async hotLoadModel(modelPath: string): Promise<boolean> {
    if (this.profile) {
      this.profile.modelConfig.llmEnabled = true;
      this.profile.modelConfig.model = path.basename(modelPath);
      if (this.profile.tier === 'SEARCH_ONLY') {
        this.profile.tier = 'CPU_LITE';
      }
    }

    if (this.worker && this.isWorkerReady) {
      const id = ++this.reqIdCounter;
      const res = await new Promise<any>((resolve, reject) => {
        this.pendingRequests.set(id, { resolve, reject });
        this.worker!.postMessage({ type: 'HOT_LOAD_MODEL', id, payload: { modelPath } });
      });
      return Boolean(res?.success);
    }

    return await hotLoadModel(modelPath);
  }

  public async streamChat(
    payload: ChatAskPayload,
    onToken: (token: { streamId: string; delta: string }) => void,
    onDone: (done: { streamId: string; citations: ChatCitation[]; latencyMs: number; tier?: string }) => void,
    onThought?: (step: string) => void
  ): Promise<{ streamId: string }> {
    const streamId = (payload as any).streamId || ('stream_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7));

    if (this.worker && this.isWorkerReady) {
      return await new Promise<{ streamId: string }>((resolve, reject) => {
        this.streamCallbacks.set(streamId, { onToken, onDone, onThought, resolve, reject });
        this.worker!.postMessage({
          type: 'CHAT_ASK',
          streamId,
          payload: { ...payload, streamId }
        });
      });
    }

    if (!this.db && !this.vectorStore) throw new Error('Database not initialized');
    const result = await processChatStream(this.vectorStore || this.db, payload, onToken, onDone, this.profile, onThought);
    return { streamId: result.streamId };
  }

  public async terminate(): Promise<void> {
    if (this.worker) {
      await this.worker.terminate();
      this.worker = null;
      this.isWorkerReady = false;
    }
  }
}
