import os from 'os';
import fs from 'fs';
import path from 'path';
import { ipcMain, dialog, BrowserWindow, app, clipboard } from 'electron';
import { getDatabase } from './db/index.js';
import { getPowerMode, setPowerMode, isIndexingCurrentlyPaused } from './tray.js';
import { buildRagPrompt, parseCitations, generatePairingCode, generateDeviceIdentity, computeDeviceFingerprint, type ChatMessage } from '@ghostbrain/core';
import type {
  WatchedFolder,
  IndexStatus,
  PowerMode,
  LicenseStatus,
  SearchQueryPayload,
  SearchHit,
  ChatAskPayload,
  ChatAskResponse,
  SystemTelemetry,
  PairedDeviceRecord,
  PairingSessionInfo,
  RelayStatus
} from '@ghostbrain/shared-types';

import { FolderWatcherManager } from './indexer/watcher.js';
import { getActiveLicenseStatus, saveLicenseToken, assertCanAddWatchedFolder } from './licensing.js';
import { WorkerManager } from './workers/worker-manager.js';
import { RelayClient } from './relay-client.js';
import {
  MODEL_CATALOG,
  getDefaultModelsDir,
  getModelCatalog,
  getRecommendedModelForTier,
  downloadModel,
  cancelDownload,
  deleteModel
} from './workers/model-installer.js';
import { logger } from './logger.js';
import { AppOperationalError, isIpcResult, toUserSafeError, type IpcResult } from './errors.js';
import { profileHardware, type IntelligenceTier } from './workers/hardware-profiler.js';
import { recordActivity, listActivity, clearActivity, type ActivityInput } from './activity-log.js';

export function wrapSafeIpcHandler<TArgs extends unknown[], TResult>(
  channel: string,
  contextHint: string,
  fn: (event: Electron.IpcMainInvokeEvent, ...args: TArgs) => Promise<TResult> | TResult
): (event: Electron.IpcMainInvokeEvent, ...args: TArgs) => Promise<IpcResult<TResult>> {
  return async (event: Electron.IpcMainInvokeEvent, ...args: TArgs): Promise<IpcResult<TResult>> => {
    try {
      const result = await fn(event, ...args);
      if (isIpcResult<TResult>(result)) {
        if (!result.ok) {
          logger.warn(`ipc:${channel}`, result.error.code);
        }
        return result;
      }
      if (
        result &&
        typeof result === 'object' &&
        (result as Record<string, unknown>).success === false &&
        !(result as Record<string, unknown>).canceled
      ) {
        const rawErr = (result as Record<string, unknown>).error ?? (result as Record<string, unknown>).reason ?? `${channel} failed`;
        logger.error(`ipc:${channel}`, rawErr);
        return { ok: false, error: toUserSafeError(rawErr, contextHint) };
      }
      return { ok: true, data: result };
    } catch (err) {
      logger.error(`ipc:${channel}`, err);
      return { ok: false, error: toUserSafeError(err, contextHint) };
    }
  };
}

