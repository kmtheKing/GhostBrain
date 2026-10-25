import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';
import {
  MODEL_CATALOG,
  getModelCatalog,
  getRecommendedModel,
  deleteModel,
  getModelsDirectory
} from './model-installer.js';

describe('GhostBrain GGUF Model Catalog & Installer Suite', () => {
  let tempModelsDir: string;

  beforeEach(() => {
    tempModelsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gb-models-test-'));
  });

  afterEach(() => {
    try {
      fs.rmSync(tempModelsDir, { recursive: true, force: true });
    } catch {}
  });

  it('contains the official catalog with GPU_HIGH, CPU_LITE, and UNIVERSAL_EMBEDDER models', () => {
    const catalogEntries = Object.values(MODEL_CATALOG);
    expect(catalogEntries.length).toBeGreaterThanOrEqual(3);

    const gpuHigh = catalogEntries.find((m) => m.tier === 'GPU_HIGH');
    expect(gpuHigh).toBeDefined();
    expect(gpuHigh?.name).toBe('Qwen2.5-3B-Instruct-Q4_K_M.gguf');
    expect(gpuHigh?.downloadUrl).toContain('Qwen/Qwen2.5-3B-Instruct-GGUF');
    expect(gpuHigh?.quant).toBe('Q4_K_M');

    const cpuLite = catalogEntries.find((m) => m.tier === 'CPU_LITE');
    expect(cpuLite).toBeDefined();
    expect(cpuLite?.name).toBe('Llama-3.2-1B-Instruct-Q4_K_M.gguf');
    expect(cpuLite?.downloadUrl).toContain('bartowski/Llama-3.2-1B-Instruct-GGUF');

    const embedder = catalogEntries.find((m) => m.tier === 'UNIVERSAL_EMBEDDER');
    expect(embedder).toBeDefined();
    expect(embedder?.id).toBe('nomic-embed-text-v1.5');
  });

  it('correctly maps hardware tiers to recommended models', () => {
    const gpuRec = getRecommendedModel('GPU_HIGH');
    expect(gpuRec?.name).toBe('Qwen2.5-3B-Instruct-Q4_K_M.gguf');

    const cpuRec = getRecommendedModel('CPU_LITE');
    expect(cpuRec?.name).toBe('Llama-3.2-1B-Instruct-Q4_K_M.gguf');

    const searchOnlyRec = getRecommendedModel('SEARCH_ONLY');
    expect(searchOnlyRec).toBeNull();
  });

  it('detects model installed status accurately against models directory', () => {
    // Initially empty
    const initialCatalog = getModelCatalog(tempModelsDir);
    const qwenInitial = initialCatalog.find((m) => m.name === 'Qwen2.5-3B-Instruct-Q4_K_M.gguf');
    expect(qwenInitial?.isInstalled).toBe(false);
    expect(qwenInitial?.installedPath).toBeUndefined();

    // Create physical catalog-size fixture (> 1MB)
    const fixtureFilePath = path.join(tempModelsDir, 'Qwen2.5-3B-Instruct-Q4_K_M.gguf');
    const fixtureBytes = Buffer.alloc(1024 * 1024 * 2); // 2 MB
    fs.writeFileSync(fixtureFilePath, fixtureBytes);

    // Re-check catalog
    const updatedCatalog = getModelCatalog(tempModelsDir, 'CPU_LITE', { minSizeBytes: 1024 * 1024 });
    const qwenUpdated = updatedCatalog.find((m) => m.name === 'Qwen2.5-3B-Instruct-Q4_K_M.gguf');
    expect(qwenUpdated?.isInstalled).toBe(true);
    expect(qwenUpdated?.installedPath).toBe(fixtureFilePath);
    expect(qwenUpdated?.installedSizeBytes).toBeGreaterThan(1024 * 1024);
  });

  it('deletes installed model and temporary part files cleanly', () => {
    const modelFilePath = path.join(tempModelsDir, 'Llama-3.2-1B-Instruct-Q4_K_M.gguf');
    const partFilePath = path.join(tempModelsDir, 'Llama-3.2-1B-Instruct-Q4_K_M.gguf.part');

    fs.writeFileSync(modelFilePath, Buffer.alloc(1024 * 500)); // 500KB
    fs.writeFileSync(partFilePath, Buffer.alloc(1024 * 200)); // 200KB

    expect(fs.existsSync(modelFilePath)).toBe(true);
    expect(fs.existsSync(partFilePath)).toBe(true);

    const result = deleteModel('Llama-3.2-1B-Instruct-Q4_K_M.gguf', tempModelsDir);
    expect(result.success).toBe(true);
    expect(result.freedBytes).toBe(1024 * 700);
    expect(fs.existsSync(modelFilePath)).toBe(false);
    expect(fs.existsSync(partFilePath)).toBe(false);
  });

  it('returns false when deleting a non-existent model', () => {
    const result = deleteModel('non-existent-id', tempModelsDir);
    expect(result.success).toBe(false);
  });
});
