import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';

export function getR2ModelsBaseUrl() {
  return (process.env.GHOSTBRAIN_R2_MODELS_URL || 'https://models.ghostbrain.app').replace(/\/+$/, '');
}

const DEFAULT_R2_BASE_URL = getR2ModelsBaseUrl();

/**
 * Official GhostBrain GGUF Model Catalog
 * Prioritizes Cloudflare R2 CDN (`GHOSTBRAIN_R2_MODELS_URL` || `https://models.ghostbrain.app`)
 * with automatic fallback to official HuggingFace resolve URLs.
 */
export const MODEL_CATALOG = {
  'Qwen2.5-3B-Instruct-Q4_K_M.gguf': {
    id: 'qwen2.5-3b-instruct-q4_k_m',
    name: 'Qwen2.5-3B-Instruct-Q4_K_M.gguf',
    tier: 'GPU_HIGH',
    recommendedFor: 'dGPU >= 4GB VRAM / Vulkan / Metal',
    sizeBytes: 2073998528,
    sizeFormatted: '1.93 GB',
    hfRepo: 'Qwen/Qwen2.5-3B-Instruct-GGUF',
    hfFile: 'qwen2.5-3b-instruct-q4_k_m.gguf',
    downloadUrl: `${DEFAULT_R2_BASE_URL}/Qwen/Qwen2.5-3B-Instruct-GGUF/qwen2.5-3b-instruct-q4_k_m.gguf`,
    fallbackDownloadUrl: 'https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF/resolve/main/qwen2.5-3b-instruct-q4_k_m.gguf',
    contextLength: 4096,
    quant: 'Q4_K_M',
    description: 'High-speed reasoning, coding, and instruction following with full GPU acceleration.'
  },
  'Llama-3.2-1B-Instruct-Q4_K_M.gguf': {
    id: 'llama-3.2-1b-instruct-q4_k_m',
    name: 'Llama-3.2-1B-Instruct-Q4_K_M.gguf',
    tier: 'CPU_LITE',
    recommendedFor: 'No dGPU, >= 8GB Host RAM',
    sizeBytes: 807694464,
    sizeFormatted: '0.81 GB',
    hfRepo: 'bartowski/Llama-3.2-1B-Instruct-GGUF',
    hfFile: 'Llama-3.2-1B-Instruct-Q4_K_M.gguf',
    downloadUrl: `${DEFAULT_R2_BASE_URL}/bartowski/Llama-3.2-1B-Instruct-GGUF/Llama-3.2-1B-Instruct-Q4_K_M.gguf`,
    fallbackDownloadUrl: 'https://huggingface.co/bartowski/Llama-3.2-1B-Instruct-GGUF/resolve/main/Llama-3.2-1B-Instruct-Q4_K_M.gguf',
    contextLength: 2048,
    quant: 'Q4_K_M',
    description: 'Ultra-lightweight multi-threaded CPU inference with minimal memory footprint.'
  },
  'qwen2.5-0.5b-instruct-q4_k_m.gguf': {
    id: 'qwen2.5-0.5b-instruct-q4_k_m',
    name: 'qwen2.5-0.5b-instruct-q4_k_m.gguf',
    tier: 'STANDBY_LIGHT',
    recommendedFor: 'Ultra-Fast Standby (< 1.0 GB Free RAM)',
    sizeBytes: 491444224,
    sizeFormatted: '468 MB',
    hfRepo: 'Qwen/Qwen2.5-0.5B-Instruct-GGUF',
    hfFile: 'qwen2.5-0.5b-instruct-q4_k_m.gguf',
    downloadUrl: `${DEFAULT_R2_BASE_URL}/Qwen/Qwen2.5-0.5B-Instruct-GGUF/qwen2.5-0.5b-instruct-q4_k_m.gguf`,
    fallbackDownloadUrl: 'https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf',
    contextLength: 2048,
    quant: 'Q4_K_M',
    description: 'Ultra-fast lightweight local model that runs effortlessly with minimal RAM.'
  },
  'Qwen3-0.6B-Q4_K_M.gguf': {
    id: 'qwen3-0.6b-q4_k_m',
    name: 'Qwen3-0.6B-Q4_K_M.gguf',
    tier: 'STANDBY_LIGHT',
    recommendedFor: 'Emergency Standby (< 2.0 GB Free RAM Headroom)',
    sizeBytes: 416284672,
    sizeFormatted: '397 MB',
    hfRepo: 'Qwen/Qwen3-0.6B-GGUF',
    hfFile: 'Qwen3-0.6B-Q4_K_M.gguf',
    downloadUrl: `${DEFAULT_R2_BASE_URL}/Qwen/Qwen3-0.6B-GGUF/Qwen3-0.6B-Q4_K_M.gguf`,
    fallbackDownloadUrl: 'https://huggingface.co/Qwen/Qwen3-0.6B-GGUF/resolve/main/Qwen3-0.6B-Q4_K_M.gguf',
    contextLength: 1024,
    quant: 'Q4_K_M',
    description: 'Emergency lightweight standby model that preserves 2GB OS RAM headroom under heavy memory pressure.'
  },
  'nomic-ai/nomic-embed-text-v1.5': {
    id: 'nomic-embed-text-v1.5',
    name: 'nomic-ai/nomic-embed-text-v1.5',
    tier: 'UNIVERSAL_EMBEDDER',
    recommendedFor: 'Auto-initialized on first folder index',
    sizeBytes: 275000000,
    sizeFormatted: '275 MB',
    hfRepo: 'nomic-ai/nomic-embed-text-v1.5',
    quant: 'quantized ONNX (256-dim Matryoshka BLOBs)',
    description: 'Universal document-to-vector embedding engine with Matryoshka dimension truncation.'
  }
};

