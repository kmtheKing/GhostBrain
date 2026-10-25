import fs from 'fs';
import path from 'path';
import { Worker } from 'worker_threads';
import { fileURLToPath } from 'url';
import { getDatabasePath } from '../db/index.js';
import type { Database } from 'better-sqlite3-multiple-ciphers';
import type { SearchHit, SearchQueryPayload, ChatAskPayload, ChatCitation } from '@ghostbrain/shared-types';

export interface HardwareProfile {
  tier: 'GPU_HIGH' | 'CPU_LITE' | 'SEARCH_ONLY';
  totalMemGB: number;
  cpus: number;
  gpu: { hasGpu: boolean; backend: string; devices: string[] };
  modelConfig: { model: string | null; gpuLayers: string | number; ctxSize: number; topKChunks: number; threads: number; embedBatchSize: number; llmEnabled: boolean };
}

export class WorkerManager {
  private static instance: WorkerManager | null = null;
  private profile: HardwareProfile | null = null;
  private worker: Worker | null = null;
  private isWorkerReady = false;
  private reqIdCounter = 0;
  private pendingRequests = new Map<number, { resolve: (value: any) => void; reject: (error: Error) => void; onProgress?: (value: any) => void; timer: ReturnType<typeof setTimeout> }>();
  private streamCallbacks = new Map<string, { onToken: (token: { streamId: string; delta: string }) => void; onDone: (done: { streamId: string; citations: ChatCitation[]; latencyMs: number; tier?: string }) => void; onThought?: (step: string) => void; resolve: (value: any) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> }>();

  private constructor() {}
  public static getInstance(): WorkerManager { return WorkerManager.instance ||= new WorkerManager(); }

  private rejectPending(error: Error): void {
    for (const entry of this.pendingRequests.values()) { clearTimeout(entry.timer); entry.reject(error); }
    this.pendingRequests.clear();
    for (const entry of this.streamCallbacks.values()) { clearTimeout(entry.timer); entry.reject(error); }
    this.streamCallbacks.clear();
  }

  public async init(db: Database, options?: any): Promise<HardwareProfile> {
    if (this.isWorkerReady && this.profile) return this.profile;
    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    const workerFile = [path.join(currentDir, 'workers', 'rag-worker.js'), path.join(currentDir, 'rag-worker.js')].find(file => fs.existsSync(file));
    if (!workerFile) throw new Error(`Built RAG worker missing beside ${currentDir}`);
    const { app } = await import('electron');
    const dbPath = options?.dbPath || (db as any).name || getDatabasePath();
    const modelsDir = options?.modelsDir || process.env.GHOSTBRAIN_MODELS_DIR || path.join(app.getPath('userData'), 'models');
    const worker = new Worker(workerFile, { execArgv: [] });
    this.worker = worker;
    worker.on('message', message => this.handleWorkerMessage(message));
    worker.on('error', error => { this.isWorkerReady = false; this.rejectPending(error); console.error('[WorkerManager]', error); });
    worker.on('exit', code => {
      if (this.worker === worker) { this.worker = null; this.isWorkerReady = false; }
      this.rejectPending(new Error(`RAG worker exited with code ${code}`));
    });
    try {
      this.profile = await new Promise<HardwareProfile>((resolve, reject) => {
        const timeout = setTimeout(() => finish(new Error('RAG worker initialization timed out after 30s')), 30000);
        const finish = (error?: Error, profile?: HardwareProfile) => {
          clearTimeout(timeout); worker.off('message', ready); worker.off('error', fail); worker.off('exit', exited);
          if (error) reject(error); else resolve(profile!);
        };
        const fail = (error: Error) => finish(error);
        const exited = (code: number) => finish(new Error(`RAG worker exited during initialization: ${code}`));
        const ready = (msg: any) => {
          if (msg.type === 'READY') { this.isWorkerReady = true; console.log(`[WorkerManager] Worker Thread READY | DB: ${msg.payload.dbPath}`); finish(undefined, msg.payload.activeProfile); }
          else if (msg.type === 'ERROR') finish(new Error(msg.error));
        };
        worker.on('message', ready); worker.once('error', fail); worker.once('exit', exited);
        worker.postMessage({ type: 'INIT', payload: { options: { ...options, dbPath, modelsDir } } });
      });
      return this.profile;
    } catch (error) { await worker.terminate(); throw error; }
  }

