import os from 'os';
import path from 'path';
import { describe, it, expect, vi } from 'vitest';
import { profileHardware } from './hardware-profiler.js';
import { processChatStream } from './rag-worker.js';

describe('GhostBrain Day 2 Hardware Detector (MID / HIGH / MAX + 2048 MB Reserve)', () => {
  it('recommends HIGH for >= 4 GB dedicated GPU VRAM (e.g. 6 GB RTX laptop)', async () => {
    const profile = await profileHardware({
      forceGpu: true,
      forceVramMB: 6144,
      forceGpuBackend: 'vulkan',
      forceTotalMemBytes: 16 * 1024 * 1024 * 1024,
      forceFreeMemBytes: 10 * 1024 * 1024 * 1024,
      forceCpus: 12
    });

    expect(profile.tier).toBe('GPU_HIGH');
    expect(profile.recommendedTier).toBe('HIGH');
    expect(profile.gpu.hasGpu).toBe(true);
    expect(profile.isCpuOnly).toBe(false);
    expect(profile.dedicatedVramMB).toBe(6144);
    expect(profile.modelConfig.model).toBe('Qwen3.5-4B-Q4_K_M.gguf');
    expect(profile.modelConfig.gpuLayers).toBe('auto');
    expect(profile.osHeadroomReserveMB).toBe(2048);
  });

  it('recommends MAX for >= 8 GB dedicated GPU VRAM or >= 24 GB RAM', async () => {
    const gpuMax = await profileHardware({
      forceGpu: true,
      forceVramMB: 8192,
      forceTotalMemBytes: 16 * 1024 * 1024 * 1024,
      forceFreeMemBytes: 10 * 1024 * 1024 * 1024,
      forceCpus: 16
    });
    expect(gpuMax.recommendedTier).toBe('MAX');
    expect(gpuMax.modelConfig.model).toBe('Qwen3.5-9B-Q4_K_M.gguf');

    const cpuMax = await profileHardware({
      forceGpu: false,
      forceTotalMemBytes: 24 * 1024 * 1024 * 1024,
      forceFreeMemBytes: 16 * 1024 * 1024 * 1024,
      forceCpus: 12
    });
    expect(cpuMax.isCpuOnly).toBe(true);
    expect(cpuMax.recommendedTier).toBe('MAX');
    expect(cpuMax.modelConfig.model).toBe('Qwen3.5-9B-Q4_K_M.gguf');
  });

  it('recommends MID for 8 GB CPU-only laptops and HIGH for 16 GB CPU-only laptops', async () => {
    const cpu8 = await profileHardware({
      forceGpu: false,
      forceTotalMemBytes: 7.8 * 1024 * 1024 * 1024,
      forceFreeMemBytes: 5.5 * 1024 * 1024 * 1024,
      forceCpus: 8
    });
    expect(cpu8.tier).toBe('CPU_LITE');
    expect(cpu8.recommendedTier).toBe('MID');
    expect(cpu8.isBelowMinimumRam).toBe(false);
    expect(cpu8.modelConfig.model).toBe('Qwen3.5-2B-Q4_K_M.gguf');
    expect(cpu8.modelConfig.gpuLayers).toBe(0);
    expect(cpu8.modelConfig.threads).toBe(6);

    const cpu16 = await profileHardware({
      forceGpu: false,
      forceTotalMemBytes: 15.7 * 1024 * 1024 * 1024,
      forceFreeMemBytes: 10 * 1024 * 1024 * 1024,
      forceCpus: 8
    });
    expect(cpu16.tier).toBe('CPU_LITE');
    expect(cpu16.recommendedTier).toBe('HIGH');
    expect(cpu16.modelConfig.model).toBe('Qwen3.5-4B-Q4_K_M.gguf');
  });

  it('treats GPUs with < 4 GB dedicated VRAM as CPU-only', async () => {
    const lowVram = await profileHardware({
      forceGpu: true,
      forceVramMB: 2048,
      forceTotalMemBytes: 8 * 1024 * 1024 * 1024,
      forceFreeMemBytes: 5 * 1024 * 1024 * 1024,
      forceCpus: 4
    });

    expect(lowVram.gpu.hasGpu).toBe(false);
    expect(lowVram.isCpuOnly).toBe(true);
    expect(lowVram.recommendedTier).toBe('MID');
    expect(lowVram.modelConfig.gpuLayers).toBe(0);
  });

  it('flags < 8 GB RAM as SEARCH_ONLY runtime while recommending MID tier', async () => {
    const profile = await profileHardware({
      forceGpu: false,
      forceTotalMemBytes: 4 * 1024 * 1024 * 1024,
      forceFreeMemBytes: 2 * 1024 * 1024 * 1024,
      forceCpus: 4
    });

    expect(profile.tier).toBe('SEARCH_ONLY');
    expect(profile.isBelowMinimumRam).toBe(true);
    expect(profile.recommendedTier).toBe('MID');
    expect(profile.modelConfig.model).toBeNull();
    expect(profile.modelConfig.llmEnabled).toBe(false);
  });

  it('executes SEARCH_ONLY streaming with unified IPC response schema in <150ms', async () => {
    const searchOnlyProfile = await profileHardware({
      forceGpu: false,
      forceTotalMemBytes: 4 * 1024 * 1024 * 1024,
      forceFreeMemBytes: 2 * 1024 * 1024 * 1024,
      forceCpus: 4
    });

    const mockDb = {
      prepare: vi.fn().mockReturnValue({
        all: vi.fn().mockReturnValue([
          {
            chunk_id: 101,
            document_id: 1,
            rel_path: 'Legal/Mutual_NDA.md',
            heading_path: 'Section 4 > Confidentiality',
            text: 'All proprietary software, designs, algorithms, and models shall remain strictly confidential.',
            score: 0.95
          },
          {
            chunk_id: 102,
            document_id: 1,
            rel_path: 'Legal/Mutual_NDA.md',
            heading_path: 'Section 9 > Governing Law',
            text: 'This agreement is governed by the laws of California.',
            score: 0.88
          }
        ])
      })
    };

    const tokens: string[] = [];
    let donePayload: any = null;

    const startTime = Date.now();
    await processChatStream(
      mockDb as any,
      { query: 'confidentiality obligations' },
      (t: { delta: string }) => tokens.push(t.delta),
      (d: any) => {
        donePayload = d;
      },
      searchOnlyProfile
    );
    const durationMs = Date.now() - startTime;

    expect(durationMs).toBeLessThan(150);
    expect(tokens.length).toBeGreaterThan(0);
    const fullText = tokens.join('');
    expect(fullText).toContain('Fast Search Results');
    expect(fullText).toContain('Legal/Mutual_NDA.md');
    expect(fullText).toContain('[S1]');
    expect(donePayload.citations.length).toBeGreaterThanOrEqual(1);
    expect(donePayload.citations[0].relPath).toBe('Legal/Mutual_NDA.md');
    expect(donePayload.citations[0].headingPath).toBe('Section 4 > Confidentiality');
    expect(donePayload.citations[0].tag).toBe('[S1]');
    expect(donePayload.tier).toBe('SEARCH_ONLY');
  });

  it('returns unified response on CPU_LITE when LLM is offline without UI errors', async () => {
    const cpuLiteProfile = await profileHardware({
      forceGpu: false,
      forceTotalMemBytes: 16 * 1024 * 1024 * 1024,
      forceFreeMemBytes: 10 * 1024 * 1024 * 1024,
      forceCpus: 8
    });

    const mockDb = {
      prepare: vi.fn().mockReturnValue({
        all: vi.fn().mockReturnValue([
          {
            chunk_id: 201,
            document_id: 2,
            rel_path: 'Docs/Architecture.md',
            heading_path: 'Engine Specs',
            text: 'GhostBrain operates 100% offline with SQLite vector search.',
            score: 0.92
          }
        ])
      })
    };

    const tokens: string[] = [];
    let donePayload: any = null;

    const prevModelsDir = process.env.GHOSTBRAIN_MODELS_DIR;
    process.env.GHOSTBRAIN_MODELS_DIR = path.join(os.tmpdir(), `ghostbrain-empty-models-${Date.now()}`);
    try {
      await processChatStream(
        mockDb as any,
        { query: 'offline architecture' },
        (t: { delta: string }) => tokens.push(t.delta),
        (d: any) => {
          donePayload = d;
        },
        cpuLiteProfile
      );
    } finally {
      if (prevModelsDir === undefined) {
        delete process.env.GHOSTBRAIN_MODELS_DIR;
      } else {
        process.env.GHOSTBRAIN_MODELS_DIR = prevModelsDir;
      }
    }

    expect(tokens.length).toBeGreaterThan(0);
    expect(tokens.join('')).toContain('Docs/Architecture.md');
    expect(donePayload.citations[0].tag).toBe('[S1]');
    expect(donePayload.tier).toBe('CPU_LITE');
  });
});
