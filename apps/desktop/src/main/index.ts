import { existsSync, mkdirSync, writeFileSync } from 'fs';
import { app, BrowserWindow, shell, session, nativeImage, ipcMain } from 'electron';
import type { AppUpdater } from 'electron-updater';
import electronUpdater from 'electron-updater';
import { join, dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
const mainDirectory = dirname(fileURLToPath(import.meta.url));
import { electronApp, optimizer, is } from '@electron-toolkit/utils';
import { initDatabase, closeDatabase, getDatabase, getConfiguredModelsDir } from './db/index.js';
import { setupTray } from './tray.js';
import { registerIpcHandlers } from './ipc.js';
import { FolderWatcherManager } from './indexer/watcher.js';
import { WorkerManager } from './workers/worker-manager.js';
import { RelayClient } from './relay-client.js';
import { getActiveLicenseStatus } from './licensing.js';
import { logger, setLoggerUserDataDir, installProcessErrorHandlers } from './logger.js';
import { toUserSafeError } from './errors.js';

installProcessErrorHandlers();

app.setName('GhostBrain');

// Register custom protocol handler safely (never crash on restricted environments)
try {
  if (process.defaultApp && process.argv.length >= 2) {
    app.setAsDefaultProtocolClient('ghostbrain', process.execPath, [resolve(process.argv[1])]);
  } else {
    app.setAsDefaultProtocolClient('ghostbrain');
  }
} catch (err) {
  console.warn('[Main] Could not register ghostbrain:// protocol handler:', err);
}

// Machine-agnostic storage initialization: Default to %APPDATA%\GhostBrain (OS appData + 'GhostBrain'),
// while respecting an explicit GHOSTBRAIN_DATA_DIR override when provided.
if (process.env.GHOSTBRAIN_DATA_DIR) {
  const customDataDir = process.env.GHOSTBRAIN_DATA_DIR;
  if (!existsSync(customDataDir)) {
    mkdirSync(customDataDir, { recursive: true });
  }
  app.setPath('userData', customDataDir);
  setLoggerUserDataDir(app.getPath('userData'));
  console.log(`[Main] Overridden userData path via GHOSTBRAIN_DATA_DIR to: ${app.getPath('userData')}`);
} else {
  const cleanUserDataDir = join(app.getPath('appData'), 'GhostBrain');
  if (!existsSync(cleanUserDataDir)) {
    mkdirSync(cleanUserDataDir, { recursive: true });
  }
  app.setPath('userData', cleanUserDataDir);
  setLoggerUserDataDir(cleanUserDataDir);
}

const QUICKSTART_GUIDE_MARKDOWN = `# Welcome to GhostBrain v0.1.2 — Your Private Local AI Workspace

GhostBrain runs **100% offline** on your PC with **zero cloud uploads** and **zero telemetry**. Local hybrid search (\`<20ms\`) combines BM25 keyword and vector search with optional local **Qwen3.5** models (\`Search Only\`, \`Mid\` 2B, \`High\` 4B, \`Max\` 9B) while keeping a guaranteed **2 GB OS RAM reserve** free for Windows.

## Navigation Overview (2 Sidebar Categories)
- **Workspace**
  - **Assistant:** Local chat with inline clickable **\`[S1]\`–\`[S4]\`** citations, **Focus Pinning** (\`This File\` vs \`All Folders\`), and 4 **Office Action Chips** (\`Summarize\`, \`Deadlines\`, \`Spot risks\`, \`Draft email\`).
  - **Knowledge & Documents:** Watched folders, document library, \`.docx\`/\`.xlsx\`/\`.pdf\`/\`.md\` viewer, and safe \`.bak\` edits.
  - **Activities:** Full persisted log of documents indexed, documents modified, searches, AI model changes, and system/device events with category filters.
- **System**
  - **AI Models:** Hardware detection and **Mid** (2B) / **High** (4B) / **Max** (9B) model downloads.
  - **Paired Devices:** **Connect My Phone** QR/code pairing, **Device Approval**, active/inactive/revoked history, and phone-captured notes.
  - **Privacy:** Live local stats, offline architecture, blind **Remote Connectivity Service** explanation, and full offline Privacy Policy.
  - **Settings:** General, Appearance (**Light / Dark / System**), **License & Plan**, and Advanced (**Force CPU-Only** toggle and **Reset Application Data**).

## 1. Knowledge & Documents
1. Open **Workspace → Knowledge & Documents** and click **Add Folder** (or drag and drop any folder from your computer).
2. GhostBrain indexes Markdown (\`.md\`), PDF (\`.pdf\`), Word (\`.docx\`), Excel (\`.xlsx\`, \`.csv\`), HTML, and source code into a local SQLite index under \`%APPDATA%\\GhostBrain\\data\\brain.sqlite\`, protected by your Windows login and full-disk encryption (such as **BitLocker**). Your license key and relay private keys are protected by Windows DPAPI (\`safeStorage\`).
3. Removing a folder from GhostBrain never deletes your original files on disk.

## 2. Chat, Citations, Focus Pinning & Activities
- Ask questions in **Workspace → Assistant**—every grounded answer includes inline clickable **\`[S1]\`–\`[S4]\`** citation badges that highlight exact passages.
- Use **Focus Pinning** to switch between **This File** (the open document) and **All Folders**, or click **Summarize**, **Deadlines**, **Spot risks**, or **Draft email**.
- Open **Workspace → Activities** anytime to inspect indexed documents, edits, searches, AI model changes, and system/device events with category filters.

## 3. Document Studio & Safe Backups
- View and edit \`.docx\`, \`.xlsx\`, \`.pdf\`, and \`.md\` files directly inside **Knowledge & Documents** with the **\`• Unsaved\`** change guard and **\`Ctrl+S\`** save shortcut.
- Every save uses atomic temporary writes and automatically creates a sibling **\`.bak\` backup** right beside your original file before edits.

## 4. Connect My Phone (\`/remote\`)
1. Open **System → Paired Devices** and start **Connect My Phone** to show a QR code and 8-character pairing code.
2. Scan the QR code or visit \`https://ghostbrain.kamalmoayed.workers.dev/remote\` and enter your code.
3. Confirm with instant **Device Approval** (revoke access anytime from **Paired Devices**).
4. Traffic uses end-to-end encryption (**X25519 + AES-256-GCM**) over the blind **Remote Connectivity Service**, which stores zero files and zero chats.
5. Use **Send Note to PC** on your phone to drop \`Quick-Note-*.md\` straight into your watched folder.

## 5. AI Models, Privacy, Settings & Licensing
- **AI Models:** Automatically detects hardware and recommends **Search Only**, **Mid** (2B), **High** (4B), or **Max** (9B) while preserving a **2 GB OS RAM** reserve.
- **Privacy:** View live local stats, the offline architecture overview, the **Remote Connectivity Service** explanation, and the full offline Privacy Policy under **System → Privacy**.
- **Plans & Offline Activation:** **Free Starter** (1 watched folder free forever), **Personal Pro**, **Cloud+**, and **Clinic Air-Gap**. Claim your key at \`https://ghostbrain.kamalmoayed.workers.dev/claim\` after purchase (or recover it with your receipt Payment ID), then activate **100% offline** in **System → Settings → License & Plan**.
`;

function resolveBrandIconPath(): string | undefined {
  const candidates = [
    process.platform === 'win32'
      ? join(mainDirectory, '../../build/icon.ico')
      : join(mainDirectory, '../../build/icon.png'),
    join(mainDirectory, '../../build/icon.png'),
    join(mainDirectory, '../../resources/icon.png'),
    join(mainDirectory, '../renderer/assets/logo.png')
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

function seedFirstRunSampleWorkspace(): void {
  if (process.env.GHOSTBRAIN_DISABLE_QUICKSTART === '1') {
    return;
  }
  try {
    const db = getDatabase();
    const alreadySeeded = db
      .prepare("SELECT value FROM schema_meta WHERE key = 'quickstart_seeded'")
      .get() as { value?: string } | undefined;
    const folderCount = db
      .prepare('SELECT COUNT(*) as count FROM watched_folders')
      .get() as { count: number };

    if (!alreadySeeded && folderCount.count === 0) {
      const welcomeDir = join(app.getPath('userData'), 'Welcome-Workspace');
      mkdirSync(welcomeDir, { recursive: true });
      const guidePath = join(welcomeDir, 'GhostBrain-Quickstart-Guide.md');
      if (!existsSync(guidePath)) {
        writeFileSync(guidePath, QUICKSTART_GUIDE_MARKDOWN, 'utf-8');
      }
      db.prepare(
        'INSERT OR IGNORE INTO watched_folders (abs_path, label, is_enabled, created_at) VALUES (?, ?, 1, ?)'
      ).run(welcomeDir, 'Welcome-Workspace', Date.now());
      db.prepare("INSERT OR REPLACE INTO schema_meta (key, value) VALUES ('quickstart_seeded', '1')").run();
      console.log(`[Main] Seeded first-run sample workspace at: ${welcomeDir}`);
    }
  } catch (err) {
    console.warn('[Main] Could not seed first-run sample workspace:', err);
  }
}

let mainWindow: BrowserWindow | null = null;
let watcherManager: FolderWatcherManager | null = null;
let isQuitting = false;
let rendererCrashCount = 0;
let rendererHealthyTimer: ReturnType<typeof setTimeout> | null = null;
const MAX_RENDERER_RECOVERIES = 3;
const RENDERER_HEALTHY_RESET_MS = 10_000;

// Configure electron-updater for Cloudflare R2 OTA updates
const autoUpdater: AppUpdater =
  (electronUpdater as any)?.autoUpdater ||
  (electronUpdater as any)?.default?.autoUpdater ||
  (electronUpdater as any);
autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = true;

function shouldAutoCheckUpdatesOnBoot(): boolean {
  try {
    const license = getActiveLicenseStatus(getDatabase());
    if (license.effectiveTier === 'CLINIC') {
      return false;
    }
    if (process.env.GHOSTBRAIN_AUTO_UPDATE === '1') {
      return true;
    }
    const row = getDatabase()
      .prepare("SELECT value FROM schema_meta WHERE key = 'auto_check_updates'")
      .get() as { value?: string } | undefined;
    // Default to false on first boot for a true zero-network offline startup
    return row?.value === 'true';
  } catch {
    return false;
  }
}

function setupAutoUpdater(): void {
  const updatesUrl =
    process.env.GHOSTBRAIN_UPDATES_URL ||
    process.env.GHOSTBRAIN_R2_UPDATES_URL ||
    'https://github.com/kmtheKing/GhostBrain/releases/latest/download';
  try {
    autoUpdater.setFeedURL({
      provider: 'generic',
      url: updatesUrl
    });
  } catch (err) {
    console.warn('[AutoUpdater] Feed URL setup notice:', err);
  }

  autoUpdater.on('update-available', (info) => {
    console.log('[AutoUpdater] Update available:', info?.version);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('update-available', info);
    }
  });

  autoUpdater.on('download-progress', (progressObj) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('update-progress', progressObj);
    }
  });

  autoUpdater.on('update-downloaded', (info) => {
    console.log('[AutoUpdater] Update downloaded:', info?.version);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('update-downloaded', info);
    }
  });

  autoUpdater.on('error', (err) => {
    console.warn('[AutoUpdater] Notice:', err?.message || err);
  });

  ipcMain.removeAllListeners('install-update');
  ipcMain.on('install-update', () => {
    autoUpdater.quitAndInstall();
  });
  ipcMain.removeHandler('install-update');
  ipcMain.handle('install-update', () => {
    try {
      autoUpdater.quitAndInstall();
      return { ok: true, data: true };
    } catch (err) {
      logger.error('ipc:install-update', err);
      return { ok: false, error: toUserSafeError(err, 'update') };
    }
  });

  ipcMain.removeAllListeners('download-update');
  ipcMain.on('download-update', () => {
    autoUpdater.downloadUpdate().catch((err) => {
      logger.warn('autoUpdater:download-update', err);
      console.warn('[AutoUpdater] Download error:', err?.message || err);
    });
  });
  ipcMain.removeHandler('download-update');
  ipcMain.handle('download-update', async () => {
    try {
      await autoUpdater.downloadUpdate();
      return { ok: true, data: true };
    } catch (err) {
      logger.error('ipc:download-update', err);
      return { ok: false, error: toUserSafeError(err, 'download') };
    }
  });

  ipcMain.removeHandler('update:check-now');
  ipcMain.handle('update:check-now', async () => {
    try {
      const result = await autoUpdater.checkForUpdates();
      return {
        ok: true,
        data: {
          version: result?.updateInfo?.version ?? null,
          releaseDate: result?.updateInfo?.releaseDate ?? null
        }
      };
    } catch (err) {
      logger.warn('ipc:update:check-now', err);
      return { ok: false, error: toUserSafeError(err, 'update') };
    }
  });
}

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

  app.on('child-process-gone', (_event, details) => {
    logger.error('app:child-process-gone', details.reason || 'Child process exited', {
      type: details.type,
      reason: details.reason,
      exitCode: details.exitCode,
      name: details.name,
      serviceName: details.serviceName
    });
    if (!isQuitting && details.reason !== 'clean-exit') {
      console.warn(`[Main] Child process gone (${details.type}): ${details.reason} (exit ${details.exitCode})`);
    }
  });

  app.whenReady().then(async () => {
    try {
      // Ensure core data and models directories exist inside userData (or custom override)
      const userDataPath = app.getPath('userData');
      setLoggerUserDataDir(userDataPath);
      const dataDir = join(userDataPath, 'data');
      const defaultModelsDir = process.env.GHOSTBRAIN_MODELS_DIR || join(userDataPath, 'models');
      mkdirSync(dataDir, { recursive: true });
      mkdirSync(defaultModelsDir, { recursive: true });
      process.env.GHOSTBRAIN_MODELS_DIR = defaultModelsDir;

      // Set app user model id for Windows notifications & NSIS installer parity
      electronApp.setAppUserModelId('com.vinhublabs.ghostbrain');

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
        const configuredModelsDir = getConfiguredModelsDir(getDatabase()) || defaultModelsDir;
        mkdirSync(configuredModelsDir, { recursive: true });
        process.env.GHOSTBRAIN_MODELS_DIR = configuredModelsDir;
        console.log(`[Main] Confirmed userData storage: ${userDataPath}`);
        console.log(`[Main] Confirmed model storage: ${configuredModelsDir}`);
        console.log('[Main] SQLite Database initialized successfully.');

        seedFirstRunSampleWorkspace();

        watcherManager = new FolderWatcherManager(getDatabase());
        await WorkerManager.getInstance().init(getDatabase());
      } catch (err) {
        console.error('[Main] Database/worker initialization failed:', err);
        app.quit();
        return;
      }

      createWindow();

      // Wire OTA auto-updater IPC listeners; true zero-network default unless opted in (never on CLINIC air-gap tier)
      setupAutoUpdater();
      if (shouldAutoCheckUpdatesOnBoot()) {
        try {
          autoUpdater.checkForUpdates().catch((err) => {
            console.warn('[AutoUpdater] Check for updates skipped or unreachable:', err?.message || err);
          });
        } catch (err) {
          console.warn('[AutoUpdater] Could not initiate update check:', err);
        }
      } else {
        console.log('[AutoUpdater] Boot update check skipped (zero-network default; use on-demand Check for Updates).');
      }

      // Start background file watchers
      if (watcherManager) {
        await watcherManager.startAll();
      }

      // Lazy Zero-Knowledge Outbound Relay Tunnel (zero outbound WebSocket traffic until a device is paired)
      try {
        const relay = RelayClient.getInstance();
        if (relay.hasActivePairedDevices()) {
          relay.start();
        } else {
          console.log('[Main] Relay kept offline on boot (0 paired devices).');
        }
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
      console.error('FATAL BOOT CRASH:', error);
    }
  });
}

