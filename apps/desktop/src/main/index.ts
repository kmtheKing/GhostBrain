import { existsSync, mkdirSync, copyFileSync } from 'fs';
import { app, BrowserWindow, shell, session } from 'electron';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
const mainDirectory = dirname(fileURLToPath(import.meta.url));
import { electronApp, optimizer, is } from '@electron-toolkit/utils';
import { initDatabase, closeDatabase, getDatabase } from './db/index.js';
import { setupTray } from './tray.js';
import { registerIpcHandlers } from './ipc.js';
import { FolderWatcherManager } from './indexer/watcher.js';
import { WorkerManager } from './workers/worker-manager.js';
import { RelayClient } from './relay-client.js';

// Permanently remap Electron core storage to D:\GhostBrainData to protect OS drive (C:)
const ghostBrainDataDir = 'D:\\GhostBrainData';
if (!existsSync(ghostBrainDataDir)) {
  mkdirSync(ghostBrainDataDir, { recursive: true });
}
app.setPath('userData', ghostBrainDataDir);
console.log(`[Main] Overridden userData path to: ${app.getPath('userData')}`);

let mainWindow: BrowserWindow | null = null;
let watcherManager: FolderWatcherManager | null = null;
let isQuitting = false;

// Enforce single instance lock
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      if (!mainWindow.isVisible()) mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    try {
      // Ensure core data and models directories exist on D: drive
      const modelsDir = join(app.getPath('userData'), 'models');
      const dataDir = join(app.getPath('userData'), 'data');
      mkdirSync(modelsDir, { recursive: true });
      mkdirSync(dataDir, { recursive: true });
      process.env.GHOSTBRAIN_MODELS_DIR = modelsDir;
      console.log(`[Main] Confirmed userData storage: ${app.getPath('userData')}`);
      console.log(`[Main] Confirmed model storage: ${modelsDir}`);

      // Auto-migrate existing SQLite database from legacy AppData if target does not exist yet
      const legacyDbPath = join(app.getPath('home'), 'AppData', 'Roaming', '@ghostbrain', 'desktop', 'data', 'brain.sqlite');
      const targetDbPath = join(dataDir, 'brain.sqlite');
      if (existsSync(legacyDbPath) && !existsSync(targetDbPath)) {
        try {
          copyFileSync(legacyDbPath, targetDbPath);
          const legacyWal = legacyDbPath + '-wal';
          const targetWal = targetDbPath + '-wal';
          if (existsSync(legacyWal)) copyFileSync(legacyWal, targetWal);
          const legacyShm = legacyDbPath + '-shm';
          const targetShm = targetDbPath + '-shm';
          if (existsSync(legacyShm)) copyFileSync(legacyShm, targetShm);
          console.log('[Main] Migrated existing SQLite database to D:\\GhostBrainData\\data\\brain.sqlite');
        } catch (migErr) {
          console.warn('[Main] SQLite database migration note:', migErr);
        }
      }

      // Set app user model id for Windows notifications
      electronApp.setAppUserModelId('com.ghostbrain.app');

      // Default open/close shortcuts for DevTools in development
      app.on('browser-window-created', (_, window) => {
        optimizer.watchWindowShortcuts(window);
      });

      // Hardened CSP Header
      session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
        callback({
          responseHeaders: {
            ...details.responseHeaders,
            'Content-Security-Policy': [
              is.dev
                ? "default-src 'self' 'unsafe-inline' ws: http:; img-src 'self' data: https:;"
                : "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws:;"
            ]
          }
        });
      });

      // Initialize Database & Background Worker
      try {
        initDatabase();
        console.log('[Main] SQLite Database initialized successfully.');
        watcherManager = new FolderWatcherManager(getDatabase());
        await WorkerManager.getInstance().init(getDatabase());
      } catch (err) {
        console.error('[Main] Database/worker initialization failed:', err);
        app.quit();
        return;
      }

      createWindow();

      // Start background file watchers
      if (watcherManager) {
        await watcherManager.startAll();
      }

      // Initialize Zero-Knowledge Outbound Relay Tunnel
      try {
        RelayClient.getInstance().start();
      } catch (err) {
        console.warn('[Main] Relay client notice:', err);
      }

      // Check for smoke test flag to cleanly verify boot in headless/CI environments
      if (process.env.GHOSTBRAIN_SMOKE_TEST === '1' || process.argv.includes('--smoke-test')) {
        console.log('[Main] SMOKE TEST SUCCESS: Electron booted cleanly with native ABI, SQLite DB, and RAG Worker.');
        isQuitting = true;
        setTimeout(() => {
          app.quit();
        }, 600);
        return;
      }

      app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
          createWindow();
        } else if (mainWindow) {
          mainWindow.show();
        }
      });
    } catch (error) {
      console.error("FATAL BOOT CRASH:", error);
    }
  });
}

function createWindow(): void {
  const preloadPath = join(mainDirectory, '../preload/index.cjs');
  if (!existsSync(preloadPath)) throw new Error(`Required preload bridge missing: ${preloadPath}`);
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 750,
    minWidth: 800,
    minHeight: 600,
    show: true,
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    backgroundColor: '#090d16',
    webPreferences: {
      preload: preloadPath,
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
      devTools: true
    }
  });

  mainWindow.webContents.on('preload-error', (_event, preload, error) => console.error('[Main] Preload failed:', preload, error));
  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
    console.error(`[Main] Window failed to load ${validatedURL}: ${errorDescription} (${errorCode})`);
  });
  mainWindow.webContents.once('did-finish-load', async () => {
    const bridgeAvailable = await mainWindow?.webContents.executeJavaScript("typeof window.ghostbrain?.listFolders === 'function'");
    console.log('[Main] Preload bridge ready:', bridgeAvailable);
    if (!bridgeAvailable) console.error('[Main] Renderer has no functional IPC bridge.');
  });

  // Setup System Tray
  setupTray(mainWindow, watcherManager || undefined);

  // Register IPC
  if (watcherManager) {
    registerIpcHandlers(mainWindow, watcherManager);
  }

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show();
  });

  // Close to tray logic
  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });

  // Secure navigation & popups
  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    // Only allow internal navigation
    if (!url.startsWith('http://localhost') && !url.startsWith('file://')) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  // Load URL or File
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL']);
  } else {
    mainWindow.loadFile(join(mainDirectory, '../renderer/index.html'));
  }

  // Force DevTools open immediately on boot for diagnostic transparency
  mainWindow.webContents.openDevTools({ mode: 'detach' });
}

app.on('before-quit', async () => {
  isQuitting = true;
  if (watcherManager) {
    await watcherManager.stopAll();
  }
  try {
    RelayClient.getInstance().stop();
  } catch {
    // Ignore shutdown error
  }
  await WorkerManager.getInstance().terminate();
  closeDatabase();
});

app.on('window-all-closed', () => {
  // Daemon mode: keep running in system tray on macOS and Windows unless explicit quit
  if (process.platform === 'darwin') {
    // typical macOS behavior
  }
});
