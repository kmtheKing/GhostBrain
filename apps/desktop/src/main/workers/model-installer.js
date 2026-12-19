import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import { AppOperationalError } from '../errors.js';

export const DEFAULT_USER_AGENT = 'GhostBrain-Desktop/0.1.2 (Local-AI-Model-Updater)';
export const MAX_REDIRECT_HOPS = 10;
export const DEFAULT_MIN_VALID_GGUF_BYTES = 100 * 1024 * 1024;
export const DEFAULT_DISK_HEADROOM_BYTES = 128 * 1024 * 1024;
export const PROGRESS_THROTTLE_MS = 200;

export function getR2ModelsBaseUrl() {
  return (process.env.GHOSTBRAIN_R2_MODELS_URL || '').replace(/\/+$/, '');
}

/**
 * Official GhostBrain v1.0 GGUF Model Catalog
 * Uses direct verified Hugging Face /resolve/main/ URLs for Qwen3.5 (natively supported
 * by the bundled node-llama-cpp 3.22.2 / llama.v0.7.0.dll runtime).
 * Zero Cloudflare R2 dependency required.
 */
export const MODEL_CATALOG = {
  'Qwen3.5-2B-Q4_K_M.gguf': {
    id: 'qwen3.5-2b-q4_k_m',
    name: 'Qwen3.5-2B-Q4_K_M.gguf',
    displayName: 'Mid — Qwen3.5 2B',
    intelligenceTier: 'MID',
    tier: 'CPU_LITE',
    tierLabel: 'Mid',
    minRamGB: 8,
    recommendedFor: '8 GB RAM CPU-only laptops',
    sizeBytes: 1280835840,
    sizeFormatted: '1.19 GB',
    hfRepo: 'unsloth/Qwen3.5-2B-GGUF',
    hfFile: 'Qwen3.5-2B-Q4_K_M.gguf',
    downloadUrl: 'https://huggingface.co/unsloth/Qwen3.5-2B-GGUF/resolve/main/Qwen3.5-2B-Q4_K_M.gguf',
    contextLength: 4096,
    quant: 'Q4_K_M',
    description: 'Fast, lightweight local answers designed to run smoothly on standard 8 GB office laptops.'
  },
  'Qwen3.5-4B-Q4_K_M.gguf': {
    id: 'qwen3.5-4b-q4_k_m',
    name: 'Qwen3.5-4B-Q4_K_M.gguf',
    displayName: 'High — Qwen3.5 4B',
    intelligenceTier: 'HIGH',
    tier: 'GPU_HIGH',
    tierLabel: 'High',
    minRamGB: 16,
    recommendedFor: '16 GB RAM CPU-only PCs or >= 4 GB GPU VRAM',
    sizeBytes: 2740937888,
    sizeFormatted: '2.55 GB',
    hfRepo: 'unsloth/Qwen3.5-4B-GGUF',
    hfFile: 'Qwen3.5-4B-Q4_K_M.gguf',
    downloadUrl: 'https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/main/Qwen3.5-4B-Q4_K_M.gguf',
    contextLength: 4096,
    quant: 'Q4_K_M',
    description: 'Balanced accuracy and speed for multi-document analysis and detailed citations.'
  },
  'Qwen3.5-9B-Q4_K_M.gguf': {
    id: 'qwen3.5-9b-q4_k_m',
    name: 'Qwen3.5-9B-Q4_K_M.gguf',
    displayName: 'Max — Qwen3.5 9B',
    intelligenceTier: 'MAX',
    tier: 'GPU_HIGH',
    tierLabel: 'Max',
    minRamGB: 24,
    recommendedFor: '>= 24 GB RAM or >= 8 GB dedicated GPU VRAM',
    sizeBytes: 5680522464,
    sizeFormatted: '5.29 GB',
    hfRepo: 'unsloth/Qwen3.5-9B-GGUF',
    hfFile: 'Qwen3.5-9B-Q4_K_M.gguf',
    downloadUrl: 'https://huggingface.co/unsloth/Qwen3.5-9B-GGUF/resolve/main/Qwen3.5-9B-Q4_K_M.gguf',
    contextLength: 8192,
    quant: 'Q4_K_M',
    description: 'Highest local reasoning depth for complex contracts, long reports, and workstations.'
  }
};