  private request(type: string, payload: any, onProgress?: (progress: any) => void): Promise<any> {
    if (!this.worker || !this.isWorkerReady) return Promise.reject(new Error('RAG worker is unavailable. Restart GhostBrain.'));
    const id = ++this.reqIdCounter;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pendingRequests.delete(id); reject(new Error(`${type} timed out after 120s`)); }, 120000);
      this.pendingRequests.set(id, { resolve, reject, onProgress, timer });
      this.worker!.postMessage({ type, id, payload });
    });
  }

  private handleWorkerMessage(msg: any): void {
    const entry = this.pendingRequests.get(msg.id);
    if (entry) {
      if (msg.type === 'INDEX_PROGRESS') { entry.onProgress?.(msg.payload); entry.timer.refresh(); return; }
      if (msg.type === 'ERROR' || ['INDEX_DONE', 'SEARCH_RESULT', 'HOT_LOAD_DONE', 'READ_FILE_RESULT', 'WRITE_FILE_RESULT', 'RUNTIME_STATUS'].includes(msg.type)) {
        clearTimeout(entry.timer); this.pendingRequests.delete(msg.id);
        if (msg.type === 'ERROR') entry.reject(new Error(msg.error)); else entry.resolve(msg.payload);
        return;
      }
    }
    const stream = this.streamCallbacks.get(msg.streamId);
    if (!stream) return;
    if (msg.type === 'CHAT_TOKEN') { stream.timer.refresh(); stream.onToken(msg.payload); }
    else if (msg.type === 'THOUGHT_STEP') { stream.timer.refresh(); stream.onThought?.(msg.payload); }
    else if (msg.type === 'ERROR' || msg.type === 'CHAT_DONE') {
      clearTimeout(stream.timer); this.streamCallbacks.delete(msg.streamId);
      if (msg.type === 'ERROR') stream.reject(new Error(msg.error));
      else { stream.onDone(msg.payload); stream.resolve({ streamId: msg.streamId }); }
    }
  }

  public getProfile(): HardwareProfile | null { return this.profile; }
  public async getRuntimeStatus(): Promise<{ modelLoaded: boolean; modelPath: string | null; tier: string }> { return this.request('GET_RUNTIME_STATUS', {}); }
  public async search(payload: SearchQueryPayload): Promise<SearchHit[]> { return (await this.request('SEARCH', payload)).hits; }
  public async indexFolder(folderPath: string, onProgress?: (progress: any) => void): Promise<any> { return this.request('INDEX_FOLDER', { folderPath }, onProgress); }
  public async readFile(targetPath: string): Promise<any> { return this.request('READ_FILE', { targetPath }); }
  public async writeFile(targetPath: string, content: string): Promise<any> { return this.request('WRITE_FILE', { targetPath, content }); }
  public async hotLoadModel(modelPath: string): Promise<boolean> {
    const runtime = await this.getRuntimeStatus();
    if (runtime.modelLoaded && runtime.modelPath && path.resolve(runtime.modelPath) === path.resolve(modelPath)) return true;
    if (runtime.modelLoaded) throw new Error('A model is already loaded. Restart GhostBrain before switching weights.');
    const loaded = Boolean((await this.request('HOT_LOAD_MODEL', { modelPath })).success);
    if (loaded && this.profile) { this.profile.modelConfig.llmEnabled = true; this.profile.modelConfig.model = path.basename(modelPath); if (this.profile.tier === 'SEARCH_ONLY') this.profile.tier = 'CPU_LITE'; }
    return loaded;
  }
  public async streamChat(payload: ChatAskPayload, onToken: (token: { streamId: string; delta: string }) => void, onDone: (done: { streamId: string; citations: ChatCitation[]; latencyMs: number; tier?: string }) => void, onThought?: (step: string) => void): Promise<{ streamId: string }> {
    if (!this.worker || !this.isWorkerReady) throw new Error('RAG worker is unavailable. Restart GhostBrain.');
    const streamId = (payload as any).streamId || `stream_${Date.now()}_${++this.reqIdCounter}`;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.streamCallbacks.delete(streamId); reject(new Error('Chat worker timed out after 120s')); }, 120000);
      this.streamCallbacks.set(streamId, { onToken, onDone, onThought, resolve, reject, timer });
      this.worker!.postMessage({ type: 'CHAT_ASK', streamId, payload: { ...payload, streamId } });
    });
  }
  public async terminate(): Promise<void> {
    this.isWorkerReady = false; this.rejectPending(new Error('RAG worker shutting down'));
    const worker = this.worker; this.worker = null;
    if (worker) await worker.terminate();
  }
}