function createWindow(): void {
  const preloadPath = join(mainDirectory, '../preload/index.cjs');
  if (!existsSync(preloadPath)) throw new Error(`Required preload bridge missing: ${preloadPath}`);
  try {
    session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
      callback(false);
    });
  } catch {}
  const brandIconPath = resolveBrandIconPath();
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 750,
    minWidth: 800,
    minHeight: 600,
    show: true,
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    backgroundColor: '#111412',
    ...(brandIconPath ? { icon: brandIconPath } : {}),
    webPreferences: {
      preload: preloadPath,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      devTools: true
    }
  });

  mainWindow.webContents.on('preload-error', (_event, preload, error) => {
    logger.error('renderer:preload-error', error, { preload });
    console.error('[Main] Preload failed:', preload, error);
  });
  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    logger.error('renderer:process-gone', details.reason || 'Render process exited', {
      exitCode: details.exitCode,
      reason: details.reason
    });
    if (rendererHealthyTimer) {
      clearTimeout(rendererHealthyTimer);
      rendererHealthyTimer = null;
    }
    if (isQuitting || details.reason === 'clean-exit' || !mainWindow || mainWindow.isDestroyed()) {
      return;
    }
    if (rendererCrashCount < MAX_RENDERER_RECOVERIES) {
      rendererCrashCount += 1;
      console.warn(`[Main] Renderer process gone (${details.reason}). Attempting recovery ${rendererCrashCount}/${MAX_RENDERER_RECOVERIES}...`);
      const targetWindow = mainWindow;
      const recoveryTimer = setTimeout(() => {
        if (!isQuitting && !targetWindow.isDestroyed()) {
          targetWindow.webContents.reload();
        }
      }, 500);
      if (typeof recoveryTimer.unref === 'function') recoveryTimer.unref();
    } else {
      console.error(`[Main] Renderer recovery aborted after ${MAX_RENDERER_RECOVERIES} consecutive crashes (${details.reason}).`);
    }
  });
  mainWindow.webContents.on('did-finish-load', () => {
    if (rendererHealthyTimer) clearTimeout(rendererHealthyTimer);
    rendererHealthyTimer = setTimeout(() => {
      rendererCrashCount = 0;
      rendererHealthyTimer = null;
    }, RENDERER_HEALTHY_RESET_MS);
    if (typeof rendererHealthyTimer.unref === 'function') rendererHealthyTimer.unref();
  });
  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
    logger.error('renderer:did-fail-load', `${errorDescription} (${errorCode})`, { validatedURL, errorCode });
    console.error(`[Main] Window failed to load ${validatedURL}: ${errorDescription} (${errorCode})`);
  });
  mainWindow.webContents.once('did-finish-load', async () => {
    const bridgeAvailable = await mainWindow?.webContents.executeJavaScript("typeof window.ghostbrain?.listFolders === 'function'");
    console.log('[Main] Preload bridge ready:', bridgeAvailable);
    if (!bridgeAvailable) console.error('[Main] Renderer has no functional IPC bridge.');
  });

  // Setup System Tray and wire Brand Logo Icon
  const tray = setupTray(mainWindow, watcherManager || undefined);
  const trayPngPath = join(mainDirectory, '../../build/icon.png');
  if (existsSync(trayPngPath)) {
    try {
      const brandTrayIcon = nativeImage.createFromPath(trayPngPath).resize({ width: 16, height: 16 });
      if (!brandTrayIcon.isEmpty()) {
        tray.setImage(brandTrayIcon);
      }
    } catch {}
  }

  // Register IPC
  if (watcherManager) {
    registerIpcHandlers(mainWindow, watcherManager);
  }

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show();
  });

  // Clean exit on window close
  mainWindow.on('close', () => {
    isQuitting = true;
    app.quit();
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

  // Open DevTools only in development or when explicitly requested
  if (is.dev || process.env.GHOSTBRAIN_OPEN_DEVTOOLS === '1') {
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }
}

app.on('before-quit', async () => {
  isQuitting = true;
  if (rendererHealthyTimer) {
    clearTimeout(rendererHealthyTimer);
    rendererHealthyTimer = null;
  }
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
  setTimeout(() => process.exit(0), 400).unref();
});

app.on('window-all-closed', () => {
  isQuitting = true;
  app.quit();
});
