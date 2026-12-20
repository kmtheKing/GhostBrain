import fs from 'fs';
import path from 'path';
import { fork, ChildProcess } from 'child_process';
import { fileURLToPath } from 'url';
import { getDatabasePath, getDatabase } from '../db/index.js';
import { evaluateSystemResources } from './resource-governor.js';
import type { Database } from 'better-sqlite3-multiple-ciphers';
import type { SearchHit, SearchQueryPayload, ChatAskPayload, ChatCitation } from '@ghostbrain/shared-types';

export interface HardwareProfile {
  tier: 'GPU_HIGH' | 'CPU_LITE' | 'SEARCH_ONLY';
  recommendedTier?: 'MID' | 'HIGH' | 'MAX';
  intelligenceTier?: 'MID' | 'HIGH' | 'MAX';
  totalMemGB: number;
  totalRamMB?: number;
  availableRamMB?: number;
  osHeadroomReserveMB?: number;
  usableRamAfterReserveMB?: number;
  cpuCores?: number;
  cpuModel?: string;
  cpus: number;
  dedicatedVramMB?: number;
  isCpuOnly?: boolean;
  forceCpuOnly?: boolean;
  isBelowMinimumRam?: boolean;
  gpu: { hasGpu: boolean; isCpuOnly?: boolean; backend: string; dedicatedVramMB?: number; devices: string[] };
  modelConfig: { model: string | null; gpuLayers: string | number; ctxSize: number; topKChunks: number; threads: number; embedBatchSize: number; llmEnabled: boolean };
}

export class WorkerManager {
  private static instance: WorkerManager | null = null;
  private static readonly MAX_RESTART_RETRIES = 5;
  private static readonly HEALTHY_UPTIME_RESET_MS = 10_000;
  private static readonly MAX_BACKOFF_MS = 16_000;
  private profile: HardwareProfile | null = null;
  private worker: ChildProcess | null = null;
  private isWorkerReady = false;
  private reqIdCounter = 0;
  private lastDb: Database | null = null;
  private lastInitOptions: any = null;
  private initPromise: Promise<HardwareProfile> | null = null;
  private watchdogTimer: ReturnType<typeof setInterval> | null = null;
  private restartTimer: ReturnType<typeof setTimeout> | null = null;
  private healthyUptimeTimer: ReturnType<typeof setTimeout> | null = null;
  private restartAttempts = 0;
  private isShuttingDown = false;
  private isAutoRestarting = false;
  private pendingRequests = new Map<number, { resolve: (value: any) => void; reject: (error: Error) => void; onProgress?: (value: any) => void; timer: ReturnType<typeof setTimeout> }>();
  private streamCallbacks = new Map<string, { onToken: (token: { streamId: string; delta: string }) => void; onDone: (done: { streamId: string; citations: ChatCitation[]; latencyMs: number; tier?: string; confidence?: string; intent?: string; ttftMs?: number | null; tokensPerSec?: number | null; rewrittenQuery?: string | null }) => void; onThought?: (step: string) => void; onProgress?: (progress: any) => void; resolve: (value: any) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> }>();

  private constructor() {}
  public static getInstance(): WorkerManager { return WorkerManager.instance ||= new WorkerManager(); }

