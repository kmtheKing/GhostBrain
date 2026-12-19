import os from 'os';

export const OS_HEADROOM_RESERVE_MB = 2048;
export const MIN_DEDICATED_VRAM_MB = 4096;
export const WINDOWS_8GB_THRESHOLD_MB = 7400;
export const WINDOWS_16GB_THRESHOLD_MB = 15000;
export const WINDOWS_24GB_THRESHOLD_MB = 23500;
export const MAX_VRAM_THRESHOLD_MB = 8000;

export const INTELLIGENCE_TIER_MODELS = {
  MID: 'Qwen3.5-2B-Q4_K_M.gguf',
  HIGH: 'Qwen3.5-4B-Q4_K_M.gguf',
  MAX: 'Qwen3.5-9B-Q4_K_M.gguf'
};

/**
 * Retained as a no-op for import compatibility.
 * Hardcoded NVIDIA Vulkan/Optimus overrides have been removed so laptops
 * gracefully use detected dedicated GPUs (>= 4 GB VRAM) or CPU-only inference.
 */
export function configureNvidiaVulkanDriver() {
  return {};
}

const INTEGRATED_GPU_REGEX =
  /intel\(r\)\s*(uhd|hd|iris|xe)|intel\s+(uhd|hd|iris)|amd\s+radeon\(tm\)\s+graphics|microsoft\s+basic\s+render|radeon\s+graphics$|vega\s+\d+\s+graphics$/i;

function isIntegratedGpuName(name) {
  if (!name || typeof name !== 'string') return true;
  return INTEGRATED_GPU_REGEX.test(name.trim());
}

/**
 * Detects real dedicated GPU VRAM (>= 4 GB required).
 * Integrated GPUs or discrete GPUs with < 4 GB VRAM are strictly treated as CPU-only.
 */
