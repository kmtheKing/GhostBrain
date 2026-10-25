import fs from 'fs';
import path from 'path';
import os from 'os';

/**
 * Official GhostBrain HuggingFace GGUF Model Catalog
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
    downloadUrl: 'https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF/resolve/main/qwen2.5-3b-instruct-q4_k_m.gguf',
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
    downloadUrl: 'https://huggingface.co/bartowski/Llama-3.2-1B-Instruct-GGUF/resolve/main/Llama-3.2-1B-Instruct-Q4_K_M.gguf',
    contextLength: 2048,
    quant: 'Q4_K_M',
    description: 'Ultra-lightweight multi-threaded CPU inference with minimal memory footprint.'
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
      (currentTier === 'GPU_HIGH' && entry.name.includes('Qwen')) ||
      ((currentTier === 'CPU_LITE' || currentTier === 'SEARCH_ONLY') && entry.name.includes('Llama'));

    return {
      ...entry,
      isInstalled,
      installedPath: isInstalled ? filePath : undefined,
      installedSizeBytes,
      hasPartial,
      partialSizeBytes,
      isRecommended,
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
  if (tier === 'SEARCH_ONLY') {
    return null;
  }
  return MODEL_CATALOG['Llama-3.2-1B-Instruct-Q4_K_M.gguf'];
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
    const res = await fetch(entry.downloadUrl, {
      headers,
      redirect: 'follow',
      signal: controller.signal
    });

    if (!res.ok && res.status !== 206) {
      // If range request was rejected (e.g. 416 Range Not Satisfiable), restart from 0
      if (res.status === 416) {
        existingBytes = 0;
        try {
          fs.unlinkSync(partPath);
        } catch {}
        return await downloadModel(modelName, onProgress, { ...options, modelsDir });
      }
      throw new Error(`Failed to download ${modelName} from HuggingFace (HTTP ${res.status} ${res.statusText})`);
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

    // Atomic rename .part -> .gguf
    if (fs.existsSync(finalPath)) {
      try {
        fs.unlinkSync(finalPath);
      } catch {}
    }
    fs.renameSync(partPath, finalPath);

    activeDownloads.delete(modelName);

    // Final 100% progress notification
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
      sizeBytes: totalBytes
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
  let freedBytes = 0;
  let fileExisted = false;

  if (fs.existsSync(targetPath)) {
    try {
      fileExisted = true;
      freedBytes += fs.statSync(targetPath).size;
      fs.unlinkSync(targetPath);
    } catch (err) {
      console.warn(`[ModelInstaller] Failed to delete ${targetPath}:`, err.message);
    }
  }

  if (fs.existsSync(partPath)) {
    try {
      fileExisted = true;
      freedBytes += fs.statSync(partPath).size;
      fs.unlinkSync(partPath);
    } catch {}
  }

  return {
    success: fileExisted,
    modelName: resolvedFilename,
    freedBytes
  };
}