/** Active in-flight download abort controllers keyed by model name */
const activeDownloads = new Map();

/**
 * ESM-safe resolution for the models directory (never calls require('electron')).
 */
export function getDefaultModelsDir(explicitUserDataDir) {
  if (process.env.GHOSTBRAIN_MODELS_DIR) return path.resolve(process.env.GHOSTBRAIN_MODELS_DIR);
  if (explicitUserDataDir) return path.join(path.resolve(explicitUserDataDir), 'models');
  if (process.env.GHOSTBRAIN_DATA_DIR) return path.join(path.resolve(process.env.GHOSTBRAIN_DATA_DIR), 'models');
  return path.join(os.homedir(), '.ghostbrain', 'models');
}

export function getModelsDirectory(explicitUserDataDir) {
  return getDefaultModelsDir(explicitUserDataDir);
}

/**
 * Validates that a file starts with the GGUF magic header ('GGUF' + version 2 or 3).
 */
export function hasValidGgufHeader(filePath) {
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    const header = Buffer.alloc(8);
    const bytesRead = fs.readSync(fd, header, 0, 8, 0);
    if (bytesRead < 8) return false;
    const magic = header.subarray(0, 4).toString('ascii');
    if (magic !== 'GGUF') return false;
    const version = header.readUInt32LE(4);
    return version === 2 || version === 3;
  } catch {
    return false;
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {}
    }
  }
}

export function normalizeTierKey(tier = 'MID') {
  const upper = String(tier || '').toUpperCase();
  if (upper === 'MAX') return 'MAX';
  if (upper === 'HIGH' || upper === 'GPU_HIGH') return 'HIGH';
  if (upper === 'SEARCH_ONLY') return 'SEARCH_ONLY';
  return 'MID';
}

/**
 * Returns the recommended catalog entry for a given hardware tier or intelligence tier.
 */
export function getRecommendedModelForTier(tier = 'MID') {
  const normalized = normalizeTierKey(tier);
  if (normalized === 'SEARCH_ONLY') return null;
  if (normalized === 'MAX') return MODEL_CATALOG['Qwen3.5-9B-Q4_K_M.gguf'];
  if (normalized === 'HIGH') return MODEL_CATALOG['Qwen3.5-4B-Q4_K_M.gguf'];
  return MODEL_CATALOG['Qwen3.5-2B-Q4_K_M.gguf'];
}

export const getRecommendedModel = getRecommendedModelForTier;

/**
 * Return model catalog decorated with installation and file system status
 */
export function getModelCatalog(modelsDir = getDefaultModelsDir(), currentTier = 'MID', options = {}) {
  if (!fs.existsSync(modelsDir)) {
    try {
      fs.mkdirSync(modelsDir, { recursive: true });
    } catch {}
  }

  const minSizeBytes = options.minSizeBytes ?? DEFAULT_MIN_VALID_GGUF_BYTES;
  const recommendedKey = normalizeTierKey(currentTier);

  return Object.values(MODEL_CATALOG).map((entry) => {
    const filePath = path.join(modelsDir, entry.name);
    const partPath = path.join(modelsDir, entry.name + '.part');
    let installedSizeBytes = 0;
    let isInstalled = false;

    if (fs.existsSync(filePath)) {
      try {
        installedSizeBytes = fs.statSync(filePath).size;
        isInstalled =
          installedSizeBytes >= minSizeBytes &&
          (options.skipHeaderCheck ? true : hasValidGgufHeader(filePath));
      } catch {
        isInstalled = false;
      }
    }

    let hasPartial = false;
    let partialSizeBytes = 0;
    if (!isInstalled && fs.existsSync(partPath)) {
      try {
        partialSizeBytes = fs.statSync(partPath).size;
        hasPartial = partialSizeBytes > 0;
      } catch {}
    }

    const isRecommended =
      recommendedKey === 'SEARCH_ONLY'
        ? entry.intelligenceTier === 'MID'
        : entry.intelligenceTier === recommendedKey;

    return {
      ...entry,
      isInstalled,
      installedPath: isInstalled ? filePath : undefined,
      installedSizeBytes,
      hasPartial,
      partialSizeBytes,
      isRecommended,
      isStandby: false,
      isDownloading: activeDownloads.has(entry.name)
    };
  });
}

