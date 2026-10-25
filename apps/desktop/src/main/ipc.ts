import os from 'os';
import fs from 'fs';
import path from 'path';
import { ipcMain, dialog, BrowserWindow, app } from 'electron';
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
import { WorkerManager } from './workers/worker-manager.js';
import { RelayClient } from './relay-client.js';
import {
  MODEL_CATALOG,
  getModelCatalog,
  getRecommendedModelForTier,
  downloadModel,
  cancelDownload,
  deleteModel
} from './workers/model-installer.js';

export function registerIpcHandlers(mainWindow: BrowserWindow, watcherManager: FolderWatcherManager): void {
  const db = getDatabase();

  const relay = RelayClient.getInstance();
  relay.setDatabase(db);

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
        connectionType: r.connectionType || 'Zero-Knowledge Relay',
        ip: r.ip || '192.168.1.42',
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

  relay.on('device_paired', () => {
    broadcastDevices();
  });

  relay.on('message_received', (msg) => {
    try {
      if (!mainWindow.isDestroyed()) {
        mainWindow.webContents.send('chat:remote-message', msg);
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

  watcherManager.onEvent(() => {
    broadcastIndexStatus();
    if (!mainWindow.isDestroyed()) {
      mainWindow.webContents.send('folders:updated');
    }
  });

  // Continuous Chat Timeline Persistence Handlers
  ipcMain.handle('chat:get-history', (_event, conversationId?: string) => {
    try {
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
    } catch (err) {
      console.error('[IPC] Failed to fetch chat history:', err);
      return [];
    }
  });

  ipcMain.handle('chat:save-message', (_event, msg: any) => {
    try {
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
      // Synchronize outbound to paired remote web clients
      relay.broadcastMessageToPeers(msg);
      return true;
    } catch (err) {
      console.error('[IPC] Failed to save chat message:', err);
      return false;
    }
  });

  ipcMain.handle('chat:clear-history', (_event, conversationId?: string) => {
    try {
      const convId = conversationId || 'default';
      db.prepare('UPDATE chat_messages SET is_archived = 1 WHERE conversation_id = ? AND is_archived = 0').run(convId);
      // Synchronize clear outbound to paired remote web clients
      relay.broadcastClearToPeers();
      return true;
    } catch (err) {
      console.error('[IPC] Failed to clear chat history:', err);
      return false;
    }
  });

  // Folders
  ipcMain.handle('folders:list', (): WatchedFolder[] => {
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
                 OR LOWER(replace(ve.doc_path, CHAR(92), '/')) LIKE LOWER(replace(w.abs_path, CHAR(92), '/')) || '%'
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
      return [];
    }
  });

  ipcMain.handle('folders:add', async (_event, customPath?: string): Promise<WatchedFolder | null> => {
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
      const targetPath = path.resolve(rawPath).replace(/[\/\\]+$/, '');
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

      // Trigger indexer and unified off-main-thread RAG worker folder scan
      if (watcherManager) {
        watcherManager.watchFolder(rowId, targetPath).catch((err) => {
          console.error('[IPC] Failed to start watching added folder:', err);
        });
      }

      await WorkerManager.getInstance().indexFolder(targetPath, (prog) => {
        if (!mainWindow.isDestroyed()) {
          mainWindow.webContents.send('rag:index-progress', { ...prog, folderPath: targetPath });
        }
      });

      if (!mainWindow.isDestroyed()) {
        mainWindow.webContents.send('rag:index-progress', {
          current: targetPath,
          total: 1,
          indexed: 1,
          skipped: 0,
          folderPath: targetPath,
          done: true
        });
        mainWindow.webContents.send('folders:updated');
      }

      broadcastIndexStatus();

      const chunkRow = db.prepare(`
        SELECT COALESCE(
          NULLIF((
            SELECT COUNT(1) FROM vector_embeddings ve
            WHERE LOWER(replace(ve.doc_path, CHAR(92), '/')) LIKE LOWER(replace(?, CHAR(92), '/')) || '/%'
               OR LOWER(replace(ve.doc_path, CHAR(92), '/')) = LOWER(replace(?, CHAR(92), '/'))
               OR LOWER(replace(ve.doc_path, CHAR(92), '/')) LIKE LOWER(replace(?, CHAR(92), '/')) || '%'
          ), 0),
          (SELECT COUNT(1) FROM chunks c WHERE c.folder_id = ?),
          (SELECT COUNT(1) FROM documents d WHERE d.folder_id = ?),
          0
        ) as chunk_count
      `).get(targetPath, targetPath, targetPath, rowId, rowId) as any;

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
      return null;
    }
  });

  ipcMain.handle('folders:remove', async (_event, folderId: number): Promise<boolean> => {
    try {
      const folder = db.prepare('SELECT id, abs_path FROM watched_folders WHERE id = ?').get(folderId) as any;
      if (watcherManager) {
        await watcherManager.unwatchFolder(folderId);
      }
      db.prepare('DELETE FROM watched_folders WHERE id = ?').run(folderId);

      if (folder?.abs_path) {
        const folderNorm = path.resolve(folder.abs_path).replace(/[\/\\]+$/, '').replace(/\\/g, '/');
        const docs = db.prepare("SELECT path FROM documents WHERE LOWER(replace(path, '\\', '/')) LIKE LOWER(?) || '%'").all(folderNorm) as any[];
        for (const d of docs) {
          db.prepare('DELETE FROM documents WHERE path = ?').run(d.path);
          db.prepare('DELETE FROM vector_embeddings WHERE doc_path = ?').run(d.path);
          db.prepare('DELETE FROM fts_chunks WHERE doc_path = ?').run(d.path);
        }
        try {
          db.prepare('DELETE FROM chunks WHERE folder_id = ?').run(folderId);
        } catch {}
      }

      broadcastIndexStatus();
      return true;
    } catch (err) {
      console.error('[IPC] Failed to remove folder:', err);
      return false;
    }
  });

  ipcMain.handle('rag:reindex-folder', async (_event, folderPath: string) => {
    try {
      const normPath = path.resolve(folderPath).replace(/[\/\\]+$/, '');
      const result = await WorkerManager.getInstance().indexFolder(normPath, (prog) => {
        if (!mainWindow.isDestroyed()) {
          mainWindow.webContents.send('rag:index-progress', { ...prog, folderPath: normPath });
        }
      });
      if (!mainWindow.isDestroyed()) {
        mainWindow.webContents.send('folders:updated');
      }
      broadcastIndexStatus();
      return { success: true, ...result };
    } catch (err: any) {
      console.error('[IPC] Failed to reindex folder:', err);
      return { success: false, error: err.message };
    }
  });

  // Indexing
  ipcMain.handle('index:status', (): IndexStatus => {
    try {
      const totalIndexed = db.prepare('SELECT COUNT(1) as count FROM documents WHERE status = \'indexed\'').get() as any;
      const totalPending = db.prepare('SELECT COUNT(1) as count FROM documents WHERE status IN (\'pending\', \'parsing\', \'embedding\')').get() as any;
      const totalErrors = db.prepare('SELECT COUNT(1) as count FROM documents WHERE status = \'error\'').get() as any;

      return {
        indexed: totalIndexed?.count || 0,
        pending: totalPending?.count || 0,
        errors: totalErrors?.count || 0,
        etaSec: 0,
        isPaused: isIndexingCurrentlyPaused()
      };
    } catch {
      return { indexed: 0, pending: 0, errors: 0, etaSec: 0, isPaused: false };
    }
  });

  ipcMain.handle('index:pause', (_event, pause: boolean): boolean => {
    watcherManager.setPaused(pause);
    broadcastIndexStatus();
    return true;
  });



  // Search and Chat (Delegated to Off-Main-Thread Worker)
  ipcMain.handle('search:query', async (_event, payload: SearchQueryPayload): Promise<SearchHit[]> => {
    try {
      return await WorkerManager.getInstance().search(payload);
    } catch (err) {
      console.warn('[IPC] Search query warning:', err);
      return [];
    }
  });

  ipcMain.handle('rag:search', async (_event, payload: { query: string; limit?: number }): Promise<SearchHit[]> => {
    try {
      return await WorkerManager.getInstance().search({ query: payload.query, limit: payload.limit || 5 });
    } catch (err) {
      console.warn('[IPC] rag:search query warning:', err);
      return [];
    }
  });

  ipcMain.handle('chat:ask', async (_event, payload: ChatAskPayload): Promise<ChatAskResponse> => {
    try {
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
        },
        (thoughtStep) => {
          if (!mainWindow.isDestroyed()) {
            mainWindow.webContents.send('rag:thought-step', thoughtStep);
          }
        }
      );
    } catch (err: any) {
      console.error('[IPC] chat:ask error:', err);
      const streamId = 'stream_err_' + Date.now();
      if (!mainWindow.isDestroyed()) {
        mainWindow.webContents.send('chat:token', { streamId, delta: '\n[Processing Notice: ' + (err.message || 'Worker unavailable') + ']' });
        mainWindow.webContents.send('chat:done', { streamId, citations: [], latencyMs: 0 });
      }
      return { streamId };
    }
  });

  // Master RAG Operations (Background Worker Delegated)
  ipcMain.handle('rag:select-folder', async (): Promise<string | null> => {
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

  ipcMain.handle('rag:index-folder', async (_event, folderPath: string): Promise<any> => {
    try {
      const targetPath = path.resolve(folderPath).replace(/[\/\\]+$/, '');
      const folderLabel = path.basename(targetPath) || targetPath;
      const now = Date.now();
      const insert = db.prepare(
        'INSERT INTO watched_folders (abs_path, label, is_enabled, created_at) VALUES (?, ?, 1, ?) ON CONFLICT(abs_path) DO UPDATE SET is_enabled = 1'
      );
      insert.run(targetPath, folderLabel, now);

      if (watcherManager) {
        const row = db.prepare('SELECT id FROM watched_folders WHERE abs_path = ?').get(targetPath) as any;
        if (row?.id) {
          watcherManager.watchFolder(row.id, targetPath).catch((err) => {
            console.error('[IPC] Failed to watch folder in rag:index-folder:', err);
          });
        }
      }

      const result = await WorkerManager.getInstance().indexFolder(targetPath, (prog) => {
        if (!mainWindow.isDestroyed()) {
          mainWindow.webContents.send('rag:index-progress', { ...prog, folderPath: targetPath });
        }
      });
      if (!mainWindow.isDestroyed()) {
        mainWindow.webContents.send('rag:index-progress', {
          current: targetPath,
          total: result?.totalFiles || 1,
          indexed: result?.filesIndexed || 1,
          skipped: result?.filesSkipped || 0,
          folderPath: targetPath,
          done: true
        });
        mainWindow.webContents.send('folders:updated');
      }
      broadcastIndexStatus();
      return result;
    } catch (err: any) {
      console.error('[IPC] rag:index-folder failed:', err);
      return { error: err.message };
    }
  });

  ipcMain.handle('rag:read-file', async (_event, targetPath: string): Promise<any> => {
    try {
      return await WorkerManager.getInstance().readFile(targetPath);
    } catch (err: any) {
      console.error('[IPC] rag:read-file error:', err);
      throw err;
    }
  });

  ipcMain.handle('rag:write-file', async (_event, targetPath: string, content: string): Promise<any> => {
    try {
      return await WorkerManager.getInstance().writeFile(targetPath, content);
    } catch (err: any) {
      console.error('[IPC] rag:write-file error:', err);
      throw err;
    }
  });

  // Power Mode
  ipcMain.handle('power:get', (): PowerMode => {
    return getPowerMode();
  });

  ipcMain.handle('power:set', (_event, mode: PowerMode): boolean => {
    setPowerMode(mode);
    return true;
  });

  // Licensing
  ipcMain.handle('license:status', (): LicenseStatus => {
    return {
      tier: 'PERSONAL',
      status: 'active',
      validUntil: Date.now() + 365 * 24 * 3600 * 1000,
      updatesUntil: Date.now() + 365 * 24 * 3600 * 1000
    };
  });

  // Zero-Knowledge E2E Relay Tunnel Status
  ipcMain.handle('relay:status', (): RelayStatus => {
    try {
      const client = RelayClient.getInstance();
      const status = client.getStatus();
      return {
        connected: status.connected,
        deviceId: status.deviceId,
        peersCount: status.peersCount
      };
    } catch {
      return {
        connected: false,
        peersCount: 0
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
      return 6;
    }
    const idleDiff = idle - lastCpuMeasure.idle;
    const totalDiff = total - lastCpuMeasure.total;
    lastCpuMeasure = { idle, total };
    if (totalDiff <= 0) return 6;
    const usage = Math.round(100 - (100 * idleDiff) / totalDiff);
    return Math.max(1, Math.min(100, usage));
  }

  function getActiveHardwareStatus(): { isOnline: boolean; tier: string; model: string | null } {
    const profile = WorkerManager.getInstance().getProfile();
    const userData = app.getPath('userData');
    const modelsDir = path.join(userData, 'models');
    let hasInstalledModel = false;
    let installedModelName: string | null = null;
    if (fs.existsSync(modelsDir)) {
      try {
        const files = fs.readdirSync(modelsDir).filter((f) => (f.endsWith('.gguf') || f.endsWith('.bin')) && !f.endsWith('.part'));
        for (const file of files) {
          const stat = fs.statSync(path.join(modelsDir, file));
          if (stat.size > 1024 * 1024) {
            hasInstalledModel = true;
            installedModelName = file;
            break;
          }
        }
      } catch {}
    }

    try {
      const customRow = db.prepare("SELECT value_json FROM settings WHERE key = 'custom_model_path'").get() as any;
      if (customRow && customRow.value_json) {
        const customPath = JSON.parse(customRow.value_json);
        if (customPath && fs.existsSync(customPath) && !customPath.endsWith('.part')) {
          const stat = fs.statSync(customPath);
          if (stat.size > 1024 * 1024) {
            hasInstalledModel = true;
            installedModelName = path.basename(customPath);
          }
        }
      }
    } catch {}

    const isOnline = hasInstalledModel;
    if (isOnline && profile) {
      profile.modelConfig.llmEnabled = true;
      if (installedModelName) {
        profile.modelConfig.model = installedModelName;
      }
      if (profile.tier === 'SEARCH_ONLY') {
        profile.tier = 'CPU_LITE';
      }
    }

    return {
      isOnline,
      tier: isOnline ? (profile?.tier === 'SEARCH_ONLY' ? 'CPU_LITE' : (profile?.tier || 'CPU_LITE')) : 'SEARCH_ONLY',
      model: isOnline ? (installedModelName || profile?.modelConfig?.model || null) : null
    };
  }



  // Memoized desktop device identity
  let desktopIdentity: any = null;
  function getDesktopIdentity() {
    if (!desktopIdentity) {
      try {
        const row = db.prepare("SELECT value_json FROM settings WHERE key = 'desktop_identity'").get() as any;
        if (row && row.value_json) {
          desktopIdentity = JSON.parse(row.value_json);
        } else {
          const generated = generateDeviceIdentity();
          desktopIdentity = {
            fingerprint: generated.fingerprint,
            ed25519PublicKeyHex: Buffer.from(generated.ed25519PublicKey).toString('hex'),
            x25519PublicKeyHex: Buffer.from(generated.x25519PublicKey).toString('hex')
          };
          db.prepare("INSERT OR REPLACE INTO settings (key, value_json, updated_at) VALUES ('desktop_identity', ?, ?)").run(
            JSON.stringify(desktopIdentity),
            Date.now()
          );
        }
      } catch {
        desktopIdentity = { fingerprint: 'GB-LOCAL-NODE-1049' };
      }
    }
    return desktopIdentity;
  }

  // Device Pairing & RFC 8628 Sessions
  ipcMain.handle('devices:generatePairing', (): PairingSessionInfo => {
    const session = generatePairingCode(300);
    const identity = getDesktopIdentity();

    try {
      db.prepare(`
        INSERT OR REPLACE INTO pairing_sessions (user_code, device_code_hash, fingerprint, expires_at, created_at)
        VALUES (?, ?, ?, ?, ?)
      `).run(session.userCode, session.deviceCodeHash, identity.fingerprint, session.expiresAt, Date.now());
    } catch (err) {
      console.warn('[IPC] Failed to persist pairing session:', err);
    }

    const qrPayload = `ghostbrain://pair?code=${session.userCode}&fp=${identity.fingerprint}&host=https://192.168.1.40:8443`;

    return {
      userCode: session.userCode,
      qrPayload,
      expiresInSec: 300,
      fingerprint: identity.fingerprint
    };
  });

  ipcMain.handle('devices:list', (): PairedDeviceRecord[] => {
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
        connectionType: r.connectionType || 'Direct Wi-Fi P2P',
        ip: r.ip || '-',
        permissions: r.permissions || 'Full Query + Clip',
        status: r.status || 'active',
        lastPingAt: r.lastPingAt,
        createdAt: r.createdAt
      }));
    } catch (err) {
      console.error('[IPC] Failed to query paired devices:', err);
      return [];
    }
  });

  ipcMain.handle('devices:revoke', (_event, deviceId: string): boolean => {
    try {
      db.prepare("UPDATE paired_devices SET status = 'revoked' WHERE id = ?").run(deviceId);
      broadcastDevices();
      return true;
    } catch (err) {
      console.error('[IPC] Failed to revoke device:', err);
      return false;
    }
  });

  // System Telemetry & Hardware Info
  ipcMain.handle('system:telemetry', async (): Promise<SystemTelemetry> => {
    const cpus = os.cpus();
    const cpuModel = cpus[0]?.model || 'Unknown CPU';
    const cpuCores = cpus.length || 8;
    const cpuLoad = getCpuUsage();

    const totalRamMB = Math.round(os.totalmem() / (1024 * 1024));
    const freeRamMB = Math.round(os.freemem() / (1024 * 1024));
    const usedRamMB = Math.max(0, totalRamMB - freeRamMB);

    const memUsage = process.memoryUsage();
    const processRssMB = Math.round(memUsage.rss / (1024 * 1024));
    const processHeapMB = Math.round(memUsage.heapUsed / (1024 * 1024));

    const hw = getActiveHardwareStatus();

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
      installedModels: hw.isOnline && hw.model ? [hw.model] : []
    };
  });

  // Native Model File Dialog
  ipcMain.handle('dialog:selectModelFile', async (): Promise<string | null> => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Select Local Model File (.gguf / .bin)',
      properties: ['openFile'],
      filters: [
        { name: 'Model Weights (*.gguf, *.bin)', extensions: ['gguf', 'bin', 'safetensors'] },
        { name: 'All Files', extensions: ['*'] }
      ]
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    return res.filePaths[0];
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
  ipcMain.handle('llm:setupTier', async (_event, _tier: 'low' | 'balanced' | 'high'): Promise<{ success: boolean; model: string }> => {
    const profile = WorkerManager.getInstance().getProfile();
    const modelTag = profile?.modelConfig?.model || `${profile?.tier || 'SEARCH_ONLY'} Tier (Zero-LLM Fast Search)`;
    return { success: true, model: modelTag };
  });

  // Model Catalog & Management Channels
  ipcMain.handle('llm:get-catalog', async () => {
    try {
      const profile = WorkerManager.getInstance().getProfile();
      const userData = app.getPath('userData');
      const modelsDir = path.join(userData, 'models');
      return getModelCatalog(modelsDir, profile?.tier || 'CPU_LITE');
    } catch (err: any) {
      console.error('[IPC] llm:get-catalog error:', err);
      return [];
    }
  });

  const handleInstallRecommended = async () => {
    try {
      const profile = WorkerManager.getInstance().getProfile();
      const tier = profile?.tier || 'CPU_LITE';
      const recommended = getRecommendedModelForTier(tier);
      const targetModel = recommended || getRecommendedModelForTier('CPU_LITE');
      if (!targetModel) {
        return { success: false, error: 'No suitable model found for hardware profile' };
      }
      const userData = app.getPath('userData');
      const modelsDir = path.join(userData, 'models');

      if (!mainWindow.isDestroyed()) {
        mainWindow.webContents.send('llm:download-progress', {
          status: 'starting',
          modelName: targetModel.name,
          percent: 0,
          downloadedMB: 0,
          totalMB: Math.round(targetModel.sizeBytes / (1024 * 1024)),
          speedMBps: 0,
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

      if (downloadResult.success && downloadResult.path) {
        try {
          db.prepare("INSERT OR REPLACE INTO settings (key, value_json, updated_at) VALUES ('custom_model_path', ?, ?)").run(
            JSON.stringify(downloadResult.path),
            Date.now()
          );
        } catch (e) {
          console.warn('[IPC] Failed to save custom_model_path into settings:', e);
        }

        await WorkerManager.getInstance().hotLoadModel(downloadResult.path);

        if (profile) {
          profile.modelConfig.llmEnabled = true;
          profile.modelConfig.model = targetModel.name;
          if (profile.tier === 'SEARCH_ONLY') {
            profile.tier = tier === 'GPU_HIGH' ? 'GPU_HIGH' : 'CPU_LITE';
          }
        }

        return {
          success: true,
          modelName: targetModel.name,
          tier: profile?.tier || tier,
          path: downloadResult.path
        };
      } else {
        return {
          success: false,
          modelName: targetModel.name,
          error: downloadResult.error || 'Download failed'
        };
      }
    } catch (err: any) {
      console.error('[IPC] Model installation failed:', err);
      return {
        success: false,
        error: err.message
      };
    }
  };

  ipcMain.handle('llm:install-recommended', handleInstallRecommended);
  ipcMain.handle('llm:install-recommended-model', handleInstallRecommended);

  ipcMain.handle('llm:install-model', async (_event, modelName: string) => {
    try {
      const userData = app.getPath('userData');
      const modelsDir = path.join(userData, 'models');
      const entry = MODEL_CATALOG[modelName];
      const totalBytes = entry?.sizeBytes || 1000 * 1024 * 1024;

      if (!mainWindow.isDestroyed()) {
        mainWindow.webContents.send('llm:download-progress', {
          status: 'starting',
          modelName,
          percent: 0,
          downloadedMB: 0,
          totalMB: Math.round(totalBytes / (1024 * 1024)),
          speedMBps: 0,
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

      if (res.success && res.path) {
        try {
          db.prepare("INSERT OR REPLACE INTO settings (key, value_json, updated_at) VALUES ('custom_model_path', ?, ?)").run(
            JSON.stringify(res.path),
            Date.now()
          );
        } catch {}

        await WorkerManager.getInstance().hotLoadModel(res.path);
        const profile = WorkerManager.getInstance().getProfile();
        if (profile) {
          profile.modelConfig.llmEnabled = true;
          profile.modelConfig.model = modelName;
        }

        return { success: true, modelName, path: res.path };
      }
      return { success: false, modelName, error: res.error };
    } catch (err: any) {
      console.error('[IPC] llm:install-model failed:', err);
      return { success: false, modelName, error: err.message };
    }
  });

  ipcMain.handle('llm:cancel-install', async (_event, modelName: string) => {
    return cancelDownload(modelName);
  });

  ipcMain.handle('llm:delete-model', async (_event, modelName: string) => {
    try {
      const userData = app.getPath('userData');
      const modelsDir = path.join(userData, 'models');
      const res = deleteModel(modelName, modelsDir);

      try {
        const row = db.prepare("SELECT value_json FROM settings WHERE key = 'custom_model_path'").get() as any;
        if (row && row.value_json) {
          const currentPath = JSON.parse(row.value_json);
          if (currentPath && path.basename(currentPath) === modelName) {
            db.prepare("DELETE FROM settings WHERE key = 'custom_model_path'").run();
          }
        }
      } catch {}

      const hw = getActiveHardwareStatus();
      if (!hw.isOnline) {
        const profile = WorkerManager.getInstance().getProfile();
        if (profile) {
          profile.modelConfig.llmEnabled = false;
          profile.modelConfig.model = null;
        }
      }

      return res;
    } catch (err: any) {
      console.error('[IPC] llm:delete-model failed:', err);
      return { success: false, modelName, freedBytes: 0, error: err.message };
    }
  });

  // Window Controls
  ipcMain.on('window:minimize', () => mainWindow.minimize());
  ipcMain.on('window:maximize', () => {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  });
  ipcMain.on('window:close', () => mainWindow.hide());
}
