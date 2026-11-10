import os from 'os';
import fs from 'fs';
import path from 'path';

/**
 * Ensures Vulkan Loader on Windows specifically selects the discrete NVIDIA RTX ICD,
 * completely hiding the 128 MB Intel UHD integrated graphics from node-llama-cpp enumeration.
 */
export function configureNvidiaVulkanDriver() {
  if (process.platform !== 'win32') return {};
  if (process.env.VK_ICD_FILENAMES && fs.existsSync(process.env.VK_ICD_FILENAMES)) {
    const existing = {
      VK_ICD_FILENAMES: process.env.VK_ICD_FILENAMES,
      VK_DRIVER_FILES: process.env.VK_DRIVER_FILES || process.env.VK_ICD_FILENAMES,
      VK_LOADER_DRIVERS_DISABLE: process.env.VK_LOADER_DRIVERS_DISABLE || '*igvk*,*intel*',
      GGML_VK_VISIBLE_DEVICES: process.env.GGML_VK_VISIBLE_DEVICES || '0'
    };
    Object.assign(process.env, existing);
    return existing;
  }

  const standardPath = 'C:\\Windows\\System32\\DriverStore\\FileRepository';
  if (fs.existsSync(standardPath)) {
    try {
      const dirs = fs.readdirSync(standardPath);
      for (const d of dirs) {
        if (d.toLowerCase().startsWith('nv')) {
          const candidate = path.join(standardPath, d, 'nv-vk64.json');
          if (fs.existsSync(candidate)) {
            const envObj = {
              VK_ICD_FILENAMES: candidate,
              VK_DRIVER_FILES: candidate,
              VK_LOADER_DRIVERS_DISABLE: '*igvk*,*intel*',
              GGML_VK_VISIBLE_DEVICES: '0'
            };
            Object.assign(process.env, envObj);
            return envObj;
          }
        }
      }
    } catch {}
  }
  return {};
}
configureNvidiaVulkanDriver();

/**
 * GhostBrain Silent 3-Tier Hardware Auto-Switcher Profiler
 *
 * Tiers:
 * 1. GPU_HIGH: dGPU / Vulkan / Metal available.
 *    - Qwen2.5-3B-Instruct-Q4_K_M.gguf, gpuLayers: 'auto', ctxSize: 4096, topK: 5
 * 2. CPU_LITE: No GPU, >= 8GB total RAM.
 *    - Llama-3.2-1B-Instruct-Q4_K_M.gguf, gpuLayers: 0, ctxSize: 2048, topK: 2, threads: Math.max(2, os.cpus().length - 2)
 * 3. SEARCH_ONLY: No GPU, < 8GB total RAM (or while GGUF downloads).
 *    - 0-LLM fallback. 256-dim Matryoshka ONNX embedding + SQLite cosine similarity (<50ms).
 */