/**
 * Explicitly follows HTTP 301/302/303/307/308 redirects (Hugging Face -> Xet/CDN)
 * while preserving User-Agent and Range headers across hosts.
 */
export async function fetchFollowingRedirects(
  url,
  { headers = {}, signal, maxRedirects = MAX_REDIRECT_HOPS, method = 'GET' } = {}
) {
  let currentUrl = url;
  const requestHeaders = {
    'User-Agent': DEFAULT_USER_AGENT,
    ...headers
  };

  for (let hop = 0; hop <= maxRedirects; hop++) {
    let response;
    try {
      response = await fetch(currentUrl, {
        method,
        headers: requestHeaders,
        redirect: 'manual',
        signal
      });
    } catch (err) {
      if (signal?.aborted) throw err;
      throw new AppOperationalError(
        'MODEL_DOWNLOAD_NETWORK',
        `Network error requesting ${currentUrl}: ${err?.message || String(err)}`,
        { url: currentUrl, hop },
        err
      );
    }

    const isRedirect =
      response.status === 301 ||
      response.status === 302 ||
      response.status === 303 ||
      response.status === 307 ||
      response.status === 308;

    if (!isRedirect) {
      return { response, finalUrl: currentUrl, hops: hop };
    }

    const location = response.headers.get('location');
    try {
      await response.body?.cancel();
    } catch {}

    if (!location) {
      throw new AppOperationalError(
        'MODEL_DOWNLOAD_NETWORK',
        `Redirect HTTP ${response.status} missing Location header from ${currentUrl}`,
        { url: currentUrl, status: response.status, hop }
      );
    }

    currentUrl = new URL(location, currentUrl).toString();
  }

  throw new AppOperationalError(
    'MODEL_DOWNLOAD_NETWORK',
    `Exceeded maximum redirect hops (${maxRedirects}) for ${url}`,
    { url, maxRedirects }
  );
}

/**
 * Download a GGUF model directly from Hugging Face to userData/models/*.part
 * with redirect handling, disk space check, HTTP Range resume, pause/cancel,
 * throttled speed/ETA progress, GGUF header validation, and atomic rename.
 */