export async function detectGpuCapabilities(options = {}) {
  const forceCpuOnly =
    options.forceCpuOnly === true ||
    options.forceGpu === false ||
    process.env.GHOSTBRAIN_FORCE_CPU === '1';

  if (forceCpuOnly) {
    return {
      hasGpu: false,
      isCpuOnly: true,
      backend: 'cpu',
      dedicatedVramMB: 0,
      vramMB: 0,
      devices: [],
      forceCpuOnly: true
    };
  }

  if (options.forceGpu === true) {
    const simulatedVramMB = Number.isFinite(options.forceVramMB)
      ? Math.max(0, Math.round(options.forceVramMB))
      : 6144;
    if (simulatedVramMB < MIN_DEDICATED_VRAM_MB) {
      return {
        hasGpu: false,
        isCpuOnly: true,
        backend: 'cpu',
        dedicatedVramMB: simulatedVramMB,
        vramMB: simulatedVramMB,
        devices: ['Simulated Low-VRAM GPU (CPU-only fallback)'],
        forceCpuOnly: false
      };
    }
    return {
      hasGpu: true,
      isCpuOnly: false,
      backend: options.forceGpuBackend || 'vulkan',
      dedicatedVramMB: simulatedVramMB,
      vramMB: simulatedVramMB,
      devices: ['Simulated High-Performance Accelerator'],
      forceCpuOnly: false
    };
  }

  // 1. Probe nvidia-smi (accurate dedicated VRAM in MB on Windows/Linux)
  if (process.platform === 'win32' || process.platform === 'linux') {
    try {
      const { execSync } = await import('child_process');
      const out = execSync('nvidia-smi --query-gpu=name,memory.total --format=csv,noheader,nounits', {
        encoding: 'utf-8',
        timeout: 1500,
        stdio: ['pipe', 'pipe', 'ignore']
      }).trim();
      if (out) {
        let bestName = '';
        let bestVramMB = 0;
        for (const line of out.split(/\r?\n/)) {
          const [gpuName, memStr] = line.split(',').map((s) => s.trim());
          const vramMB = parseInt(memStr, 10);
          if (!Number.isNaN(vramMB) && vramMB > bestVramMB && !isIntegratedGpuName(gpuName)) {
            bestVramMB = vramMB;
            bestName = gpuName;
          }
        }
        if (bestName && bestVramMB >= MIN_DEDICATED_VRAM_MB) {
          return {
            hasGpu: true,
            isCpuOnly: false,
            backend: process.platform === 'linux' ? 'cuda' : 'vulkan',
            dedicatedVramMB: bestVramMB,
            vramMB: bestVramMB,
            devices: [bestName],
            forceCpuOnly: false
          };
        }
        if (bestName && bestVramMB > 0 && bestVramMB < MIN_DEDICATED_VRAM_MB) {
          return {
            hasGpu: false,
            isCpuOnly: true,
            backend: 'cpu',
            dedicatedVramMB: bestVramMB,
            vramMB: bestVramMB,
            devices: [bestName],
            forceCpuOnly: false
          };
        }
      }
    } catch {}
  }

  // 2. Windows fallback: read 64-bit HardwareInformation.qwMemorySize registry value (handles > 4 GB VRAM accurately)
  if (process.platform === 'win32') {
    try {
      const { execSync } = await import('child_process');
      const psCmd =
        'Get-ItemProperty -Path "HKLM:\\SYSTEM\\ControlSet001\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}\\0*" -ErrorAction SilentlyContinue | ' +
        'Select-Object DriverDesc, "HardwareInformation.qwMemorySize" | ConvertTo-Json -Compress';
      const out = execSync(`powershell -NoProfile -Command "${psCmd.replace(/"/g, '\\"')}"`, {
        encoding: 'utf-8',
        timeout: 2000,
        stdio: ['pipe', 'pipe', 'ignore']
      }).trim();
      if (out) {
        const parsed = JSON.parse(out);
        const rows = Array.isArray(parsed) ? parsed : [parsed];
        let bestName = '';
        let bestVramMB = 0;
        for (const row of rows) {
          const name = String(row?.DriverDesc || '').trim();
          const qwMem = Number(row?.['HardwareInformation.qwMemorySize'] || 0);
          const vramMB = qwMem > 0 ? Math.round(qwMem / (1024 * 1024)) : 0;
          if (!name || isIntegratedGpuName(name)) continue;
          if (vramMB > bestVramMB) {
            bestVramMB = vramMB;
            bestName = name;
          }
        }
        if (bestName && bestVramMB >= MIN_DEDICATED_VRAM_MB) {
          return {
            hasGpu: true,
            isCpuOnly: false,
            backend: 'vulkan',
            dedicatedVramMB: bestVramMB,
            vramMB: bestVramMB,
            devices: [bestName],
            forceCpuOnly: false
          };
        }
      }
    } catch {}
  }

  // 3. Default safely to CPU-only (never assume unknown/integrated GPUs have 4 GB VRAM)
  return {
    hasGpu: false,
    isCpuOnly: true,
    backend: 'cpu',
    dedicatedVramMB: 0,
    vramMB: 0,
    devices: [],
    forceCpuOnly: false
  };
}

/**
 * Recommends a default intelligence tier (MID / HIGH / MAX) honoring Windows RAM reporting
 * and a strict 2048 MB OS RAM headroom reserve.
 */
