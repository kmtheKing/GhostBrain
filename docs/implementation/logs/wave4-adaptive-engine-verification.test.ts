import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { createRequire } from 'module';
const requireDesktop = createRequire(path.resolve('apps/desktop/package.json'));
const Database = requireDesktop('better-sqlite3-multiple-ciphers');

import {
  evaluateSystemResources,
  canAdmitModelLoad,
  RAG_LADDER_LEVELS
} from '../../../apps/desktop/src/main/workers/resource-governor.js';
import {
  ensureMemorySchema,
  getTopMemories,
  saveMemoryFacts,
  extractHeuristicFactsFromMessages,
  formatMemoriesForPrompt
} from '../../../apps/desktop/src/main/db/memory-store.js';
import {
  classifySemanticIntent,
  processChatStream,
  extractMemoriesFromHistory,
  unloadModel
} from '../../../apps/desktop/src/main/workers/rag-worker.js';
import { MODEL_CATALOG, getRecommendedModelForTier } from '../../../apps/desktop/src/main/workers/model-installer.js';

describe('Adaptive Engine Suite: Continuous Resource Governor, Memory Architecture, & Intent Router', () => {
  let tempDir: string;
  let mockDb: any;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gb-adaptive-test-'));
    const dbPath = path.join(tempDir, 'test-adaptive.sqlite');
    const db = new Database(dbPath);

    db.exec(`
      CREATE TABLE IF NOT EXISTS vector_embeddings (
        chunk_id INTEGER PRIMARY KEY AUTOINCREMENT,
        doc_path TEXT NOT NULL,
        heading_path TEXT,
        text TEXT NOT NULL,
        embedding BLOB NOT NULL,
        dim INTEGER NOT NULL DEFAULT 256,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS watched_folders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        abs_path TEXT NOT NULL UNIQUE,
        label TEXT,
        is_enabled INTEGER NOT NULL DEFAULT 1,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS chat_messages (
        id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL DEFAULT 'default',
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        thoughts TEXT,
        tool_calls TEXT,
        citations TEXT,
        is_archived INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );
    `);

    ensureMemorySchema(db);

    const insert = db.prepare('INSERT INTO vector_embeddings (doc_path, heading_path, text, embedding, created_at) VALUES (?, ?, ?, ?, ?)');
    insert.run(
      'CompanyDashboard.tsx',
      'Dashboard Metrics',
      'CompanyDashboard handles active telemetry and GPU stats.',
      Buffer.alloc(1024),
      Date.now()
    );

    mockDb = db;
  });

  afterEach(() => {
    try {
      if (mockDb) mockDb.close();
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {}
  });

  describe('(1) Continuous Resource Governor & 5-Level Adaptive RAG Fallback Ladder', () => {
    it('evaluates optimal state with full headroom (> 2.5 GB free)', () => {
      const state = evaluateSystemResources({ forceTotalMemMB: 16384, forceFreeMemMB: 6000 });
      expect(state.operatingState).toBe('OPTIMAL');
      expect(state.ladderLevel).toBe(1);
      expect(state.searchMode).toBe('hybrid');
      expect(state.allowVectorMath).toBe(true);
      expect(state.allowHeavyLocalModel).toBe(true);
      expect(state.shouldEmergencyUnload).toBe(false);
      expect(state.protectedHeadroomMB).toBe(2048);
    });

    it('steps down to Level 3 (FTS5 Keyword Only) when RAM is constrained (< 2048 MB free)', () => {
      const state = evaluateSystemResources({ forceTotalMemMB: 16384, forceFreeMemMB: 1900 });
      expect(state.operatingState).toBe('LIMITED');
      expect(state.ladderLevel).toBe(3);
      expect(state.searchMode).toBe('fts_only');
      expect(state.allowVectorMath).toBe(false); // Bypasses vector math in RAM to prevent OOM
      expect(state.shouldEmergencyUnload).toBe(false);
    });

    it('steps down to Level 4 (Standby Model / Cloud) under high memory pressure (< 1500 MB free)', () => {
      const state = evaluateSystemResources({ forceTotalMemMB: 8192, forceFreeMemMB: 1400 });
      expect(state.operatingState).toBe('LIMITED');
      expect(state.ladderLevel).toBe(4);
      expect(state.preferStandbyModel).toBe(true);
      expect(state.allowHeavyLocalModel).toBe(false);
    });

    it('triggers Level 5 (Emergency Search-Only) & hot-unload when RAM drops below 1.1 GB floor', () => {
      const state = evaluateSystemResources({ forceTotalMemMB: 8192, forceFreeMemMB: 950 });
      expect(state.operatingState).toBe('EMERGENCY');
      expect(state.ladderLevel).toBe(5);
      expect(state.shouldEmergencyUnload).toBe(true);
      expect(state.allowVectorMath).toBe(false);
    });

    it('canAdmitModelLoad prevents loading a 2GB model if projected free RAM breaches headroom', () => {
      const check = canAdmitModelLoad(2073998528, { forceTotalMemMB: 8192, forceFreeMemMB: 1800 });
      expect(check.safe).toBe(false);
      expect(check.projectedFreeMB).toBeLessThan(900);
    });

    it('includes Tiered Standby Model (Qwen3-0.6B) in catalog and recommended tiers', () => {
      expect(MODEL_CATALOG['Qwen3-0.6B-Q4_K_M.gguf']).toBeDefined();
      expect(MODEL_CATALOG['Qwen3-0.6B-Q4_K_M.gguf'].tier).toBe('STANDBY_LIGHT');
      const rec = getRecommendedModelForTier('STANDBY_LIGHT');
      expect(rec?.name).toBe('Qwen3-0.6B-Q4_K_M.gguf');
    });

    it('executes UNLOAD_MODEL safely without errors', async () => {
      const ok = await unloadModel();
      expect(ok).toBe(true);
    });
  });

  describe('(2) Semantic Intent Router & Memory Context Injection', () => {
    it('(a) classifies conversational greetings as CHIT_CHAT, bypassing vector search and returning citations: []', async () => {
      expect(classifySemanticIntent('hello')).toBe('CHIT_CHAT');
      expect(classifySemanticIntent('hi there!')).toBe('CHIT_CHAT');
      expect(classifySemanticIntent('how are you today?')).toBe('CHIT_CHAT');
      expect(classifySemanticIntent('thanks a lot')).toBe('CHIT_CHAT');
      expect(classifySemanticIntent('I prefer short bullet points')).toBe('CHIT_CHAT');

      const tokens: string[] = [];
      let donePayload: any = null;

      const res = await processChatStream(
        mockDb,
        { query: 'hello there!' },
        (t) => tokens.push(t.delta),
        (done) => { donePayload = done; },
        { tier: 'CPU_LITE', modelConfig: { llmEnabled: false, topKChunks: 2 } } as any
      );

      expect(donePayload).toBeDefined();
      expect(donePayload.citations).toEqual([]); // Completely skips vector search
      expect(res.intent).toBe('CHIT_CHAT');
      const text = tokens.join('');
      expect(text).not.toContain('CompanyDashboard');
      expect(text).not.toContain('[S1]');
    });

    it('(b) background memory extractor saves user preference ("I prefer short bullet points") to user_memory_nodes', async () => {
      const history = [
        { role: 'user', content: 'hello' },
        { role: 'assistant', content: 'Hi! How can I help you?' },
        { role: 'user', content: 'I prefer short bullet points in your answers.' }
      ];

      const extraction = await extractMemoriesFromHistory(mockDb, history, { isAirGapped: true });
      expect(extraction.extracted.length).toBeGreaterThan(0);
      expect(extraction.extracted.some((f) => f.toLowerCase().includes('short bullet points'))).toBe(true);

      const savedFacts = getTopMemories(mockDb, 5);
      expect(savedFacts.length).toBeGreaterThan(0);
      expect(savedFacts.some((f) => f.toLowerCase().includes('short bullet points'))).toBe(true);
    });

    it('(c) next chat turn successfully injects the extracted fact into the system prompt', async () => {
      saveMemoryFacts(mockDb, ['User prefers: Always use TypeScript and short bullet points'], 0.98);

      const activeFacts = getTopMemories(mockDb, 5);
      expect(activeFacts.length).toBeGreaterThan(0);
      const preamble = formatMemoriesForPrompt(activeFacts);
      expect(preamble).toContain('User Preferences:');
      expect(preamble).toContain('Always use TypeScript');

      const tokens: string[] = [];
      let donePayload: any = null;

      const res = await processChatStream(
        mockDb,
        { query: 'How should we write components?' },
        (t) => tokens.push(t.delta),
        (done) => { donePayload = done; },
        { tier: 'CPU_LITE', modelConfig: { llmEnabled: false, topKChunks: 2 } } as any
      );

      expect(res.systemPromptUsed).toBeDefined();
      expect(res.systemPromptUsed).toContain('User Preferences:');
      expect(res.systemPromptUsed).toContain('Always use TypeScript');
    });
  });
});

