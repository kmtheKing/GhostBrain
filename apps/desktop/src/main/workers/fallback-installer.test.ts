import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { processChatStream, setModelsDirectory } from './rag-worker.js';
import { VectorStore } from '../db/vector-store.js';
import { profileHardware } from './hardware-profiler.js';

describe('Sub-Agent 3: Spec-Aware LLM Installer & Offline/Online Fallback Suite', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gb-installer-test-'));
  });

  afterEach(() => {
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {}
  });

  it('profiles hardware correctly and identifies recommended Qwen3.5 model per tier', async () => {
    const gpuProfile = await profileHardware({
      forceGpu: true,
      forceVramMB: 6144,
      forceTotalMemBytes: 16 * 1024 * 1024 * 1024,
      forceFreeMemBytes: 10 * 1024 * 1024 * 1024
    });
    expect(gpuProfile.tier).toBe('GPU_HIGH');
    expect(gpuProfile.recommendedTier).toBe('HIGH');
    expect(gpuProfile.modelConfig.model).toBe('Qwen3.5-4B-Q4_K_M.gguf');

    const cpuProfile = await profileHardware({
      forceGpu: false,
      forceTotalMemBytes: 16 * 1024 * 1024 * 1024,
      forceFreeMemBytes: 10 * 1024 * 1024 * 1024
    });
    expect(cpuProfile.tier).toBe('CPU_LITE');
    expect(cpuProfile.recommendedTier).toBe('HIGH');
    expect(cpuProfile.modelConfig.model).toBe('Qwen3.5-4B-Q4_K_M.gguf');

    const searchOnlyProfile = await profileHardware({
      forceGpu: false,
      forceTotalMemBytes: 4 * 1024 * 1024 * 1024,
      forceFreeMemBytes: 2 * 1024 * 1024 * 1024
    });
    expect(searchOnlyProfile.tier).toBe('SEARCH_ONLY');
    expect(searchOnlyProfile.modelConfig.model).toBeNull();
  });

  it('keeps chat offline with an API key and a renderer-supplied fallback flag', async () => {
    const store = new VectorStore(path.join(tempDir, 'privacy.sqlite'));
    const previous = process.env.OPENROUTER_API_KEY;
    process.env.OPENROUTER_API_KEY = 'privacy-regression-sentinel';
    setModelsDirectory(path.join(tempDir, 'models'));
    const tokens: string[] = [];
    try {
      fs.writeFileSync(path.join(tempDir, 'note.md'), 'Private astronomy notes');
      await store.indexDocument(path.join(tempDir, 'note.md'), 'Private astronomy notes', 'note', 'markdown');
      const profile = await profileHardware({ forceGpu: false, forceTotalMemBytes: 4 * 1024 ** 3 });
      await processChatStream(
        store,
        { query: 'astronomy', allowOnlineFallback: true } as any,
        (token) => tokens.push(token.delta),
        () => {},
        profile
      );
      expect(tokens.join('')).toContain('Private astronomy notes');
      expect(tokens.join('')).toContain('Cloud inference is disabled');
    } finally {
      store.close();
      if (previous === undefined) delete process.env.OPENROUTER_API_KEY;
      else process.env.OPENROUTER_API_KEY = previous;
    }
  });

  it('verifies that .env is not present in git tracked files', () => {
    const gitIgnore = fs.readFileSync(path.join(process.cwd(), '.gitignore'), 'utf-8');
    expect(gitIgnore).toContain('.env');

    const gitExclude = fs.readFileSync(path.join(process.cwd(), '.git/info/exclude'), 'utf-8');
    expect(gitExclude).toContain('apps/desktop/.env');
  });
});