export async function downloadModel(modelName, onProgress, options = {}) {
  const entry = MODEL_CATALOG[modelName];
  if (!entry) {
    throw new AppOperationalError('UNKNOWN_ERROR', `Unknown model in catalog: ${modelName}`);
  }

  const targetUrl = options.urlOverride || entry.downloadUrl;
  if (!targetUrl) {
    throw new AppOperationalError('MODEL_DOWNLOAD_NETWORK', `No download URL configured for ${modelName}`);
  }

  const modelsDir = options.modelsDir || getDefaultModelsDir();
  if (!fs.existsSync(modelsDir)) {
    fs.mkdirSync(modelsDir, { recursive: true });
  }

  const finalPath = path.join(modelsDir, entry.name);
  const partPath = path.join(modelsDir, entry.name + '.part');
  const minValidBytes = options.minValidBytes ?? DEFAULT_MIN_VALID_GGUF_BYTES;
  const expectedCatalogBytes = options.urlOverride ? (options.expectedSizeBytes ?? 0) : entry.sizeBytes;
  const diskHeadroomBytes = options.diskHeadroomBytes ?? DEFAULT_DISK_HEADROOM_BYTES;

  // Cancel any existing in-flight download for this model
  if (activeDownloads.has(modelName)) {
    try {
      activeDownloads.get(modelName).abort();
    } catch {}
    activeDownloads.delete(modelName);
  }

  // Pre-check free disk space
  let existingBytes = 0;
  if (fs.existsSync(partPath)) {
    try {
      existingBytes = fs.statSync(partPath).size;
    } catch {
      existingBytes = 0;
    }
  }

  if (typeof fs.statfsSync === 'function' && expectedCatalogBytes > 0) {
    try {
      const capacity = fs.statfsSync(modelsDir);
      const availableBytes = Number(capacity.bavail) * Number(capacity.bsize);
      const requiredBytes = Math.max(0, expectedCatalogBytes - existingBytes) + diskHeadroomBytes;
      if (availableBytes > 0 && availableBytes < requiredBytes) {
        throw new AppOperationalError(
          'MODEL_DOWNLOAD_DISK_SPACE',
          `Insufficient disk space in ${modelsDir}: ${availableBytes} bytes free, ${requiredBytes} bytes required`,
          { availableBytes, requiredBytes }
        );
      }
    } catch (err) {
      if (err instanceof AppOperationalError) throw err;
    }
  }

  const controller = new AbortController();
  activeDownloads.set(modelName, controller);

  const emitProgress = (payload) => {
    if (!onProgress) return;
    const totalBytes = payload.totalBytes ?? expectedCatalogBytes;
    const bytesDownloaded = payload.bytesDownloaded ?? payload.downloadedBytes ?? 0;
    const speedBps = payload.speedBps ?? 0;
    const remainingBytes = Math.max(0, totalBytes - bytesDownloaded);
    const etaSeconds =
      payload.etaSeconds !== undefined
        ? payload.etaSeconds
        : speedBps > 0 && totalBytes > 0
        ? Math.max(0, Math.round(remainingBytes / speedBps))
        : null;

    onProgress({
      status: payload.status || 'downloading',
      modelName,
      bytesDownloaded,
      downloadedBytes: bytesDownloaded,
      totalBytes,
      percent:
        payload.percent !== undefined
          ? payload.percent
          : totalBytes > 0
          ? Math.min(99, Math.floor((bytesDownloaded / totalBytes) * 100))
          : 0,
      speedBps,
      speedMBps: parseFloat((speedBps / (1024 * 1024)).toFixed(2)),
      etaSeconds,
      downloadedMB: Math.round(bytesDownloaded / (1024 * 1024)),
      totalMB: Math.round(totalBytes / (1024 * 1024))
    });
  };

  emitProgress({
    status: 'starting',
    bytesDownloaded: existingBytes,
    totalBytes: expectedCatalogBytes,
    percent: expectedCatalogBytes > 0 ? Math.min(99, Math.floor((existingBytes / expectedCatalogBytes) * 100)) : 0,
    speedBps: 0,
    etaSeconds: null
  });

  try {
    let attemptBytes = existingBytes;
    let res = null;
    let isPartial = false;

    for (let retry = 0; retry < 2; retry++) {
      const headers = attemptBytes > 0 ? { Range: `bytes=${attemptBytes}-` } : {};
      const { response } = await fetchFollowingRedirects(targetUrl, {
        headers,
        signal: controller.signal
      });

      if (response.status === 416 && attemptBytes > 0) {
        try {
          await response.body?.cancel();
        } catch {}
        // If existing .part is already valid and complete, skip redownload; otherwise restart cleanly
        if (fs.existsSync(partPath) && hasValidGgufHeader(partPath)) {
          const sz = fs.statSync(partPath).size;
          if (sz >= minValidBytes && (expectedCatalogBytes === 0 || sz === expectedCatalogBytes)) {
            if (fs.existsSync(finalPath)) {
              try {
                fs.unlinkSync(finalPath);
              } catch {}
            }
            fs.renameSync(partPath, finalPath);
            activeDownloads.delete(modelName);
            emitProgress({ status: 'completed', bytesDownloaded: sz, totalBytes: sz, percent: 100, speedBps: 0, etaSeconds: 0 });
            return { success: true, modelName, path: finalPath, sizeBytes: sz };
          }
        }
        try {
          fs.unlinkSync(partPath);
        } catch {}
        attemptBytes = 0;
        continue;
      }

      if (!response.ok && response.status !== 206) {
        try {
          await response.body?.cancel();
        } catch {}
        throw new AppOperationalError(
          'MODEL_DOWNLOAD_NETWORK',
          `Model server returned HTTP ${response.status} ${response.statusText} for ${targetUrl}`,
          { status: response.status, url: targetUrl }
        );
      }

      res = response;
      isPartial = response.status === 206 && attemptBytes > 0;
      break;
    }

    if (!res) {
      throw new AppOperationalError('MODEL_DOWNLOAD_NETWORK', `Unable to obtain download stream for ${modelName}`);
    }

    let totalBytes = expectedCatalogBytes;
    const contentLength = res.headers.get('content-length');
    const contentRange = res.headers.get('content-range');
    if (contentRange) {
      const match = contentRange.match(/\/(\d+)$/);
      if (match && match[1]) {
        totalBytes = parseInt(match[1], 10);
      }
    } else if (contentLength) {
      const len = parseInt(contentLength, 10);
      totalBytes = isPartial ? attemptBytes + len : len;
    }

    if (!res.body) {
      throw new AppOperationalError('MODEL_DOWNLOAD_NETWORK', 'Download response body is empty');
    }

    let downloadedBytes = isPartial ? attemptBytes : 0;
    const fileHandle = await fs.promises.open(partPath, isPartial ? 'a' : 'w');
    const reader = res.body.getReader();

    let lastProgressTime = Date.now();
    let bytesInWindow = 0;
    let currentSpeedBps = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        if (value && value.byteLength > 0) {
          await fileHandle.write(value, 0, value.byteLength);
          downloadedBytes += value.byteLength;
          bytesInWindow += value.byteLength;
        }

        const now = Date.now();
        const elapsedMs = now - lastProgressTime;
        if (elapsedMs >= PROGRESS_THROTTLE_MS) {
          currentSpeedBps = Math.round(bytesInWindow / (elapsedMs / 1000));
          bytesInWindow = 0;
          lastProgressTime = now;

          emitProgress({
            status: 'downloading',
            bytesDownloaded: downloadedBytes,
            totalBytes,
            speedBps: currentSpeedBps
          });
        }
      }

      await fileHandle.sync();
    } finally {
      try {
        await reader.cancel();
      } catch {}
      try {
        await fileHandle.close();
      } catch {}
    }

    const completedBytes = fs.statSync(partPath).size;
    if (completedBytes < minValidBytes || (totalBytes > 0 && completedBytes !== totalBytes)) {
      try {
        fs.unlinkSync(partPath);
      } catch {}
      throw new AppOperationalError(
        'MODEL_DOWNLOAD_CORRUPT',
        `Incomplete download: ${completedBytes} bytes persisted, expected ${totalBytes}, min ${minValidBytes}`,
        { completedBytes, totalBytes, minValidBytes }
      );
    }

    if (!hasValidGgufHeader(partPath)) {
      try {
        fs.unlinkSync(partPath);
      } catch {}
      throw new AppOperationalError('MODEL_DOWNLOAD_CORRUPT', `Downloaded file ${modelName} failed GGUF header check`);
    }

    emitProgress({
      status: 'verifying',
      bytesDownloaded: completedBytes,
      totalBytes: completedBytes,
      percent: 99,
      speedBps: 0,
      etaSeconds: 0
    });

    const hash = crypto.createHash('sha256');
    await new Promise((resolve, reject) => {
      const stream = fs.createReadStream(partPath);
      stream.on('data', (chunk) => hash.update(chunk));
      stream.on('end', resolve);
      stream.on('error', reject);
    });
    const computedSha256 = hash.digest('hex').toLowerCase();
    const expectedSha256 = (options.expectedSha256 || entry.sha256 || '').toLowerCase();
    if (expectedSha256 && computedSha256 !== expectedSha256) {
      try {
        fs.unlinkSync(partPath);
      } catch {}
      throw new AppOperationalError(
        'MODEL_DOWNLOAD_CORRUPT',
        `SHA-256 checksum mismatch for ${modelName}: expected ${expectedSha256}, got ${computedSha256}`
      );
    }

    if (fs.existsSync(finalPath)) {
      try {
        fs.unlinkSync(finalPath);
      } catch {}
    }
    fs.renameSync(partPath, finalPath);
    activeDownloads.delete(modelName);

    emitProgress({
      status: 'completed',
      bytesDownloaded: completedBytes,
      totalBytes: completedBytes,
      percent: 100,
      speedBps: 0,
      etaSeconds: 0
    });

    return {
      success: true,
      modelName,
      path: finalPath,
      sizeBytes: completedBytes,
      sha256: computedSha256
    };
  } catch (err) {
    activeDownloads.delete(modelName);
    if (controller.signal.aborted) {
      return {
        success: false,
        canceled: true,
        modelName,
        error: 'Download paused by user.'
      };
    }
    if (err instanceof AppOperationalError) {
      throw err;
    }
    if (err && err.code === 'ENOSPC') {
      throw new AppOperationalError('MODEL_DOWNLOAD_DISK_SPACE', err.message, undefined, err);
    }
    throw new AppOperationalError('MODEL_DOWNLOAD_NETWORK', err?.message || String(err), undefined, err);
  }
}