export async function detectGpuCapabilities(options = {}) {
  if (options.forceGpu !== undefined) {
    return {
      hasGpu: Boolean(options.forceGpu),
      backend: options.forceGpu ? (options.forceGpuBackend || 'cuda') : 'cpu',
      devices: options.forceGpu ? ['Simulated High-Performance Accelerator'] : []
    };
  }

  // 1. Fast system-level discrete GPU probing (Windows & Linux nvidia-smi / CIM / wmic)
  if (process.platform === 'win32') {
    try {
      const { execSync } = await import('child_process');
      const out = execSync('nvidia-smi --query-gpu=name,memory.total --format=csv,noheader,nounits', {
        encoding: 'utf-8',
        timeout: 1500,
        stdio: ['pipe', 'pipe', 'ignore']
      }).trim();
      if (out) {
        const [gpuName, memStr] = out.split(',').map((s) => s.trim());
        const vramMB = parseInt(memStr, 10);
        return {
          hasGpu: true,
          backend: 'vulkan',
          vramMB: !isNaN(vramMB) ? vramMB : 4096,
          devices: [gpuName || 'NVIDIA GeForce RTX GPU']
        };
      }
    } catch {}

    // Fallback: Query Windows VideoControllers via CIM / WMIC for AMD/Intel Arc/NVIDIA
    try {
      const { execSync } = await import('child_process');
      const out = execSync('powershell -NoProfile -Command "Get-CimInstance Win32_VideoController | Select-Object -Property Name, AdapterRAM | ConvertTo-Json"', {
        encoding: 'utf-8',
        timeout: 2000,
        stdio: ['pipe', 'pipe', 'ignore']
      }).trim();
      if (out) {
        const parsed = JSON.parse(out);
        const controllers = Array.isArray(parsed) ? parsed : [parsed];
        for (const ctrl of controllers) {
          const name = ctrl?.Name || '';
          if (/nvidia|geforce|rtx|gtx|radeon|arc/i.test(name)) {
            const vramBytes = Number(ctrl.AdapterRAM) || 0;
            const vramMB = Math.round(vramBytes / (1024 * 1024));
            return {
              hasGpu: true,
              backend: 'vulkan',
              vramMB: vramMB > 0 ? vramMB : 4096,
              devices: [name]
            };
          }
        }
      }
    } catch {}
  } else if (process.platform === 'linux') {
    try {
      const { execSync } = await import('child_process');
      const out = execSync('nvidia-smi --query-gpu=name,memory.total --format=csv,noheader,nounits', {
        encoding: 'utf-8',
        timeout: 1500,
        stdio: ['pipe', 'pipe', 'ignore']
      }).trim();
      if (out) {
        const [gpuName, memStr] = out.split(',').map((s) => s.trim());
        return {
          hasGpu: true,
          backend: 'cuda',
          devices: [gpuName || 'NVIDIA GPU']
        };
      }
    } catch {}
  }

  // 2. Try node-llama-cpp runtime getLlama() & getGpuDeviceNames()
  try {
    const llamaModule = await import('node-llama-cpp');
    if (llamaModule && typeof llamaModule.getLlama === 'function') {
      const llama = await llamaModule.getLlama();
      if (llama && llama.gpu && llama.gpu !== false && llama.gpu !== 'cpu') {
        const devices = typeof llama.getGpuDeviceNames === 'function'
          ? await llama.getGpuDeviceNames()
          : typeof llamaModule.getGpuDeviceNames === 'function'
          ? await llamaModule.getGpuDeviceNames()
          : [String(llama.gpu).toUpperCase() + ' Accelerator'];
        return {
          hasGpu: true,
          backend: String(llama.gpu),
          devices
        };
      }
    }
  } catch {
    // node-llama-cpp runtime unavailable
  }

  // 3. Check environment overrides or CUDA variables
  if (process.env.CUDA_VISIBLE_DEVICES && process.env.CUDA_VISIBLE_DEVICES !== '-1') {
    return {
      hasGpu: true,
      backend: 'cuda',
      devices: ['CUDA Device (' + process.env.CUDA_VISIBLE_DEVICES + ')']
    };
  }

  if (process.env.GHOSTBRAIN_FORCE_GPU === 'true') {
    return {
      hasGpu: true,
      backend: 'cuda',
      devices: ['Environment Force GPU']
    };
  }

  return {
    hasGpu: false,
    backend: 'cpu',
    devices: []
  };
}

export async function profileHardware(options = {}) {
  const totalMemBytes = options.forceTotalMemBytes ?? os.totalmem();
  const totalMemGB = totalMemBytes / (1024 ** 3);
  const cpus = options.forceCpus ?? (os.cpus()?.length || 4);

  const gpuInfo = await detectGpuCapabilities(options);

  if (gpuInfo.hasGpu) {
    return {
      tier: 'GPU_HIGH',
      totalMemGB: parseFloat(totalMemGB.toFixed(2)),
      cpus,
      gpu: gpuInfo,
      modelConfig: {
        model: 'Qwen2.5-3B-Instruct-Q4_K_M.gguf',
        gpuLayers: 'auto',
        ctxSize: 4096,
        topKChunks: 5,
        threads: Math.min(8, Math.max(2, cpus - 1)),
        embedBatchSize: 32,
        llmEnabled: true
      }
    };
  }

  if (totalMemGB >= 8.0) {
    return {
      tier: 'CPU_LITE',
      totalMemGB: parseFloat(totalMemGB.toFixed(2)),
      cpus,
      gpu: gpuInfo,
      modelConfig: {
        model: 'Llama-3.2-1B-Instruct-Q4_K_M.gguf',
        gpuLayers: 0,
        ctxSize: 2048,
        topKChunks: 2,
        threads: Math.max(2, cpus - 2),
        embedBatchSize: 16,
        llmEnabled: true
      }
    };
  }

  return {
    tier: 'SEARCH_ONLY',
    totalMemGB: parseFloat(totalMemGB.toFixed(2)),
    cpus,
    gpu: gpuInfo,
    modelConfig: {
      model: null,
      gpuLayers: 0,
      ctxSize: 0,
      topKChunks: 3,
      threads: Math.max(1, Math.floor(cpus / 2)),
      embedBatchSize: 8,
      llmEnabled: false
    }
  };
}