  private clearSupervisionTimers(): void {
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.healthyUptimeTimer) {
      clearTimeout(this.healthyUptimeTimer);
      this.healthyUptimeTimer = null;
    }
  }

  private startHealthyUptimeTimer(worker: ChildProcess): void {
    if (this.healthyUptimeTimer) {
      clearTimeout(this.healthyUptimeTimer);
    }
    this.healthyUptimeTimer = setTimeout(() => {
      this.healthyUptimeTimer = null;
      if (this.worker === worker && this.isWorkerReady && !this.isShuttingDown) {
        if (this.restartAttempts > 0) {
          console.log('[WorkerManager] Worker reached healthy uptime threshold; resetting restart counter.');
        }
        this.restartAttempts = 0;
      }
    }, WorkerManager.HEALTHY_UPTIME_RESET_MS);
    if (typeof this.healthyUptimeTimer.unref === 'function') {
      this.healthyUptimeTimer.unref();
    }
  }

  private scheduleRestart(reason: string): void {
    if (this.isShuttingDown || this.restartTimer) return;
    if (this.healthyUptimeTimer) {
      clearTimeout(this.healthyUptimeTimer);
      this.healthyUptimeTimer = null;
    }
    if (this.restartAttempts >= WorkerManager.MAX_RESTART_RETRIES) {
      console.error(`[WorkerManager] RAG worker exceeded max auto-restart retries (${WorkerManager.MAX_RESTART_RETRIES}). Last reason: ${reason}`);
      return;
    }
    this.restartAttempts += 1;
    const delayMs = Math.min(1000 * (2 ** (this.restartAttempts - 1)), WorkerManager.MAX_BACKOFF_MS);
    console.warn(`[WorkerManager] Unexpected RAG worker exit (${reason}). Scheduling restart ${this.restartAttempts}/${WorkerManager.MAX_RESTART_RETRIES} in ${delayMs}ms...`);
    this.restartTimer = setTimeout(() => {
      this.restartTimer = null;
      void this.runAutoRestart();
    }, delayMs);
    if (typeof this.restartTimer.unref === 'function') {
      this.restartTimer.unref();
    }
  }

  private async runAutoRestart(): Promise<void> {
    if (this.isShuttingDown || this.isWorkerReady || this.initPromise) return;
    this.isAutoRestarting = true;
    try {
      const targetDb = this.lastDb ?? getDatabase();
      await this.init(targetDb, { ...(this.lastInitOptions || {}), forceRestart: true });
      console.log(`[WorkerManager] RAG worker recovered automatically (attempt ${this.restartAttempts}/${WorkerManager.MAX_RESTART_RETRIES}).`);
    } catch (err: any) {
      console.error(`[WorkerManager] Auto-restart attempt ${this.restartAttempts}/${WorkerManager.MAX_RESTART_RETRIES} failed:`, err?.message || err);
      if (!this.isShuttingDown) {
        this.scheduleRestart(err?.message || 'restart init failed');
      }
    } finally {
      this.isAutoRestarting = false;
    }
  }

  private rejectPending(error: Error): void {
    for (const entry of this.pendingRequests.values()) { clearTimeout(entry.timer); entry.reject(error); }
    this.pendingRequests.clear();
    for (const entry of this.streamCallbacks.values()) { clearTimeout(entry.timer); entry.reject(error); }
    this.streamCallbacks.clear();
  }

  private startResourceWatchdog(): void {
    if (this.watchdogTimer) clearInterval(this.watchdogTimer);
    this.watchdogTimer = setInterval(async () => {
      if (!this.worker || !this.isWorkerReady) return;
      try {
        const gov = evaluateSystemResources();
        if (gov.shouldEmergencyUnload && this.profile?.modelConfig?.llmEnabled) {
          console.warn(`[ResourceGovernor] Emergency RAM pressure (${gov.freeRamMB} MB free). Hot-unloading local model...`);
          await this.unloadModel(false);
        }
      } catch {}
    }, 8000);
    if (typeof this.watchdogTimer.unref === 'function') {
      this.watchdogTimer.unref();
    }
  }

  public async init(db: Database, options?: any): Promise<HardwareProfile> {
    if (this.isWorkerReady && this.profile && !options?.forceRestart) return this.profile;
    if (this.initPromise && !options?.forceRestart) return this.initPromise;
    this.lastDb = db;
    if (!this.isAutoRestarting) {
      this.isShuttingDown = false;
      this.restartAttempts = 0;
      this.clearSupervisionTimers();
    }
    const runInit = async (): Promise<HardwareProfile> => {
      if (this.healthyUptimeTimer) {
        clearTimeout(this.healthyUptimeTimer);
        this.healthyUptimeTimer = null;
      }
      if (this.worker && !this.worker.killed) {
        const previousWorker = this.worker;
        this.worker = null;
        this.isWorkerReady = false;
        try { previousWorker.kill(); } catch {}
      }
      const currentDir = path.dirname(fileURLToPath(import.meta.url));
      const workerFile = [
        path.resolve(currentDir, '../../out/main/workers/rag-worker.js'),
        path.resolve(process.cwd(), 'apps/desktop/out/main/workers/rag-worker.js'),
        path.join(currentDir, 'workers', 'rag-worker.js'),
        path.join(currentDir, 'rag-worker.js')
      ].find(file => fs.existsSync(file));
      if (!workerFile) throw new Error(`Built RAG worker missing beside ${currentDir}`);

      let dbPath = options?.dbPath || (db as any)?.name || getDatabasePath();
      let modelsDir = options?.modelsDir || process.env.GHOSTBRAIN_MODELS_DIR;
      if (!modelsDir) {
        try {
          const { app } = await import('electron');
          modelsDir = path.join(app.getPath('userData'), 'models');
        } catch {
          modelsDir = path.join(process.cwd(), 'models');
        }
      }
      this.lastInitOptions = { ...options, dbPath, modelsDir };

      const childEnv = {
        ...process.env,
        ...(options?.forceCpu ? { GHOSTBRAIN_FORCE_CPU: '1' } : { GHOSTBRAIN_FORCE_CPU: process.env.GHOSTBRAIN_FORCE_CPU || '0' })
      };

      const worker = fork(workerFile, [], {
        env: childEnv,
        stdio: ['ignore', 'pipe', 'pipe', 'ipc']
      });
      this.worker = worker;

      worker.stdout?.on('data', (d) => {
        const str = d.toString();
        if (!str.includes('devtools://')) process.stdout.write(`[RAG Worker] ${str}`);
      });
      worker.stderr?.on('data', (d) => {
        const str = d.toString();
        if (!str.includes('devtools://')) process.stderr.write(`[RAG Worker Err] ${str}`);
      });

      worker.on('message', message => this.handleWorkerMessage(message));
      worker.on('error', error => {
        if (this.worker === worker) {
          this.isWorkerReady = false;
          this.rejectPending(error);
        }
        console.error('[WorkerManager]', error);
      });
      worker.on('exit', (code, signal) => {
        const wasActiveWorker = this.worker === worker;
        const wasReady = this.isWorkerReady;
        if (wasActiveWorker) {
          this.worker = null;
          this.isWorkerReady = false;
          if (this.healthyUptimeTimer) {
            clearTimeout(this.healthyUptimeTimer);
            this.healthyUptimeTimer = null;
          }
          this.rejectPending(new Error(`RAG worker child process exited with code ${code}${signal ? ` (signal ${signal})` : ''}`));
          if (wasReady && !this.isShuttingDown && !this.initPromise) {
            this.scheduleRestart(`exit code=${code ?? 'null'} signal=${signal ?? 'none'}`);
          }
        }
      });

      try {
        this.profile = await new Promise<HardwareProfile>((resolve, reject) => {
          const timeout = setTimeout(() => finish(new Error('RAG worker initialization timed out after 30s')), 30000);
          const finish = (error?: Error, profile?: HardwareProfile) => {
            clearTimeout(timeout); worker.off('message', ready); worker.off('error', fail); worker.off('exit', exited);
            if (error) reject(error); else resolve(profile!);
          };
          const fail = (error: Error) => finish(error);
          const exited = (code: number | null) => finish(new Error(`RAG worker exited during initialization: ${code}`));
          const ready = (msg: any) => {
            if (msg.type === 'READY') {
              this.isWorkerReady = true;
              this.startHealthyUptimeTimer(worker);
              console.log(`[WorkerManager] Isolated Child Worker READY (PID: ${worker.pid}) | DB: ${msg.payload.dbPath}`);
              finish(undefined, msg.payload.activeProfile);
            }
            else if (msg.type === 'ERROR') finish(new Error(msg.error));
          };
          worker.on('message', ready); worker.once('error', fail); worker.once('exit', exited);
          worker.send({ type: 'INIT', payload: { options: { ...options, dbPath, modelsDir } } });
        });
        this.startResourceWatchdog();
        return this.profile;
      } catch (error) {
        if (this.worker === worker) {
          this.worker = null;
          this.isWorkerReady = false;
        }
        if (worker && !worker.killed) {
          try { worker.kill(); } catch {}
        }
        throw error;
      }
    };
    const promise = runInit().finally(() => {
      if (this.initPromise === promise) this.initPromise = null;
    });
    this.initPromise = promise;
    return promise;
  }

  private request(type: string, payload: any, onProgress?: (progress: any) => void): Promise<any> {
    if (!this.worker || !this.isWorkerReady) return Promise.reject(new Error('RAG worker is unavailable. Restart GhostBrain.'));
    const id = ++this.reqIdCounter;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pendingRequests.delete(id); reject(new Error(`${type} timed out after 120s`)); }, 120000);
      this.pendingRequests.set(id, { resolve, reject, onProgress, timer });
      this.worker!.send({ type, id, payload });
    });
  }

  private handleWorkerMessage(msg: any): void {
    const entry = this.pendingRequests.get(msg.id);
    if (entry) {
      if (msg.type === 'INDEX_PROGRESS') { entry.onProgress?.(msg.payload); entry.timer.refresh(); return; }
      if (msg.type === 'ERROR' || ['INDEX_DONE', 'SEARCH_RESULT', 'LIST_FILES_RESULT', 'HOT_LOAD_DONE', 'UNLOAD_MODEL_DONE', 'EXTRACT_MEMORIES_DONE', 'READ_FILE_RESULT', 'WRITE_FILE_RESULT', 'RUNTIME_STATUS'].includes(msg.type)) {
        clearTimeout(entry.timer); this.pendingRequests.delete(msg.id);
        if (msg.type === 'ERROR') entry.reject(new Error(msg.error)); else entry.resolve(msg.payload);
        return;
      }
    }
    const stream = this.streamCallbacks.get(msg.streamId);
    if (!stream) return;
    if (msg.type === 'CHAT_TOKEN') { stream.timer.refresh(); stream.onToken(msg.payload); }
    else if (msg.type === 'THOUGHT_STEP') { stream.timer.refresh(); stream.onThought?.(msg.payload); }
    else if (msg.type === 'RAG_PROGRESS') { stream.timer.refresh(); stream.onProgress?.(msg.payload); }
    else if (msg.type === 'ERROR' || msg.type === 'CHAT_DONE') {
      clearTimeout(stream.timer); this.streamCallbacks.delete(msg.streamId);
      if (msg.type === 'ERROR') stream.reject(new Error(msg.error));
      else { stream.onDone(msg.payload); stream.resolve({ streamId: msg.streamId }); }
    }
  }

  public getProfile(): HardwareProfile | null { return this.profile; }
  public async getRuntimeStatus(): Promise<{ modelLoaded: boolean; modelPath: string | null; tier: string; gpuName?: string | null; computeBackend?: string; hasOpenRouter?: boolean; governor?: any }> { return this.request('GET_RUNTIME_STATUS', {}); }
  public async extractMemories(messages: Array<{ role?: string; content: string }>, config?: { isAirGapped?: boolean }): Promise<any> { return this.request('EXTRACT_MEMORIES', { messages, config }); }
  public async search(payload: SearchQueryPayload): Promise<SearchHit[]> { return (await this.request('SEARCH', payload)).hits; }
  public async listFiles(): Promise<any[]> { return this.request('LIST_FILES', {}); }
  public async indexFolder(folderPath: string, onProgress?: (progress: any) => void): Promise<any> { return this.request('INDEX_FOLDER', { folderPath }, onProgress); }
  public async readFile(targetPath: string): Promise<any> { return this.request('READ_FILE', { targetPath }); }
  public async writeFile(targetPath: string, content: string): Promise<any> { return this.request('WRITE_FILE', { targetPath, content }); }

  public async unloadModel(recycleWorker = false): Promise<boolean> {
    let ok = false;
    try {
      const res = await this.request('UNLOAD_MODEL', {});
      ok = Boolean(res?.success);
    } catch (e) {
      console.warn('[WorkerManager] UNLOAD_MODEL notice:', e);
    }
    if (recycleWorker) {
      try {
        await this.terminate();
        await this.init(getDatabase(), { ...(this.lastInitOptions || {}), forceRestart: true });
        ok = true;
      } catch (e) {
        console.error('[WorkerManager] Worker recycle after unload failed:', e);
      }
    }
    if (this.profile) {
      this.profile.modelConfig.llmEnabled = false;
      this.profile.modelConfig.model = null;
      this.profile.tier = 'SEARCH_ONLY';
    }
    return ok;
  }

  public async hotLoadModel(modelPath: string): Promise<{ success: boolean; reason?: string }> {
    const runtime = await this.getRuntimeStatus().catch(() => ({ modelLoaded: false, modelPath: null }));
    if (runtime.modelLoaded && runtime.modelPath && path.resolve(runtime.modelPath) === path.resolve(modelPath)) return { success: true };
    if (runtime.modelLoaded) {
      await this.unloadModel(false);
    }

    try {
      const res = await this.request('HOT_LOAD_MODEL', { modelPath });
      const loaded = Boolean(res?.success);
      if (!loaded) {
        throw new Error(res?.reason || 'Model failed to allocate in GPU worker');
      }
      if (this.profile) {
        this.profile.modelConfig.llmEnabled = true;
        this.profile.modelConfig.model = path.basename(modelPath);
        if (this.profile.tier === 'SEARCH_ONLY') this.profile.tier = 'CPU_LITE';
      }
      return { success: true, reason: res?.reason };
    } catch (err: any) {
      console.warn(`[WorkerManager] HOT_LOAD_MODEL failed or child worker aborted: ${err?.message}. Initiating CPU fallback respawn...`);
      // Automatic CPU fallback respawn:
      try {
        await this.terminate();
        await this.init(getDatabase(), { ...(this.lastInitOptions || {}), forceRestart: true, forceCpu: true });
        console.log('[WorkerManager] Child worker respawned with GHOSTBRAIN_FORCE_CPU=1. Retrying HOT_LOAD_MODEL on CPU...');
        const retryRes = await this.request('HOT_LOAD_MODEL', { modelPath });
        const retryLoaded = Boolean(retryRes?.success);
        if (retryLoaded && this.profile) {
          this.profile.tier = 'CPU_LITE';
          this.profile.modelConfig.llmEnabled = true;
          this.profile.modelConfig.model = path.basename(modelPath);
          this.profile.modelConfig.gpuLayers = 0;
        }
        return { success: retryLoaded, reason: retryRes?.reason };
      } catch (retryErr: any) {
        console.error('[WorkerManager] Fallback CPU model load also failed:', retryErr);
        return { success: false, reason: retryErr?.message || 'Model failed to load on both GPU and CPU.' };
      }
    }
  }

  public async streamChat(
    payload: ChatAskPayload & { activeFilePath?: string | null; scope?: 'active_file' | 'all_folders' },
    onToken: (token: { streamId: string; delta: string }) => void,
    onDone: (done: { streamId: string; citations: ChatCitation[]; latencyMs: number; tier?: string; confidence?: string; intent?: string; ttftMs?: number | null; tokensPerSec?: number | null; rewrittenQuery?: string | null }) => void,
    onThought?: (step: string) => void,
    onProgress?: (progress: any) => void
  ): Promise<{ streamId: string }> {
    if (!this.worker || !this.isWorkerReady) throw new Error('RAG worker is unavailable. Restart GhostBrain.');
    const streamId = (payload as any).streamId || `stream_${Date.now()}_${++this.reqIdCounter}`;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.streamCallbacks.delete(streamId); reject(new Error('Chat worker timed out after 120s')); }, 120000);
      this.streamCallbacks.set(streamId, { onToken, onDone, onThought, onProgress, resolve, reject, timer });
      this.worker!.send({ type: 'CHAT_ASK', streamId, payload: { ...payload, streamId } });
    });
  }

  public async terminate(): Promise<void> {
    this.isShuttingDown = true;
    this.clearSupervisionTimers();
    if (this.watchdogTimer) {
      clearInterval(this.watchdogTimer);
      this.watchdogTimer = null;
    }
    this.isWorkerReady = false;
    this.rejectPending(new Error('RAG worker shutting down'));
    const worker = this.worker;
    this.worker = null;
    if (worker && !worker.killed) {
      try {
        worker.kill();
      } catch {}
    }
  }
}