export function registerIpcHandlers(mainWindow: BrowserWindow, watcherManager: FolderWatcherManager): void {
  const db = getDatabase();
  const handleSafeIpc = <TArgs extends unknown[], TResult>(
    channel: string,
    contextHint: string,
    fn: (event: Electron.IpcMainInvokeEvent, ...args: TArgs) => Promise<TResult> | TResult
  ): void => {
    ipcMain.removeHandler(channel);
    ipcMain.handle(channel, wrapSafeIpcHandler(channel, contextHint, fn));
  };

  const relay = RelayClient.getInstance();
  relay.setDatabase(db);

  function logAndEmitActivity(input: ActivityInput): void {
    try {
      const entry = recordActivity(input);
      if (!mainWindow.isDestroyed()) {
        mainWindow.webContents.send('activity:recorded', entry);
      }
    } catch {
      // Never interrupt primary IPC flows
    }
  }

  handleSafeIpc('activity:list', 'system', (_event, options?: { category?: any; limit?: number }) => {
    return listActivity(options);
  });

  handleSafeIpc('activity:record', 'system', (_event, input: unknown) => {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new Error('Activity payload must be a plain object.');
    }
    const raw = input as Record<string, unknown>;
    const allowedCategories = new Set(['indexed', 'modified', 'search', 'model', 'system']);
    const allowedStatuses = new Set(['ok', 'info', 'warning']);
    const entry = recordActivity({
      category: typeof raw.category === 'string' && allowedCategories.has(raw.category) ? (raw.category as any) : 'system',
      title: typeof raw.title === 'string' ? raw.title : 'Workspace updated',
      detail: typeof raw.detail === 'string' ? raw.detail : undefined,
      targetPath: typeof raw.targetPath === 'string' ? raw.targetPath : undefined,
      messageId: typeof raw.messageId === 'string' ? raw.messageId : undefined,
      status: typeof raw.status === 'string' && allowedStatuses.has(raw.status) ? (raw.status as any) : 'ok'
    });
    if (!mainWindow.isDestroyed()) {
      mainWindow.webContents.send('activity:recorded', entry);
    }
    return entry;
  });

  handleSafeIpc('activity:clear', 'system', () => {
    return clearActivity();
  });

  function broadcastDevices(): void {
    try {
      if (mainWindow.isDestroyed()) return;
      const rows = db.prepare(`
        SELECT id, name, kind, fingerprint, connection as connectionType, ip, permissions, status, last_ping_at as lastPingAt, created_at as createdAt
        FROM paired_devices
        WHERE status != 'revoked'
        ORDER BY created_at DESC
      `).all() as any[];

      const devices = rows.map((r) => ({
        id: r.id,
        name: r.name,
        kind: r.kind || 'mobile',
        fingerprint: r.fingerprint,
        connectionType: relay.isPeerOnline(r.fingerprint) ? 'Encrypted Relay (Connected)' : (r.connectionType || 'Encrypted Relay'),
        ip: r.ip || '-',
        permissions: r.permissions || 'Full Query + Clip',
        status: r.status || 'active',
        lastPingAt: r.lastPingAt,
        createdAt: r.createdAt
      }));

      mainWindow.webContents.send('devices:updated', devices);
    } catch {
      // Ignore during teardown
    }
  }

  relay.on('devices_updated', () => {
    broadcastDevices();
  });

  relay.on('device_paired', (device: any) => {
    broadcastDevices();
    logAndEmitActivity({
      category: 'system',
      title: 'Device paired & approved',
      detail: device?.name ? `${device.name} connected via encrypted remote link` : 'A paired device joined your workspace'
    });
  });

  relay.on('session_established', () => {
    broadcastDevices();
  });

  relay.on('message_received', (msg: any) => {
    try {
      if (!mainWindow.isDestroyed()) {
        mainWindow.webContents.send('chat:remote-message', msg);
      }
      if (msg?.role === 'user' && typeof msg?.content === 'string' && msg.content.trim()) {
        logAndEmitActivity({
          category: 'search',
          title: 'Remote phone query received',
          detail: 'Processed via encrypted Remote Connectivity Service',
          messageId: typeof msg.id === 'string' ? msg.id : undefined
        });
      }
    } catch {}
  });

  function broadcastIndexStatus(): void {
    try {
      if (mainWindow.isDestroyed()) return;
      const totalIndexed = db.prepare('SELECT COUNT(1) as count FROM documents WHERE status = \'indexed\'').get() as any;
      const totalPending = db.prepare('SELECT COUNT(1) as count FROM documents WHERE status IN (\'pending\', \'parsing\', \'embedding\')').get() as any;
      const totalErrors = db.prepare('SELECT COUNT(1) as count FROM documents WHERE status = \'error\'').get() as any;

      mainWindow.webContents.send('index:status', {
        indexed: totalIndexed?.count || 0,
        pending: totalPending?.count || 0,
        errors: totalErrors?.count || 0,
        etaSec: 0,
        isPaused: watcherManager.getPaused()
      });
    } catch {
      // Ignore during teardown
    }
  }

  watcherManager.onEvent((evt: any) => {
    broadcastIndexStatus();
    if (!mainWindow.isDestroyed()) {
      mainWindow.webContents.send('folders:updated');
    }
    if (evt && typeof evt === 'object' && evt.path && (evt.type === 'indexed' || evt.type === 'add' || evt.type === 'change')) {
      const base = path.basename(String(evt.path));
      const isQuickNote = /^Quick-Note-/i.test(base);
      logAndEmitActivity({
        category: isQuickNote ? 'modified' : 'indexed',
        title: isQuickNote ? 'Remote phone note saved' : `Indexed ${base}`,
        detail: isQuickNote ? base : 'Updated local search index',
        targetPath: String(evt.path)
      });
    }
  });

  // Continuous Chat Timeline Persistence Handlers
  handleSafeIpc('chat:get-history', 'chat', (_event, conversationId?: string) => {
    const convId = conversationId || 'default';
    const rows = db.prepare(`
      SELECT id, conversation_id, role, content, thoughts, tool_calls, citations, created_at as timestamp
      FROM chat_messages
      WHERE conversation_id = ? AND is_archived = 0
      ORDER BY created_at ASC
    `).all(convId) as any[];

    return rows.map((r) => ({
      id: r.id,
      conversationId: r.conversation_id,
      role: r.role,
      content: r.content,
      thoughts: r.thoughts ? JSON.parse(r.thoughts) : undefined,
      toolCalls: r.tool_calls ? JSON.parse(r.tool_calls) : undefined,
      citations: r.citations ? JSON.parse(r.citations) : undefined,
      timestamp: r.timestamp,
      createdAt: r.timestamp
    }));
  });

  handleSafeIpc('chat:save-message', 'chat', (_event, msg: any) => {
    const convId = msg.conversationId || 'default';
    const now = msg.timestamp || msg.createdAt || Date.now();
    const stmt = db.prepare(`
      INSERT INTO chat_messages (id, conversation_id, role, content, thoughts, tool_calls, citations, is_archived, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
      ON CONFLICT(id) DO UPDATE SET
        content = excluded.content,
        thoughts = excluded.thoughts,
        tool_calls = excluded.tool_calls,
        citations = excluded.citations
    `);
    stmt.run(
      msg.id,
      convId,
      msg.role,
      msg.content,
      msg.thoughts ? JSON.stringify(msg.thoughts) : null,
      msg.toolCalls ? JSON.stringify(msg.toolCalls) : null,
      msg.citations ? JSON.stringify(msg.citations) : null,
      now
    );
    relay.broadcastMessageToPeers(msg);
    return true;
  });

  handleSafeIpc('chat:clear-history', 'chat', (_event, conversationId?: string) => {
    const convId = conversationId || 'default';
    db.prepare('UPDATE chat_messages SET is_archived = 1 WHERE conversation_id = ? AND is_archived = 0').run(convId);
    relay.broadcastClearToPeers();
    return true;
  });

  // Renderer Silent Error Reporting
  handleSafeIpc('logger:renderer-error', 'renderer', (_event, payload: { scope?: string; message?: string; stack?: string; componentStack?: string }) => {
    logger.error(
      `renderer:${payload?.scope || 'ui'}`,
      { message: payload?.message || 'Renderer error', stack: payload?.stack },
      payload?.componentStack ? { componentStack: payload.componentStack } : undefined
    );
    return true;
  });

  // Folders
  handleSafeIpc('folders:list', 'files', (): WatchedFolder[] => {
    try {
      const rows = db.prepare(`
        SELECT
          w.id,
          w.abs_path,
          w.label,
          w.is_enabled,
          w.created_at,
          COALESCE(
            NULLIF((
              SELECT COUNT(1) FROM vector_embeddings ve
              WHERE LOWER(replace(ve.doc_path, CHAR(92), '/')) LIKE LOWER(replace(w.abs_path, CHAR(92), '/')) || '/%'
                 OR LOWER(replace(ve.doc_path, CHAR(92), '/')) = LOWER(replace(w.abs_path, CHAR(92), '/'))
            ), 0),
            (SELECT COUNT(1) FROM chunks c WHERE c.folder_id = w.id),
            (SELECT COUNT(1) FROM documents d WHERE d.folder_id = w.id),
            0
          ) as chunk_count
        FROM watched_folders w
        ORDER BY w.id ASC
      `).all();
      return rows.map((r: any) => ({
        id: r.id,
        absPath: r.abs_path,
        label: r.label || path.basename(r.abs_path),
        isEnabled: r.is_enabled === 1,
        createdAt: r.created_at,
        chunkCount: Number(r.chunk_count || 0)
      }));
    } catch (err) {
      console.error('[IPC] Failed to list folders:', err);
      throw err;
    }
  });

  handleSafeIpc('folders:add', 'files', async (_event, customPath?: string): Promise<WatchedFolder | null> => {
    let rawPath = customPath;
    if (!rawPath) {
      const res = await dialog.showOpenDialog({
        properties: ['openDirectory', 'createDirectory'],
        title: 'Select Folder for GhostBrain to Index'
      });
      if (res.canceled || res.filePaths.length === 0) {
        return null;
      }
      rawPath = res.filePaths[0];
    }

    try {
      const targetPath = fs.realpathSync.native(rawPath);
      if (!fs.statSync(targetPath).isDirectory()) throw new Error(`Not a directory: ${targetPath}`);
      assertCanAddWatchedFolder(db, targetPath);
      const folderLabel = path.basename(targetPath) || targetPath;
      const now = Date.now();

      const existing = db.prepare("SELECT id, abs_path FROM watched_folders WHERE LOWER(replace(abs_path, '\\', '/')) = LOWER(?)").get(targetPath.replace(/\\/g, '/')) as any;
      let rowId: number;

      if (existing) {
        rowId = existing.id;
        db.prepare('UPDATE watched_folders SET is_enabled = 1, label = ? WHERE id = ?').run(folderLabel, rowId);
      } else {
        const insert = db.prepare(
          'INSERT INTO watched_folders (abs_path, label, is_enabled, created_at) VALUES (?, ?, 1, ?)'
        );
        const info = insert.run(targetPath, folderLabel, now);
        rowId = Number(info.lastInsertRowid);
      }

      const result = await watcherManager.watchFolder(rowId, targetPath, (prog) => {
        if (!mainWindow.isDestroyed()) mainWindow.webContents.send('rag:index-progress', { ...prog, folderPath: targetPath });
      });

      if (!mainWindow.isDestroyed()) {
        mainWindow.webContents.send('rag:index-progress', {
          current: targetPath,
          total: result.totalFiles,
          indexed: result.filesIndexed,
          skipped: result.filesSkipped,
          folderPath: targetPath,
          done: true
        });
        mainWindow.webContents.send('folders:updated');
      }

      broadcastIndexStatus();

      logAndEmitActivity({
        category: 'indexed',
        title: `Added folder: ${folderLabel}`,
        detail: `Indexed ${result.filesIndexed} file${result.filesIndexed === 1 ? '' : 's'} (${result.filesSkipped} unchanged)`,
        targetPath: targetPath
      });

      const chunkRow = db.prepare(`
        SELECT COALESCE(
          NULLIF((
            SELECT COUNT(1) FROM vector_embeddings ve
            WHERE LOWER(replace(ve.doc_path, CHAR(92), '/')) LIKE LOWER(replace(?, CHAR(92), '/')) || '/%'
               OR LOWER(replace(ve.doc_path, CHAR(92), '/')) = LOWER(replace(?, CHAR(92), '/'))
          ), 0),
          (SELECT COUNT(1) FROM chunks c WHERE c.folder_id = ?),
          (SELECT COUNT(1) FROM documents d WHERE d.folder_id = ?),
          0
        ) as chunk_count
      `).get(targetPath, targetPath, rowId, rowId) as any;

      return {
        id: rowId,
        absPath: targetPath,
        label: folderLabel,
        isEnabled: true,
        createdAt: now,
        chunkCount: Number(chunkRow?.chunk_count || 0)
      };
    } catch (err) {
      console.error('[IPC] Failed to add folder:', err);
      throw err;
    }
  });

  handleSafeIpc('folders:remove', 'files', async (_event, folderId: number): Promise<boolean> => {
    const folder = db.prepare('SELECT id, abs_path FROM watched_folders WHERE id = ?').get(folderId) as { id: number; abs_path: string } | undefined;
    if (!folder) return false;
    await watcherManager.unwatchFolder(folderId);
    db.transaction(() => {
      // Capture all paths before the watched-folder foreign-key cascade removes documents.
      const rows = db.prepare('SELECT path AS doc_path FROM documents WHERE path IS NOT NULL UNION SELECT doc_path FROM vector_embeddings UNION SELECT doc_path FROM fts_chunks').all() as { doc_path: string }[];
      for (const row of rows) {
        const rel = path.relative(path.resolve(folder.abs_path), path.resolve(row.doc_path));
        if (rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel)) continue;
        db.prepare('DELETE FROM vector_embeddings WHERE doc_path = ?').run(row.doc_path);
        db.prepare('DELETE FROM fts_chunks WHERE doc_path = ?').run(row.doc_path);
        db.prepare('DELETE FROM chunks WHERE document_id IN (SELECT id FROM documents WHERE path = ?)').run(row.doc_path);
        db.prepare('DELETE FROM documents WHERE path = ?').run(row.doc_path);
      }
      db.prepare('DELETE FROM chunks WHERE folder_id = ?').run(folderId);
      db.prepare('DELETE FROM watched_folders WHERE id = ?').run(folderId);
    })();
    broadcastIndexStatus();
    logAndEmitActivity({
      category: 'system',
      title: `Removed folder: ${path.basename(folder.abs_path) || folder.abs_path}`,
      detail: 'Stopped watching folder (original files were preserved)'
    });
    if (!mainWindow.isDestroyed()) mainWindow.webContents.send('folders:updated');
    return true;
  });

  handleSafeIpc('rag:reindex-folder', 'files', async (_event, folderPath: string) => {
    try {
      const normPath = fs.realpathSync.native(folderPath);
      const watched = db.prepare('SELECT id FROM watched_folders WHERE abs_path = ? AND is_enabled = 1').get(normPath);
      if (!watched) throw new Error('Access denied: directory is not currently watched.');
      const result = await WorkerManager.getInstance().indexFolder(normPath, (prog) => {
        if (!mainWindow.isDestroyed()) {
          mainWindow.webContents.send('rag:index-progress', { ...prog, folderPath: normPath });
        }
      });
      if (!mainWindow.isDestroyed()) {
        mainWindow.webContents.send('folders:updated');
      }
      broadcastIndexStatus();
      logAndEmitActivity({
        category: 'indexed',
        title: `Re-indexed ${path.basename(normPath) || normPath}`,
        detail: `Scanned folder and refreshed local search index`,
        targetPath: normPath
      });
      return { success: true, ...result };
    } catch (err: any) {
      console.error('[IPC] Failed to reindex folder:', err);
      return { success: false, error: err.message };
    }
  });

  // Indexing
  handleSafeIpc('index:status', 'files', (): IndexStatus => {
    try {
      const totalIndexed = db.prepare('SELECT COUNT(1) as count FROM documents WHERE status = \'indexed\'').get() as any;
      const totalPending = db.prepare('SELECT COUNT(1) as count FROM documents WHERE status IN (\'pending\', \'parsing\', \'embedding\')').get() as any;
      const totalErrors = db.prepare('SELECT COUNT(1) as count FROM documents WHERE status = \'error\'').get() as any;

      return {
        indexed: totalIndexed?.count || 0,
        pending: totalPending?.count || 0,
        errors: totalErrors?.count || 0,
        etaSec: 0,
        isPaused: watcherManager.getPaused()
      };
    } catch {
      return { indexed: 0, pending: 0, errors: 0, etaSec: 0, isPaused: false };
    }
  });

  handleSafeIpc('index:pause', 'files', (_event, pause: boolean): boolean => {
    watcherManager.setPaused(pause);
    broadcastIndexStatus();
    logAndEmitActivity({
      category: 'system',
      title: pause ? 'Paused folder monitoring' : 'Resumed folder monitoring',
      detail: pause ? 'Automatic indexing paused until resumed' : 'Watching folders for new and updated documents'
    });
    return true;
  });



  // Search and Chat (Delegated to Off-Main-Thread Worker)
  handleSafeIpc('search:query', 'search', async (_event, payload: SearchQueryPayload): Promise<SearchHit[]> => {
    try {
      const hits = await WorkerManager.getInstance().search(payload);
      if (payload?.query?.trim()) {
        logAndEmitActivity({
          category: 'search',
          title: 'Local search completed',
          detail: `${hits.length} match${hits.length === 1 ? '' : 'es'} found`
        });
      }
      return hits;
    } catch (err) {
      console.error('[IPC] Search query failed:', err);
      throw err;
    }
  });

  handleSafeIpc('rag:search', 'search', async (_event, payload: { query: string; limit?: number; activeFilePath?: string | null; scope?: 'active_file' | 'all_folders' }): Promise<SearchHit[]> => {
    try {
      const hits = await WorkerManager.getInstance().search({
        query: payload.query,
        limit: payload.limit || 4,
        ...(payload.activeFilePath ? { activeFilePath: payload.activeFilePath } : {}),
        ...(payload.scope ? { scope: payload.scope } : {})
      } as any);
      if (payload?.query?.trim()) {
        logAndEmitActivity({
          category: 'search',
          title: payload.scope === 'active_file' && payload.activeFilePath
            ? 'Document search completed'
            : 'Knowledge search completed',
          detail: `${payload.scope === 'active_file' && payload.activeFilePath ? `${path.basename(payload.activeFilePath)} · ` : ''}${hits.length} match${hits.length === 1 ? '' : 'es'}`,
          targetPath: payload.activeFilePath || undefined
        });
      }
      return hits;
    } catch (err) {
      console.error('[IPC] rag:search failed:', err);
      throw err;
    }
  });

  handleSafeIpc('chat:ask', 'chat', async (_event, payload: ChatAskPayload & { activeFilePath?: string | null; scope?: 'active_file' | 'all_folders' }): Promise<ChatAskResponse> => {
    try {
      const queryText = String(payload?.query || '').trim();
      const scopeNote = payload?.scope === 'active_file' && payload?.activeFilePath
        ? `Scoped to ${path.basename(payload.activeFilePath)}`
        : 'All watched folders';
      return await WorkerManager.getInstance().streamChat(
        payload,
        (tokenPayload) => {
          if (!mainWindow.isDestroyed()) {
            mainWindow.webContents.send('chat:token', tokenPayload);
          }
        },
        (donePayload) => {
          if (!mainWindow.isDestroyed()) {
            mainWindow.webContents.send('chat:done', donePayload);
          }
          if (queryText) {
            const count = Array.isArray((donePayload as any)?.citations) ? (donePayload as any).citations.length : 0;
            logAndEmitActivity({
              category: 'search',
              title: 'Assistant search completed',
              detail: `${scopeNote} · ${count} cited source${count === 1 ? '' : 's'}`,
              targetPath: payload?.activeFilePath || undefined
            });
          }
        },
        (thoughtStep) => {
          if (!mainWindow.isDestroyed()) {
            mainWindow.webContents.send('rag:thought-step', thoughtStep);
          }
        },
        (progress) => {
          if (!mainWindow.isDestroyed()) {
            mainWindow.webContents.send('rag:progress', progress);
          }
        }
      );
    } catch (err: any) {
      console.error('[IPC] chat:ask error:', err);
      throw err;
    }
  });

  // Master RAG Operations (Background Worker Delegated)
  handleSafeIpc('rag:select-folder', 'files', async (): Promise<string | null> => {
    try {
      const res = await dialog.showOpenDialog({
        title: 'Select Folder for GhostBrain RAG Indexing',
        properties: ['openDirectory', 'createDirectory']
      });
      if (res.canceled || res.filePaths.length === 0) return null;
      return res.filePaths[0];
    } catch (err) {
      console.error('[IPC] rag:select-folder failed:', err);
      return null;
    }
  });

  handleSafeIpc('rag:index-folder', 'files', async (_event, folderPath: string): Promise<any> => {
    try {
      const targetPath = path.resolve(folderPath).replace(/[\/\\]+$/, '');
      assertCanAddWatchedFolder(db, targetPath);
      const folderLabel = path.basename(targetPath) || targetPath;
      const now = Date.now();
      const insert = db.prepare(
        'INSERT INTO watched_folders (abs_path, label, is_enabled, created_at) VALUES (?, ?, 1, ?) ON CONFLICT(abs_path) DO UPDATE SET is_enabled = 1'
      );
      insert.run(targetPath, folderLabel, now);

      const row = db.prepare('SELECT id FROM watched_folders WHERE abs_path = ?').get(targetPath) as { id: number };
      const result = await watcherManager.watchFolder(row.id, targetPath, (prog) => {
        if (!mainWindow.isDestroyed()) mainWindow.webContents.send('rag:index-progress', { ...prog, folderPath: targetPath });
      });

      if (!mainWindow.isDestroyed()) {
        mainWindow.webContents.send('rag:index-progress', {
          current: targetPath,
          total: result.totalFiles,
          indexed: result.filesIndexed,
          skipped: result.filesSkipped,
          folderPath: targetPath,
          done: true
        });
        mainWindow.webContents.send('folders:updated');
      }
      broadcastIndexStatus();
      logAndEmitActivity({
        category: 'indexed',
        title: `Indexed folder: ${folderLabel}`,
        detail: `${result.filesIndexed} file${result.filesIndexed === 1 ? '' : 's'} indexed (${result.filesSkipped} unchanged)`,
        targetPath: targetPath
      });
      return result;
    } catch (err: any) {
      console.error('[IPC] rag:index-folder failed:', err);
      throw err;
    }
  });

  handleSafeIpc('rag:list-files', 'files', async (): Promise<any[]> => {
    return await WorkerManager.getInstance().listFiles();
  });

  handleSafeIpc('rag:read-file', 'files', async (_event, targetPath: string): Promise<any> => {
    try {
      return await WorkerManager.getInstance().readFile(targetPath);
    } catch (err: any) {
      console.error('[IPC] rag:read-file error:', err);
      throw err;
    }
  });

  handleSafeIpc('rag:write-file', 'files', async (_event, targetPath: string, content: string): Promise<any> => {
    try {
      const writeRes = await WorkerManager.getInstance().writeFile(targetPath, content);
      const base = path.basename(targetPath);
      const backupName = writeRes?.backupPath ? path.basename(String(writeRes.backupPath)) : '.bak';
      logAndEmitActivity({
        category: 'modified',
        title: `Saved edits to ${base}`,
        detail: writeRes?.isCompanion
          ? 'Saved companion summary beside original file'
          : `Updated file with automatic backup (${backupName})`,
        targetPath: writeRes?.path || targetPath
      });
      return writeRes;
    } catch (err: any) {
      console.error('[IPC] rag:write-file error:', err);
      throw err;
    }
  });

  // Power Mode
  handleSafeIpc('power:get', 'system', (): PowerMode => {
    return getPowerMode();
  });

  handleSafeIpc('power:set', 'system', (_event, mode: PowerMode): boolean => {
    setPowerMode(mode);
    logAndEmitActivity({
      category: 'system',
      title: `Power mode set to ${mode}`,
      detail: 'Adjusted background indexing and AI resource preference'
    });
    return true;
  });

  // Licensing
  handleSafeIpc('license:status', 'license', (): LicenseStatus => {
    return getActiveLicenseStatus(db) as LicenseStatus;
  });

  handleSafeIpc('license:activate', 'license', (_event, key: string): boolean => {
    const res = saveLicenseToken(key, db);
    if (!res.success) {
      throw new Error(res.error || 'Invalid or expired license key.');
    }
    if (!mainWindow.isDestroyed()) {
      mainWindow.webContents.send('license:updated', res.status);
    }
    logAndEmitActivity({
      category: 'system',
      title: 'License key activated',
      detail: `Active plan verified offline: ${String((res.status as any)?.effectiveTier || res.status?.tier || 'Active')}`
    });
    return true;
  });

  handleSafeIpc('license:status:legacy_unused', 'license', (): LicenseStatus => {
    return {
      tier: 'PERSONAL',
      status: 'active',
      validUntil: Date.now() + 365 * 24 * 3600 * 1000,
      updatesUntil: Date.now() + 365 * 24 * 3600 * 1000
    };
  });

  // Zero-Knowledge E2E Relay Tunnel Status
  handleSafeIpc('relay:status', 'relay', (): RelayStatus => {
    try {
      const client = RelayClient.getInstance();
      const status = client.getStatus();
      return {
        connected: status.connected,
        deviceId: status.deviceId,
        peersCount: status.peersCount,
        activeSessions: status.activeSessions
      };
    } catch {
      return {
        connected: false,
        peersCount: 0,
        activeSessions: 0
      };
    }
  });


  // CPU measurement tracker
  let lastCpuMeasure = { idle: 0, total: 0 };
  function getCpuUsage(): number {
    const cpus = os.cpus();
    let idle = 0;
    let total = 0;
    for (const cpu of cpus) {
      for (const type in cpu.times) {
        total += (cpu.times as any)[type];
      }
      idle += cpu.times.idle;
    }
    if (lastCpuMeasure.total === 0) {
      lastCpuMeasure = { idle, total };
      return Math.round(100 - 100 * idle / Math.max(1, total));
    }
    const idleDiff = idle - lastCpuMeasure.idle;
    const totalDiff = total - lastCpuMeasure.total;
    lastCpuMeasure = { idle, total };
    if (totalDiff <= 0) return 0;
    const usage = Math.round(100 - (100 * idleDiff) / totalDiff);
    return Math.max(0, Math.min(100, usage));
  }

  async function getActiveHardwareStatus(): Promise<{ isOnline: boolean; tier: string; model: string | null }> {
    const status = await WorkerManager.getInstance().getRuntimeStatus();
    return { isOnline: status.modelLoaded, tier: status.tier, model: status.modelLoaded && status.modelPath ? path.basename(status.modelPath) : null };
  }

  // Device Pairing & RFC 8628 Sessions (lazy relay lifecycle + 6-min idle teardown)
  let pairingIdleTimer: ReturnType<typeof setTimeout> | null = null;
  const clearPairingIdleTimer = (): void => {
    if (pairingIdleTimer) {
      clearTimeout(pairingIdleTimer);
      pairingIdleTimer = null;
    }
  };
  relay.on('device_paired', () => {
    clearPairingIdleTimer();
  });

  handleSafeIpc('devices:generatePairing', 'relay', (): PairingSessionInfo => {
    clearPairingIdleTimer();
    if (!relay.getStatus().connected) {
      try {
        relay.start();
      } catch (err) {
        console.warn('[IPC] Could not auto-start relay on pairing generation:', err);
      }
    }
    pairingIdleTimer = setTimeout(() => {
      pairingIdleTimer = null;
      if (!relay.hasActivePairedDevices()) {
        relay.stop();
      }
    }, 6 * 60 * 1000);
    if (typeof pairingIdleTimer.unref === 'function') {
      pairingIdleTimer.unref();
    }
    const session = generatePairingCode(300);
    const identity = relay.getIdentity();
    void relay.registerPairingCode(session.userCode, session.expiresAt);
    db.prepare(`
      INSERT INTO pairing_sessions (user_code, device_code_hash, fingerprint, expires_at, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(session.userCode, session.deviceCodeHash, identity.fingerprint, session.expiresAt, Date.now());
    logAndEmitActivity({
      category: 'system',
      title: 'Created phone pairing code',
      detail: 'Temporary 5-minute invitation ready for Device Approval'
    });
    const companionBase = `${(process.env.COMPANION_URL || 'https://ghostbrain.kamalmoayed.workers.dev/remote').replace(/\/+$/, '')}/`;
    const qrParams = new URLSearchParams({ code: session.userCode, session: relay.getSessionId(), fp: identity.fingerprint });
    const qrPayload = `${companionBase}#${qrParams.toString()}`;

    return {
      userCode: session.userCode,
      qrPayload,
      expiresInSec: 300,
      fingerprint: identity.fingerprint
    };
  });

  handleSafeIpc('devices:list', 'relay', (): PairedDeviceRecord[] => {
    try {
      const rows = db.prepare(`
        SELECT id, name, kind, fingerprint, connection as connectionType, ip, permissions, status, last_ping_at as lastPingAt, created_at as createdAt
        FROM paired_devices
        WHERE status != 'revoked'
        ORDER BY created_at DESC
      `).all() as any[];

      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        kind: r.kind || 'mobile',
        fingerprint: r.fingerprint,
        connectionType: relay.isPeerOnline(r.fingerprint) ? 'Encrypted Relay (Connected)' : (r.connectionType || 'Encrypted Relay'),
        ip: r.ip || '-',
        permissions: r.permissions || 'Full Query + Clip',
        status: r.status || 'active',
        lastPingAt: r.lastPingAt,
        createdAt: r.createdAt
      }));
    } catch (err) {
      console.error('[IPC] Failed to query paired devices:', err);
      throw err;
    }
  });

  handleSafeIpc('devices:history', 'relay', (): { devices: any[]; capturedItems: any[] } => {
    const deviceRows = db.prepare(`
      SELECT id, name, kind, fingerprint, connection as connectionType, status, last_ping_at as lastPingAt, created_at as createdAt
      FROM paired_devices
      ORDER BY created_at DESC
    `).all() as any[];

    const devices = deviceRows.map((r) => ({
      id: r.id,
      name: r.name,
      kind: r.kind || 'mobile',
      fingerprint: r.fingerprint,
      connectionType: relay.isPeerOnline(r.fingerprint) ? 'Encrypted Relay (Connected)' : (r.connectionType || 'Encrypted Relay'),
      status: relay.isPeerOnline(r.fingerprint)
        ? 'active'
        : r.status === 'revoked'
          ? 'revoked'
          : 'inactive',
      lastPingAt: r.lastPingAt ?? null,
      createdAt: r.createdAt
    }));

    let capturedItems: any[] = [];
    try {
      const docRows = db.prepare(`
        SELECT d.id, d.rel_path as relPath, d.path as docPath, d.size_bytes as sizeBytes,
               d.indexed_at as indexedAt, d.mtime_ms as mtimeMs, d.mtime as mtime,
               wf.abs_path as folderAbsPath
        FROM documents d
        LEFT JOIN watched_folders wf ON wf.id = d.folder_id
        WHERE COALESCE(d.status, 'indexed') != 'deleted'
          AND (d.rel_path LIKE '%Quick-Note-%' OR d.path LIKE '%Quick-Note-%' OR d.title LIKE 'Quick-Note-%')
        ORDER BY COALESCE(d.indexed_at, d.mtime_ms, d.mtime, 0) DESC, d.id DESC
        LIMIT 50
      `).all() as any[];

      capturedItems = docRows.map((row) => {
        const absPath = row.docPath
          ? String(row.docPath)
          : row.folderAbsPath && row.relPath
            ? path.join(String(row.folderAbsPath), String(row.relPath))
            : String(row.relPath || '');
        const relPath = String(row.relPath || path.basename(absPath));
        const filename = path.basename(absPath || relPath || 'Quick-Note.md');
        const createdAt = Number(row.indexedAt || row.mtimeMs || row.mtime || 0);
        return {
          id: row.id,
          filename,
          relPath,
          absPath,
          createdAt,
          sizeBytes: Number(row.sizeBytes || 0)
        };
      });
    } catch (err) {
      console.warn('[IPC] Could not query captured remote notes:', err);
      capturedItems = [];
    }

    return { devices, capturedItems };
  });

  handleSafeIpc('devices:revoke', 'relay', (_event, deviceId: string): boolean => {
    const device = db.prepare('SELECT name, fingerprint FROM paired_devices WHERE id = ?').get(deviceId) as { name?: string; fingerprint: string } | undefined;
    if (!device) return false;
    db.prepare("UPDATE paired_devices SET status = 'revoked' WHERE id = ?").run(deviceId);
    relay.revokePairedDevice(device.fingerprint);
    if (!relay.hasActivePairedDevices()) {
      clearPairingIdleTimer();
      relay.stop();
    }
    broadcastDevices();
    logAndEmitActivity({
      category: 'system',
      title: 'Revoked paired device',
      detail: device.name ? `Removed Device Approval for ${device.name}` : 'Removed Device Approval immediately',
      status: 'warning'
    });
    return true;
  });

  // Native OS Clipboard Copy (validated & capped)
  handleSafeIpc('system:copy-text', 'clipboard', (_e, text: unknown): boolean => {
    if (typeof text !== 'string') {
      throw new Error('Clipboard value must be text.');
    }
    if (text.length > 1_000_000) {
      throw new Error('Clipboard text exceeds maximum allowed length (1 MB).');
    }
    clipboard.writeText(text);
    return true;
  });

  // System Telemetry & Hardware Info
  handleSafeIpc('system:telemetry', 'system', async (): Promise<SystemTelemetry> => {
    const cpus = os.cpus();
    const cpuModel = cpus[0]?.model || 'Unknown CPU';
    const cpuCores = cpus.length;
    const cpuLoad = getCpuUsage();

    const totalRamMB = Math.round(os.totalmem() / (1024 * 1024));
    const freeRamMB = Math.round(os.freemem() / (1024 * 1024));
    const usedRamMB = Math.max(0, totalRamMB - freeRamMB);

    const memUsage = process.memoryUsage();
    const processRssMB = Math.round(memUsage.rss / (1024 * 1024));
    const processHeapMB = Math.round(memUsage.heapUsed / (1024 * 1024));

    const status = await WorkerManager.getInstance().getRuntimeStatus();
    const hw = await getActiveHardwareStatus();
    const gov = status.governor;

    return {
      cpuLoad,
      cpuCores,
      cpuModel,
      totalRamMB,
      freeRamMB,
      usedRamMB,
      processHeapMB,
      processRssMB,
      platform: os.platform(),
      arch: os.arch(),
      hostname: os.hostname(),
      uptimeSec: Math.round(os.uptime()),
      isModelOnline: hw.isOnline,
      hasOpenRouter: status.hasOpenRouter,
      activeModelName: hw.model,
      installedModels: [...new Set([...getModelCatalog(getDefaultModelsDir(), WorkerManager.getInstance().getProfile()?.tier || 'CPU_LITE').filter((entry: any) => entry.isInstalled).map((entry: any) => entry.name), ...(hw.model ? [hw.model] : [])])],
      operatingState: gov?.operatingState || 'OPTIMAL',
      ladderLevel: gov?.ladderLevel || 1,
      ladderLabel: gov?.ladderLabel || 'Level 1 · Full Hybrid RAG',
      protectedHeadroomMB: gov?.protectedHeadroomMB || 2048,
      availableBudgetMB: gov?.availableBudgetMB || Math.max(0, freeRamMB - 2048),
      governorReason: gov?.reason || 'Optimal system resources'
    };
  });

  // 1-Click Activate Model Channel
  handleSafeIpc('llm:activateModel', 'model', async (_, modelName: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const modelsDir = getDefaultModelsDir();
      const catalog = getModelCatalog(modelsDir, 'CPU_LITE');
      const item = catalog.find((c: any) => c.name === modelName || c.id === modelName);
      let targetPath = item?.installedPath;
      if (!targetPath) {
        const candidate = path.join(modelsDir, modelName);
        if (fs.existsSync(candidate)) targetPath = candidate;
      }
      if (!targetPath || !fs.existsSync(targetPath)) {
        return { success: false, error: `Model weights not found on disk: ${modelName}` };
      }
      const loadRes = await WorkerManager.getInstance().hotLoadModel(targetPath);
      if (!loadRes.success) {
        return { success: false, error: loadRes.reason || `Failed to activate ${modelName}` };
      }
      db.prepare("INSERT OR REPLACE INTO settings (key, value_json, updated_at) VALUES ('custom_model_path', ?, ?)").run(JSON.stringify(targetPath), Date.now());
      logAndEmitActivity({
        category: 'model',
        title: `Activated AI model`,
        detail: `${path.basename(targetPath)} loaded into memory for offline answers`
      });
      return { success: true };
    } catch (err: any) {
      console.error('[IPC] llm:activateModel error:', err);
      return { success: false, error: err.message || String(err) };
    }
  });

  // Native Model File Dialog
  handleSafeIpc('dialog:selectModelFile', 'model', async (): Promise<string | null> => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Select Local Model File (.gguf / .bin)',
      properties: ['openFile'],
      filters: [
        { name: 'Model Weights (*.gguf, *.bin)', extensions: ['gguf', 'bin', 'safetensors'] },
        { name: 'All Files', extensions: ['*'] }
      ]
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    const modelPath = fs.realpathSync.native(res.filePaths[0]);
    if (path.extname(modelPath).toLowerCase() !== '.gguf' || !fs.statSync(modelPath).isFile()) throw new Error('Select a GGUF model file');
    const fd = fs.openSync(modelPath, 'r');
    const header = Buffer.alloc(4);
    try { fs.readSync(fd, header, 0, 4, 0); } finally { fs.closeSync(fd); }
    if (header.toString('ascii') !== 'GGUF') throw new Error('Selected file has no GGUF header');
    const loadRes = await WorkerManager.getInstance().hotLoadModel(modelPath);
    if (!loadRes.success) throw new Error(loadRes.reason || `Local model failed to load: ${modelPath}`);
    db.prepare("INSERT OR REPLACE INTO settings (key, value_json, updated_at) VALUES ('custom_model_path', ?, ?)").run(JSON.stringify(modelPath), Date.now());
    logAndEmitActivity({
      category: 'model',
      title: 'Loaded local model file',
      detail: path.basename(modelPath)
    });
    return modelPath;
  });

  // Window Maximize Change Notification
  mainWindow.on('maximize', () => {
    if (!mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window:maximize-change', true);
    }
  });
  mainWindow.on('unmaximize', () => {
    if (!mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window:maximize-change', false);
    }
  });


  // 1-Click Tier Engine Setup (Reflects Silent 3-Tier Auto-Switcher)
  handleSafeIpc('llm:setupTier', 'model', async (_event, _tier: 'low' | 'balanced' | 'high'): Promise<{ success: boolean; model: string }> => {
    const profile = WorkerManager.getInstance().getProfile();
    const modelTag = profile?.modelConfig?.model || `${profile?.tier || 'SEARCH_ONLY'} Tier (Zero-LLM Fast Search)`;
    return { success: true, model: modelTag };
  });

  // Hardware Profile, Recommended Tier & Force CPU-Only Persistence
  const readSetting = <T>(key: string, fallback: T): T => {
    try {
      const row = db.prepare('SELECT value_json FROM settings WHERE key = ?').get(key) as { value_json?: string } | undefined;
      if (row?.value_json) return JSON.parse(row.value_json) as T;
    } catch {}
    return fallback;
  };
  const writeSetting = (key: string, value: unknown): void => {
    db.prepare('INSERT OR REPLACE INTO settings (key, value_json, updated_at) VALUES (?, ?, ?)').run(
      key,
      JSON.stringify(value),
      Date.now()
    );
  };
  const resolveModelsDirSafe = (): string => {
    return process.env.GHOSTBRAIN_MODELS_DIR || path.join(app.getPath('userData'), 'models');
  };
  const computeFullHardwareProfile = async (forceCpuOverride?: boolean) => {
    const persistedForceCpu = forceCpuOverride !== undefined ? forceCpuOverride : readSetting<boolean>('force_cpu_only', false);
    const prof = await profileHardware({ forceCpuOnly: persistedForceCpu });
    const persistedTier = readSetting<IntelligenceTier | null>('selected_intelligence_tier', null);
    const selectedTier: IntelligenceTier =
      persistedTier && ['MID', 'HIGH', 'MAX'].includes(persistedTier)
        ? persistedTier
        : prof.recommendedTier;
    writeSetting('first_run_hardware_profile', {
      ...prof,
      selectedTier,
      detectedAt: Date.now()
    });
    return { ...prof, selectedTier };
  };

  // Seed persisted Force CPU-Only preference on IPC boot
  try {
    const initialForceCpu = readSetting<boolean>('force_cpu_only', false);
    process.env.GHOSTBRAIN_FORCE_CPU = initialForceCpu ? '1' : '0';
  } catch {}

  handleSafeIpc('hardware:get-profile', 'hardware', async () => {
    return await computeFullHardwareProfile();
  });

  handleSafeIpc('hardware:set-force-cpu', 'hardware', async (_event, enabled: boolean) => {
    const flag = Boolean(enabled);
    writeSetting('force_cpu_only', flag);
    process.env.GHOSTBRAIN_FORCE_CPU = flag ? '1' : '0';
    try {
      await WorkerManager.getInstance().init(db, { forceRestart: true, forceCpu: flag });
    } catch (err) {
      logger.warn('hardware:set-force-cpu-restart', err);
    }
    logAndEmitActivity({
      category: 'model',
      title: flag ? 'CPU-only mode enabled' : 'Hardware acceleration restored',
      detail: flag ? 'Recommended AI tier recalculated for CPU-only operation' : 'GPU availability re-evaluated'
    });
    return await computeFullHardwareProfile(flag);
  });

  handleSafeIpc('hardware:set-tier', 'hardware', async (_event, tier: IntelligenceTier) => {
    const normalized: IntelligenceTier =
      tier === 'MAX' ? 'MAX' : tier === 'HIGH' ? 'HIGH' : 'MID';
    writeSetting('selected_intelligence_tier', normalized);
    logAndEmitActivity({
      category: 'model',
      title: `Selected AI tier: ${normalized === 'MAX' ? 'Max' : normalized === 'HIGH' ? 'High' : 'Mid'}`,
      detail: 'Updated preferred local AI tier'
    });
    return await computeFullHardwareProfile();
  });

  // Model Catalog & Management Channels
  handleSafeIpc('llm:get-catalog', 'model', async () => {
    const hw = await computeFullHardwareProfile();
    const modelsDir = resolveModelsDirSafe();
    return getModelCatalog(modelsDir, hw.recommendedTier);
  });

  const handleInstallRecommended = async () => {
    const hw = await computeFullHardwareProfile();
    const targetModel = getRecommendedModelForTier(hw.recommendedTier) || getRecommendedModelForTier('MID');
    if (!targetModel) {
      throw new AppOperationalError('UNKNOWN_ERROR', 'No suitable model found for hardware profile');
    }
    const modelsDir = resolveModelsDirSafe();
    logAndEmitActivity({
      category: 'model',
      title: 'Started model download',
      detail: targetModel.name,
      status: 'info'
    });

    if (!mainWindow.isDestroyed()) {
      mainWindow.webContents.send('llm:download-progress', {
        status: 'starting',
        modelName: targetModel.name,
        percent: 0,
        downloadedMB: 0,
        totalMB: Math.round(targetModel.sizeBytes / (1024 * 1024)),
        speedBps: 0,
        speedMBps: 0,
        etaSeconds: null,
        bytesDownloaded: 0,
        downloadedBytes: 0,
        totalBytes: targetModel.sizeBytes
      });
    }

    const downloadResult = await downloadModel(
      targetModel.name,
      (progress) => {
        if (!mainWindow.isDestroyed()) {
          mainWindow.webContents.send('llm:download-progress', progress);
        }
      },
      { modelsDir }
    );

    if (downloadResult.canceled) {
      logAndEmitActivity({
        category: 'model',
        title: 'Paused model download',
        detail: `${targetModel.name} progress saved locally`,
        status: 'info'
      });
      return { success: false, canceled: true, modelName: targetModel.name };
    }

    if (downloadResult.success && downloadResult.path) {
      try {
        writeSetting('custom_model_path', downloadResult.path);
      } catch (e) {
        logger.warn('ipc:save-model-path', e);
      }

      if (!mainWindow.isDestroyed()) {
        mainWindow.webContents.send('llm:download-progress', {
          status: 'activating',
          modelName: targetModel.name,
          percent: 100,
          downloadedMB: Math.round(targetModel.sizeBytes / (1024 * 1024)),
          totalMB: Math.round(targetModel.sizeBytes / (1024 * 1024)),
          speedBps: 0,
          speedMBps: 0,
          etaSeconds: 0,
          bytesDownloaded: targetModel.sizeBytes,
          downloadedBytes: targetModel.sizeBytes,
          totalBytes: targetModel.sizeBytes
        });
      }

      const loadRes = await WorkerManager.getInstance().hotLoadModel(downloadResult.path);
      const profile = WorkerManager.getInstance().getProfile();
      if (loadRes.success && profile) {
        profile.modelConfig.llmEnabled = true;
        profile.modelConfig.model = targetModel.name;
        if (profile.tier === 'SEARCH_ONLY') {
          profile.tier = hw.gpu.hasGpu ? 'GPU_HIGH' : 'CPU_LITE';
        }
      }

      logAndEmitActivity({
        category: 'model',
        title: 'Completed model download',
        detail: loadRes.success ? `${targetModel.name} downloaded and active` : `${targetModel.name} downloaded and saved locally`
      });

      return {
        success: true,
        modelName: targetModel.name,
        tier: hw.recommendedTier,
        path: downloadResult.path,
        activated: Boolean(loadRes.success),
        warning: loadRes.success
          ? undefined
          : 'Model downloaded and saved safely. Free up memory or switch to the Mid model to load it right now.'
      };
    }

    throw new AppOperationalError('MODEL_DOWNLOAD_NETWORK', downloadResult.error || 'Download failed');
  };

  handleSafeIpc('llm:install-recommended', 'download model', handleInstallRecommended);
  handleSafeIpc('llm:install-recommended-model', 'download model', handleInstallRecommended);

  handleSafeIpc('llm:install-model', 'download model', async (_event, modelName: string) => {
    const modelsDir = resolveModelsDirSafe();
    const entry = MODEL_CATALOG[modelName];
    if (!entry) throw new AppOperationalError('UNKNOWN_ERROR', `Unknown model: ${modelName}`);
    const totalBytes = entry.sizeBytes;
    logAndEmitActivity({
      category: 'model',
      title: `Started model download`,
      detail: modelName,
      status: 'info'
    });

    if (!mainWindow.isDestroyed()) {
      mainWindow.webContents.send('llm:download-progress', {
        status: 'starting',
        modelName,
        percent: 0,
        downloadedMB: 0,
        totalMB: Math.round(totalBytes / (1024 * 1024)),
        speedBps: 0,
        speedMBps: 0,
        etaSeconds: null,
        bytesDownloaded: 0,
        downloadedBytes: 0,
        totalBytes
      });
    }

    const res = await downloadModel(
      modelName,
      (progress) => {
        if (!mainWindow.isDestroyed()) {
          mainWindow.webContents.send('llm:download-progress', progress);
        }
      },
      { modelsDir }
    );

    if (res.canceled) {
      logAndEmitActivity({
        category: 'model',
        title: 'Paused model download',
        detail: `${modelName} progress saved locally`,
        status: 'info'
      });
      return { success: false, canceled: true, modelName };
    }

    if (res.success && res.path) {
      try {
        writeSetting('custom_model_path', res.path);
      } catch {}

      if (!mainWindow.isDestroyed()) {
        mainWindow.webContents.send('llm:download-progress', {
          status: 'activating',
          modelName,
          percent: 100,
          downloadedMB: Math.round(totalBytes / (1024 * 1024)),
          totalMB: Math.round(totalBytes / (1024 * 1024)),
          speedBps: 0,
          speedMBps: 0,
          etaSeconds: 0,
          bytesDownloaded: totalBytes,
          downloadedBytes: totalBytes,
          totalBytes
        });
      }

      const loadRes = await WorkerManager.getInstance().hotLoadModel(res.path);
      const profile = WorkerManager.getInstance().getProfile();
      if (loadRes.success && profile) {
        profile.modelConfig.llmEnabled = true;
        profile.modelConfig.model = modelName;
      }

      logAndEmitActivity({
        category: 'model',
        title: `Completed model download`,
        detail: loadRes.success ? `${modelName} downloaded and active` : `${modelName} downloaded and saved locally`
      });

      return {
        success: true,
        modelName,
        path: res.path,
        activated: Boolean(loadRes.success),
        warning: loadRes.success
          ? undefined
          : 'Model downloaded and saved safely. Free up memory or switch to the Mid model to load it right now.'
      };
    }

    throw new AppOperationalError('MODEL_DOWNLOAD_NETWORK', res.error || 'Download failed');
  });

  handleSafeIpc('llm:cancel-install', 'download model', async (_event, modelName: string) => {
    const canceled = cancelDownload(modelName);
    if (canceled) {
      logAndEmitActivity({
        category: 'model',
        title: 'Paused model download',
        detail: modelName,
        status: 'info'
      });
    }
    return canceled;
  });

  handleSafeIpc('llm:unload-model', 'model', async () => {
    try {
      console.log('[IPC] Hot-unloading loaded model weights...');
      const ok = await WorkerManager.getInstance().unloadModel(false);
      if (ok) {
        logAndEmitActivity({
          category: 'model',
          title: 'Unloaded local AI model',
          detail: 'Memory freed; instant local file search remains ready',
          status: 'info'
        });
      }
      return ok;
    } catch (err: any) {
      console.error('[IPC] llm:unload-model failed:', err);
      return false;
    }
  });

  const inFlightDeletes = new Set<string>();
  handleSafeIpc('llm:delete-model', 'model', async (_event, modelName: string) => {
    if (inFlightDeletes.has(modelName)) {
      return { success: true, modelName, freedBytes: 0 };
    }
    inFlightDeletes.add(modelName);
    try {
      const modelsDir = getDefaultModelsDir();
      const runtime = await WorkerManager.getInstance().getRuntimeStatus();
      const loadedBasename = runtime.modelPath ? path.basename(runtime.modelPath) : null;
      if (runtime.modelLoaded || (loadedBasename && (loadedBasename === modelName || MODEL_CATALOG[loadedBasename]?.id === modelName))) {
        console.log(`[IPC] Unloading model ${modelName} and recycling worker isolate before deleting weights...`);
        await WorkerManager.getInstance().unloadModel(true);
      }
      const res = await deleteModel(modelName, modelsDir);

      try {
        const row = db.prepare("SELECT value_json FROM settings WHERE key = 'custom_model_path'").get() as any;
        if (row && row.value_json) {
          const currentPath = JSON.parse(row.value_json);
          if (currentPath && path.basename(currentPath) === modelName) {
            db.prepare("DELETE FROM settings WHERE key = 'custom_model_path'").run();
          }
        }
      } catch {}

      const hw = await getActiveHardwareStatus();
      if (!hw.isOnline) {
        const profile = WorkerManager.getInstance().getProfile();
        if (profile) {
          profile.modelConfig.llmEnabled = false;
          profile.modelConfig.model = null;
        }
      }

      logAndEmitActivity({
        category: 'model',
        title: 'Removed downloaded model',
        detail: modelName,
        status: 'info'
      });

      return res;
    } catch (err: any) {
      console.error('[IPC] llm:delete-model failed:', err);
      return { success: false, modelName, freedBytes: 0, error: err.message };
    } finally {
      inFlightDeletes.delete(modelName);
    }
  });

  handleSafeIpc('system:reset-data', 'system', async () => {
    try {
      await watcherManager.stopAll();
      const purgeTableIfExists = (tableName: string): void => {
        try {
          const exists = db
            .prepare("SELECT 1 FROM sqlite_master WHERE type IN ('table', 'view') AND name = ?")
            .get(tableName);
          if (exists) {
            db.exec(`DELETE FROM "${tableName}"`);
          }
        } catch {}
      };
      const tablesToClear = [
        'messages',
        'conversations',
        'chat_messages',
        'chunks',
        'documents',
        'watched_folders',
        'embedding_cache',
        'index_jobs',
        'paired_devices',
        'pairing_sessions',
        'settings',
        'fts_chunks',
        'vec_chunks',
        'vector_embeddings',
        'user_memory_nodes'
      ];
      for (const table of tablesToClear) {
        purgeTableIfExists(table);
      }
      db.prepare("DELETE FROM schema_meta WHERE key = 'quickstart_seeded'").run();
      clearPairingIdleTimer();
      relay.resetInMemoryState();
      relay.stop();
      clearActivity();
      logAndEmitActivity({
        category: 'system',
        title: 'Application data reset',
        detail: 'Returned workspace to clean first-run state (original files preserved)',
        status: 'warning'
      });
      try {
        broadcastIndexStatus();
        if (!mainWindow.isDestroyed()) {
          mainWindow.webContents.send('folders:updated');
        }
      } catch {}
      return { success: true };
    } catch (err: any) {
      console.error('[IPC] system:reset-data failed:', err);
      return { success: false, error: err?.message || 'Failed to reset application data' };
    }
  });

  // Window Controls
  ipcMain.removeAllListeners('window:minimize');
  ipcMain.removeAllListeners('window:maximize');
  ipcMain.removeAllListeners('window:close');
  ipcMain.on('window:minimize', () => {
    if (!mainWindow.isDestroyed()) mainWindow.minimize();
  });
  ipcMain.on('window:maximize', () => {
    if (mainWindow.isDestroyed()) return;
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  });
  ipcMain.on('window:close', () => {
    if (!mainWindow.isDestroyed()) mainWindow.close();
  });
}