/** Active in-flight download abort controllers keyed by model name */
const activeDownloads = new Map();

/**
 * Resolve target models directory path
 */
export function getDefaultModelsDir() {
  if (process.env.GHOSTBRAIN_MODELS_DIR) return path.resolve(process.env.GHOSTBRAIN_MODELS_DIR);
  if (process.env.GHOSTBRAIN_DATA_DIR) return path.join(path.resolve(process.env.GHOSTBRAIN_DATA_DIR), 'models');
  try {
    const electron = require('electron');
    if (electron?.app?.getPath) {
      return path.join(electron.app.getPath('userData'), 'models');
    }
  } catch {}
  return path.join(os.homedir(), '.ghostbrain', 'models');
}

/**
 * Return model catalog decorated with installation and file system status
 */
export function getModelCatalog(modelsDir = getDefaultModelsDir(), currentTier = 'CPU_LITE', options = {}) {
  if (!fs.existsSync(modelsDir)) {
    try {
      fs.mkdirSync(modelsDir, { recursive: true });
    } catch {}
  }

  const minSizeBytes = options.minSizeBytes ?? 100_000_000;

  return Object.values(MODEL_CATALOG).map((entry) => {
    const filePath = path.join(modelsDir, entry.name);
    const partPath = path.join(modelsDir, entry.name + '.part');
    let installedSizeBytes = 0;
    let isInstalled = false;

    if (fs.existsSync(filePath)) {
      try {
        installedSizeBytes = fs.statSync(filePath).size;
        isInstalled = installedSizeBytes > minSizeBytes;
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
      (currentTier === 'GPU_HIGH' && entry.name.includes('Qwen2.5')) ||
      ((currentTier === 'CPU_LITE' || currentTier === 'SEARCH_ONLY') && entry.name.includes('Llama')) ||
      (currentTier === 'STANDBY_LIGHT' && entry.name.includes('Qwen3-0.6B'));

    return {
      ...entry,
      isInstalled,
      installedPath: isInstalled ? filePath : undefined,
      installedSizeBytes,
      hasPartial,
      partialSizeBytes,
      isRecommended,
      isStandby: entry.tier === 'STANDBY_LIGHT',
      isDownloading: activeDownloads.has(entry.name)
    };
  });
}

export function getModelsDirectory() {
  return getDefaultModelsDir();
}

/**
 * Returns the recommended catalog entry for a given hardware tier
 */
export function getRecommendedModelForTier(tier = 'CPU_LITE') {
  if (tier === 'GPU_HIGH') {
    return MODEL_CATALOG['Qwen2.5-3B-Instruct-Q4_K_M.gguf'];
  }
  if (tier === 'STANDBY_LIGHT') {
    return MODEL_CATALOG['Qwen3-0.6B-Q4_K_M.gguf'];
  }
  if (tier === 'SEARCH_ONLY') {
    return null;
  }
  return MODEL_CATALOG['Llama-3.2-1B-Instruct-Q4_K_M.gguf'];
}

export function getStandbyModel() {
  return MODEL_CATALOG['Qwen3-0.6B-Q4_K_M.gguf'];
}

export const getRecommendedModel = getRecommendedModelForTier;

/**
 * Download a GGUF model from HuggingFace to userData/models/*.part with chunked progress
 * and atomic rename on completion.
 */
export async function downloadModel(modelName, onProgress, options = {}) {
  const entry = MODEL_CATALOG[modelName];
  if (!entry) {
    throw new Error(`Model ${modelName} is not present in official GhostBrain catalog.`);
  }

  if (!entry.downloadUrl) throw new Error(`No downloadable GGUF asset is configured for ${modelName}`);
  const modelsDir = options.modelsDir || getDefaultModelsDir();
  if (!fs.existsSync(modelsDir)) {
    fs.mkdirSync(modelsDir, { recursive: true });
  }

  const finalPath = path.join(modelsDir, entry.name);
  const partPath = path.join(modelsDir, entry.name + '.part');

  // Cancel any existing in-flight download for this model
  if (activeDownloads.has(modelName)) {
    try {
      activeDownloads.get(modelName).abort();
    } catch {}
    activeDownloads.delete(modelName);
  }

  const presentBytes = fs.existsSync(partPath) ? fs.statSync(partPath).size : 0;
  const capacity = fs.statfsSync(modelsDir);
  const availableBytes = Number(capacity.bavail) * Number(capacity.bsize);
  const requiredBytes = Math.max(0, entry.sizeBytes - presentBytes) + 64 * 1024 * 1024;
  if (availableBytes < requiredBytes) throw new Error(`Insufficient disk space in ${modelsDir}: ${availableBytes} bytes free, ${requiredBytes} bytes required`);
  const controller = new AbortController();
  activeDownloads.set(modelName, controller);

  if (onProgress) {
    onProgress({
      status: 'starting',
      modelName,
      percent: 0,
      downloadedMB: 0,
      totalMB: Math.round(entry.sizeBytes / (1024 * 1024)),
      speedMBps: 0,
      downloadedBytes: 0,
      totalBytes: entry.sizeBytes
    });
  }

  let existingBytes = 0;
  if (fs.existsSync(partPath)) {
    try {
      existingBytes = fs.statSync(partPath).size;
    } catch {
      existingBytes = 0;
    }
  }

  const headers = {};
  if (existingBytes > 0) {
    headers['Range'] = `bytes=${existingBytes}-`;
  }

  try {
    const r2Base = getR2ModelsBaseUrl();
    const candidateUrls = [
      entry.hfRepo && entry.hfFile ? `${r2Base}/${entry.hfRepo}/${entry.hfFile}` : null,
      `${r2Base}/${entry.name}`,
      entry.downloadUrl,
      entry.fallbackDownloadUrl
    ].filter((u, idx, arr) => Boolean(u) && arr.indexOf(u) === idx);

    let res = null;
    let lastHttpError = null;
    for (const candidateUrl of candidateUrls) {
      try {
        const candidateRes = await fetch(candidateUrl, {
          headers,
          redirect: 'follow',
          signal: controller.signal
        });
        if (candidateRes.status === 416) {
          existingBytes = 0;
          try {
            fs.unlinkSync(partPath);
          } catch {}
          return await downloadModel(modelName, onProgress, { ...options, modelsDir });
        }
        if (candidateRes.ok || candidateRes.status === 206) {
          res = candidateRes;
          break;
        }
        lastHttpError = `HTTP ${candidateRes.status} ${candidateRes.statusText} (${candidateUrl})`;
      } catch (fetchErr) {
        if (controller.signal.aborted) throw fetchErr;
        lastHttpError = `${fetchErr.message || String(fetchErr)} (${candidateUrl})`;
      }
    }

    if (!res) {
      throw new Error(`Failed to download ${modelName} from R2 CDN or HuggingFace fallback (${lastHttpError || 'unreachable'})`);
    }

    const isPartial = res.status === 206;
    let totalBytes = entry.sizeBytes;
    const contentLength = res.headers.get('content-length');
    const contentRange = res.headers.get('content-range');

    if (contentRange) {
      const match = contentRange.match(/\/(\d+)$/);
      if (match && match[1]) {
        totalBytes = parseInt(match[1], 10);
      }
    } else if (contentLength) {
      const len = parseInt(contentLength, 10);
      totalBytes = isPartial ? existingBytes + len : len;
    }

    let downloadedBytes = isPartial ? existingBytes : 0;
    const fileHandle = await fs.promises.open(partPath, isPartial ? 'a' : 'w');

    let lastProgressTime = Date.now();
    let bytesInWindow = 0;
    let speedMBps = 0;

    if (!res.body) {
      await fileHandle.close();
      throw new Error('Download response body is empty');
    }

    const reader = res.body.getReader();

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        await fileHandle.writeFile(value);
        downloadedBytes += value.length;
        bytesInWindow += value.length;

        const now = Date.now();
        const elapsedWindow = (now - lastProgressTime) / 1000;
        if (elapsedWindow >= 0.25) {
          speedMBps = parseFloat(((bytesInWindow / (1024 * 1024)) / elapsedWindow).toFixed(2));
          bytesInWindow = 0;
          lastProgressTime = now;

          const percent = Math.min(99, Math.floor((downloadedBytes / Math.max(1, totalBytes)) * 100));
          const downloadedMB = Math.round(downloadedBytes / (1024 * 1024));
          const totalMB = Math.round(totalBytes / (1024 * 1024));

          if (onProgress) {
            onProgress({
              modelName,
              percent,
              downloadedMB,
              totalMB,
              speedMBps,
              downloadedBytes,
              totalBytes
            });
          }
        }
      }

      await fileHandle.sync();
    } finally {
      await reader.cancel();
      await fileHandle.close();
    }
    const completedBytes = fs.statSync(partPath).size;
    if (completedBytes !== totalBytes) throw new Error(`Incomplete download: ${completedBytes} bytes persisted, expected ${totalBytes}`);
    const header = Buffer.alloc(4);
    const handle = fs.openSync(partPath, 'r');
    try { fs.readSync(handle, header, 0, 4, 0); } finally { fs.closeSync(handle); }
    if (header.toString('ascii') !== 'GGUF') throw new Error('Downloaded file has no GGUF header');

    // Compute and verify SHA-256 digest
    if (onProgress) {
      onProgress({
        status: 'verifying',
        modelName,
        percent: 99,
        downloadedMB: Math.round(totalBytes / (1024 * 1024)),
        totalMB: Math.round(totalBytes / (1024 * 1024)),
        speedMBps: 0,
        downloadedBytes: totalBytes,
        totalBytes
      });
    }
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
      throw new Error(`SHA-256 checksum mismatch for ${modelName}: expected ${expectedSha256}, got ${computedSha256}`);
    }

    if (fs.existsSync(finalPath)) {
      try {
        fs.unlinkSync(finalPath);
      } catch {}
    }
    fs.renameSync(partPath, finalPath);

    activeDownloads.delete(modelName);

    if (onProgress) {
      onProgress({
        modelName,
        percent: 100,
        downloadedMB: Math.round(totalBytes / (1024 * 1024)),
        totalMB: Math.round(totalBytes / (1024 * 1024)),
        speedMBps: 0,
        downloadedBytes: totalBytes,
        totalBytes
      });
    }

    return {
      success: true,
      modelName,
      path: finalPath,
      sizeBytes: totalBytes,
      sha256: computedSha256
    };
  } catch (err) {
    activeDownloads.delete(modelName);
    if (controller.signal.aborted) {
      return {
        success: false,
        canceled: true,
        modelName,
        error: 'Download was canceled by user.'
      };
    }
    throw err;
  }
}

/**
 * Cancel an ongoing download
 */
export function cancelDownload(modelName) {
  if (activeDownloads.has(modelName)) {
    try {
      activeDownloads.get(modelName).abort();
    } catch {}
    activeDownloads.delete(modelName);
    return true;
  }
  return false;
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

  if (!MODEL_CATALOG[resolvedFilename]) return { success: false, modelName: modelNameOrId, freedBytes: 0 };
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
      // Non-blocking fallback for transient Windows file handle locks: rename & deferred async unlink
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