/**
 * Pause/cancel an ongoing download. Keeps the .part file intact by default so the user can resume later.
 */
export function cancelDownload(modelName, options = {}) {
  const controller = activeDownloads.get(modelName);
  let aborted = false;
  if (controller) {
    try {
      controller.abort();
      aborted = true;
    } catch {}
    activeDownloads.delete(modelName);
  }
  if (options.deletePartial) {
    const modelsDir = options.modelsDir || getDefaultModelsDir();
    const partPath = path.join(modelsDir, modelName + '.part');
    if (fs.existsSync(partPath)) {
      try {
        fs.unlinkSync(partPath);
      } catch {}
    }
  }
  return aborted;
}

export function deleteModel(modelNameOrId, modelsDir = getDefaultModelsDir()) {
  let resolvedFilename = modelNameOrId;
  if (!MODEL_CATALOG[resolvedFilename]) {
    const entry = Object.values(MODEL_CATALOG).find(
      (m) => m.id === modelNameOrId || m.name === modelNameOrId
    );
    if (entry) {
      resolvedFilename = entry.name;
    }
  }

  if (!MODEL_CATALOG[resolvedFilename]) {
    return { success: false, modelName: modelNameOrId, freedBytes: 0 };
  }
  cancelDownload(resolvedFilename);

  const targetPath = path.join(modelsDir, resolvedFilename);
  const partPath = path.join(modelsDir, resolvedFilename + '.part');
  if (!fs.existsSync(targetPath) && !fs.existsSync(partPath)) {
    return {
      success: true,
      modelName: resolvedFilename,
      freedBytes: 0,
      alreadyRemoved: true
    };
  }

  let freedBytes = 0;
  let fileExisted = false;

  const scheduleDeferredUnlink = (lockedPath, remaining = 5) => {
    setTimeout(() => {
      if (!fs.existsSync(lockedPath)) return;
      try {
        fs.unlinkSync(lockedPath);
      } catch {
        if (remaining > 1) scheduleDeferredUnlink(lockedPath, remaining - 1);
      }
    }, 80).unref?.();
  };

  const unlinkWithRetry = (filePath) => {
    if (!fs.existsSync(filePath)) return true;
    try {
      fs.unlinkSync(filePath);
      return true;
    } catch (err) {
      try {
        const tombstonePath = `${filePath}.deleting.${Date.now()}`;
        fs.renameSync(filePath, tombstonePath);
        scheduleDeferredUnlink(tombstonePath, 5);
        return true;
      } catch {
        scheduleDeferredUnlink(filePath, 5);
        console.warn(`[ModelInstaller] Deferred delete scheduled for ${filePath}:`, err.message);
        return false;
      }
    }
  };

  if (fs.existsSync(targetPath)) {
    try {
      const sz = fs.statSync(targetPath).size;
      if (unlinkWithRetry(targetPath)) {
        fileExisted = true;
        freedBytes += sz;
      }
    } catch (err) {
      console.warn(`[ModelInstaller] Failed to delete ${targetPath}:`, err.message);
    }
  }

  if (fs.existsSync(partPath)) {
    try {
      const sz = fs.statSync(partPath).size;
      if (unlinkWithRetry(partPath)) {
        fileExisted = true;
        freedBytes += sz;
      }
    } catch {}
  }

  return {
    success: fileExisted,
    modelName: resolvedFilename,
    freedBytes
  };
}
