import chokidar, { type FSWatcher } from 'chokidar';
import type { Database } from 'better-sqlite3-multiple-ciphers';
import { relative } from 'path';
import { WorkerManager } from '../workers/worker-manager.js';
import { authorizeSourcePath } from './path-authorizer.js';

export interface WatcherEvent {
  type: 'add' | 'change' | 'unlink';
  folderId: number;
  relPath: string;
  result?: any;
}
export type WatcherEventCallback = (event: WatcherEvent) => void;

export class FolderWatcherManager {
  private watchers = new Map<number, FSWatcher>();
  private paths = new Map<number, string>();
  private pending = new Map<number, Promise<any>>();
  private rawSyncTimers = new Map<number, NodeJS.Timeout>();
  private onEventCallbacks: WatcherEventCallback[] = [];
  private isPaused = false;
  constructor(private db: Database) {}

  onEvent(callback: WatcherEventCallback): () => void {
    this.onEventCallbacks.push(callback);
    return () => { this.onEventCallbacks = this.onEventCallbacks.filter(cb => cb !== callback); };
  }
  private emitEvent(event: WatcherEvent): void {
    for (const cb of this.onEventCallbacks) {
      try { cb(event); } catch (error) { console.error('[Watcher] Event listener error:', error); }
    }
  }
  private synchronize(folderId: number, absPath: string, type: WatcherEvent['type'], filePath = absPath, onProgress?: (progress: any) => void): Promise<any> {
    const previous = this.pending.get(folderId) || Promise.resolve();
    const job = previous.catch(error => console.error('[Watcher] Previous scan failed:', error)).then(async () => {
      if (!this.paths.has(folderId)) return null;
      const result = await WorkerManager.getInstance().indexFolder(absPath, onProgress);
      this.emitEvent({ type, folderId, relPath: relative(absPath, filePath).replace(/\\/g, '/'), result });
      return result;
    });
    this.pending.set(folderId, job);
    void job.finally(() => { if (this.pending.get(folderId) === job) this.pending.delete(folderId); }).catch(error => console.error('[Watcher] Scan failed:', error));
    return job;
  }
  setPaused(paused: boolean): void {
    const resumed = this.isPaused && !paused;
    this.isPaused = paused;
    if (paused) {
      for (const timer of this.rawSyncTimers.values()) clearTimeout(timer);
      this.rawSyncTimers.clear();
    }
    if (resumed) for (const [id, folder] of this.paths) {
      void this.synchronize(id, folder, 'change').catch(error => console.error('[Watcher] Resume failed:', error));
    }
  }
  getPaused(): boolean { return this.isPaused; }

  async watchFolder(folderId: number, absPath: string, onProgress?: (progress: any) => void): Promise<any> {
    await this.unwatchFolder(folderId);
    this.paths.set(folderId, absPath);
    const watcher = chokidar.watch(absPath, {
      ignored: ['**/node_modules/**', '**/.git/**', '**/.DS_Store', '**/Thumbs.db', '**/.*'],
      persistent: true, ignoreInitial: true, followSymlinks: false,
      awaitWriteFinish: { stabilityThreshold: 500, pollInterval: 100 }
    });
    this.watchers.set(folderId, watcher);
    const changed = (type: WatcherEvent['type']) => (filePath: string) => {
      if (this.isPaused) return;
      if (type !== 'unlink' && filePath !== absPath) {
        const auth = authorizeSourcePath(filePath, absPath);
        if (!auth.authorized) {
          console.warn(`[Watcher] Ingestion rejected unauthorized path ${filePath}: ${auth.reason}`);
          return;
        }
      }
      void this.synchronize(folderId, absPath, type, filePath, onProgress).catch(error => console.error(`[Watcher] ${type} failed:`, error));
    };
    watcher.on('add', changed('add')).on('change', changed('change')).on('unlink', changed('unlink'));
    watcher.on('unlinkDir', changed('unlink'));
    // Chokidar may suppress add/unlink pairs during awaitWriteFinish. A rename
    // scan can still observe that short-lived file, so reconcile once the real
    // OS event burst settles even if no high-level unlink event is delivered.
    watcher.on('raw', () => {
      if (this.isPaused || !this.paths.has(folderId)) return;
      const previousTimer = this.rawSyncTimers.get(folderId);
      if (previousTimer) clearTimeout(previousTimer);
      const timer = setTimeout(() => {
        this.rawSyncTimers.delete(folderId);
        if (this.isPaused || !this.paths.has(folderId)) return;
        void this.synchronize(folderId, absPath, 'change', absPath, onProgress)
          .catch(error => console.error('[Watcher] Raw-event reconciliation failed:', error));
      }, 500);
      this.rawSyncTimers.set(folderId, timer);
    });
    await new Promise<void>((resolve, reject) => { watcher.once('ready', resolve); watcher.once('error', reject); });
    watcher.on('error', error => console.error('[Watcher] Filesystem error:', error));
    return this.synchronize(folderId, absPath, 'add', absPath, onProgress);
  }
  async unwatchFolder(folderId: number): Promise<void> {
    this.paths.delete(folderId);
    const timer = this.rawSyncTimers.get(folderId);
    if (timer) { clearTimeout(timer); this.rawSyncTimers.delete(folderId); }
    const watcher = this.watchers.get(folderId);
    if (watcher) { await watcher.close(); this.watchers.delete(folderId); }
    const pending = this.pending.get(folderId);
    if (pending) await pending.catch(error => console.error('[Watcher] Closing after failed scan:', error));
  }
  async startAll(): Promise<void> {
    const folders = this.db.prepare('SELECT id, abs_path FROM watched_folders WHERE is_enabled = 1').all() as { id: number; abs_path: string }[];
    for (const folder of folders) {
      try { await this.watchFolder(folder.id, folder.abs_path); }
      catch (error) { console.error(`[Watcher] Startup indexing failed for ${folder.abs_path}:`, error); }
    }
  }
  async stopAll(): Promise<void> {
    for (const id of [...this.watchers.keys()]) await this.unwatchFolder(id);
  }
}