export function recommendIntelligenceTier({
  totalRamMB,
  availableRamMB,
  dedicatedVramMB = 0,
  isCpuOnly = true,
  enforceLiveHeadroom = true
}) {
  let recommended = 'MID';

  if ((!isCpuOnly && dedicatedVramMB >= MAX_VRAM_THRESHOLD_MB) || totalRamMB >= WINDOWS_24GB_THRESHOLD_MB) {
    recommended = 'MAX';
  } else if ((!isCpuOnly && dedicatedVramMB >= MIN_DEDICATED_VRAM_MB) || totalRamMB >= WINDOWS_16GB_THRESHOLD_MB) {
    recommended = 'HIGH';
  }

  const usableRamAfterReserveMB = Math.max(0, availableRamMB - OS_HEADROOM_RESERVE_MB);

  if (enforceLiveHeadroom) {
    if (isCpuOnly) {
      if (recommended === 'MAX' && usableRamAfterReserveMB < 5600) {
        recommended = usableRamAfterReserveMB >= 2800 ? 'HIGH' : 'MID';
      } else if (recommended === 'HIGH' && usableRamAfterReserveMB < 2800) {
        recommended = 'MID';
      }
    } else if (availableRamMB < OS_HEADROOM_RESERVE_MB + 768) {
      recommended = 'MID';
    }
  }

  return recommended;
}

export async function profileHardware(options = {}) {
  const totalMemBytes = options.forceTotalMemBytes ?? os.totalmem();
  const freeMemBytes = options.forceFreeMemBytes ?? os.freemem();
  const totalRamMB = Math.round(totalMemBytes / (1024 * 1024));
  const availableRamMB = Math.round(freeMemBytes / (1024 * 1024));
  const totalMemGB = parseFloat((totalMemBytes / (1024 ** 3)).toFixed(2));
  const cpuList = os.cpus() || [];
  const cpuCores = options.forceCpus ?? (cpuList.length || 4);
  const cpuModel = options.forceCpuModel ?? (cpuList[0]?.model?.trim() || 'Local Processor');
  const isBelowMinimumRam = totalRamMB < WINDOWS_8GB_THRESHOLD_MB;
  const usableRamAfterReserveMB = Math.max(0, availableRamMB - OS_HEADROOM_RESERVE_MB);

  const gpuInfo = await detectGpuCapabilities(options);
  const recommendedTier = recommendIntelligenceTier({
    totalRamMB,
    availableRamMB,
    dedicatedVramMB: gpuInfo.dedicatedVramMB,
    isCpuOnly: gpuInfo.isCpuOnly,
    enforceLiveHeadroom: options.enforceLiveHeadroom !== false
  });

  const recommendedModel = INTELLIGENCE_TIER_MODELS[recommendedTier];
  const isSearchOnly = gpuInfo.isCpuOnly && isBelowMinimumRam;
  const runtimeTier = gpuInfo.hasGpu ? 'GPU_HIGH' : isSearchOnly ? 'SEARCH_ONLY' : 'CPU_LITE';
  const ctxSize = isSearchOnly ? 0 : recommendedTier === 'MAX' ? 8192 : 4096;
  const topKChunks = recommendedTier === 'MAX' ? 5 : recommendedTier === 'HIGH' ? 4 : 3;
  const threads = gpuInfo.hasGpu
    ? Math.min(8, Math.max(2, cpuCores - 1))
    : Math.max(2, cpuCores - 2);

  return {
    tier: runtimeTier,
    recommendedTier,
    intelligenceTier: recommendedTier,
    totalMemGB,
    totalRamMB,
    availableRamMB,
    osHeadroomReserveMB: OS_HEADROOM_RESERVE_MB,
    usableRamAfterReserveMB,
    cpuCores,
    cpuModel,
    cpus: cpuCores,
    dedicatedVramMB: gpuInfo.dedicatedVramMB,
    isCpuOnly: gpuInfo.isCpuOnly,
    forceCpuOnly: Boolean(gpuInfo.forceCpuOnly),
    isBelowMinimumRam,
    gpu: gpuInfo,
    modelConfig: {
      model: isSearchOnly ? null : recommendedModel,
      gpuLayers: gpuInfo.hasGpu ? 'auto' : 0,
      ctxSize,
      topKChunks,
      threads,
      embedBatchSize: recommendedTier === 'MAX' ? 32 : recommendedTier === 'HIGH' ? 24 : 16,
      llmEnabled: !isSearchOnly
    }
  };
}
