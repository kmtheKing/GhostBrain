import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';
import {
  MODEL_CATALOG,
  getModelCatalog,
  getRecommendedModel,
  deleteModel
} from './model-installer.js';

function makeValidGgufFixture(sizeBytes: number): Buffer {
  const buf = Buffer.alloc(sizeBytes);
  buf.write('GGUF', 0, 'ascii');
  buf.writeUInt32LE(3, 4);
  return buf;
}

describe('GhostBrain Qwen3.5 GGUF Model Catalog & Installer Suite', () => {
  let tempModelsDir: string;

  beforeEach(() => {
    tempModelsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gb-models-test-'));
  });

  afterEach(() => {
    try {
      fs.rmSync(tempModelsDir, { recursive: true, force: true });
    } catch {}
  });

  it('contains the 3 official Mid / High / Max Qwen3.5 Hugging Face catalog models', () => {
    const entries = Object.values(MODEL_CATALOG);
    expect(entries.length).toBe(3);

    const mid = entries.find((m) => m.intelligenceTier === 'MID');
    expect(mid?.name).toBe('Qwen3.5-2B-Q4_K_M.gguf');
    expect(mid?.downloadUrl).toBe(
      'https://huggingface.co/unsloth/Qwen3.5-2B-GGUF/resolve/main/Qwen3.5-2B-Q4_K_M.gguf'
    );

    const high = entries.find((m) => m.intelligenceTier === 'HIGH');
    expect(high?.name).toBe('Qwen3.5-4B-Q4_K_M.gguf');
    expect(high?.downloadUrl).toBe(
      'https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/main/Qwen3.5-4B-Q4_K_M.gguf'
    );

    const max = entries.find((m) => m.intelligenceTier === 'MAX');
    expect(max?.name).toBe('Qwen3.5-9B-Q4_K_M.gguf');
    expect(max?.downloadUrl).toBe(
      'https://huggingface.co/unsloth/Qwen3.5-9B-GGUF/resolve/main/Qwen3.5-9B-Q4_K_M.gguf'
    );
  });

  it('maps MID, HIGH, MAX and legacy tier aliases to recommended models', () => {
    expect(getRecommendedModel('MID')?.name).toBe('Qwen3.5-2B-Q4_K_M.gguf');
    expect(getRecommendedModel('HIGH')?.name).toBe('Qwen3.5-4B-Q4_K_M.gguf');
    expect(getRecommendedModel('MAX')?.name).toBe('Qwen3.5-9B-Q4_K_M.gguf');
    expect(getRecommendedModel('CPU_LITE')?.name).toBe('Qwen3.5-2B-Q4_K_M.gguf');
    expect(getRecommendedModel('GPU_HIGH')?.name).toBe('Qwen3.5-4B-Q4_K_M.gguf');
    expect(getRecommendedModel('SEARCH_ONLY')).toBeNull();
  });

  it('detects installed status only when size and GGUF header are valid', () => {
    const initial = getModelCatalog(tempModelsDir, 'MID');
    const midInit = initial.find((m) => m.name === 'Qwen3.5-2B-Q4_K_M.gguf');
    expect(midInit?.isInstalled).toBe(false);
    expect(midInit?.isRecommended).toBe(true);

    const modelPath = path.join(tempModelsDir, 'Qwen3.5-2B-Q4_K_M.gguf');
    // Corrupt (zeroed) header must NOT count as installed
    fs.writeFileSync(modelPath, Buffer.alloc(1024 * 1024 * 2));
    const afterCorrupt = getModelCatalog(tempModelsDir, 'MID', { minSizeBytes: 1024 * 1024 });
    expect(afterCorrupt.find((m) => m.name === 'Qwen3.5-2B-Q4_K_M.gguf')?.isInstalled).toBe(false);

    // Valid GGUF v3 header MUST count as installed
    fs.writeFileSync(modelPath, makeValidGgufFixture(1024 * 1024 * 2));
    const afterValid = getModelCatalog(tempModelsDir, 'MID', { minSizeBytes: 1024 * 1024 });
    const midInstalled = afterValid.find((m) => m.name === 'Qwen3.5-2B-Q4_K_M.gguf');
    expect(midInstalled?.isInstalled).toBe(true);
    expect(midInstalled?.installedPath).toBe(modelPath);
  });

  it('deletes installed model and temporary part files cleanly', () => {
    const modelFilePath = path.join(tempModelsDir, 'Qwen3.5-2B-Q4_K_M.gguf');
    const partFilePath = path.join(tempModelsDir, 'Qwen3.5-2B-Q4_K_M.gguf.part');

    fs.writeFileSync(modelFilePath, makeValidGgufFixture(1024 * 500));
    fs.writeFileSync(partFilePath, Buffer.alloc(1024 * 200));

    const result = deleteModel('Qwen3.5-2B-Q4_K_M.gguf', tempModelsDir);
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
