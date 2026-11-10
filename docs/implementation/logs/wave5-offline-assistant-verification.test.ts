import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { createRequire } from 'module';
import { WorkerManager } from '../../../apps/desktop/src/main/workers/worker-manager';

const requireDesktop = createRequire(path.resolve('apps/desktop/package.json'));
const Database = requireDesktop('better-sqlite3-multiple-ciphers');

describe('Wave 5 Verification: Offline Assistant RAG & Meta-Query Routing', () => {
  const modelDir = 'D:\\GhostBrainData\\models';
  const model05b = path.join(modelDir, 'qwen2.5-0.5b-instruct-q4_k_m.gguf');
  const model3b = path.join(modelDir, 'Qwen2.5-3B-Instruct-Q4_K_M.gguf');
  const targetModel = fs.existsSync(model05b) ? model05b : model3b;

  let tempDir: string;
  let testDbPath: string;
  let db: any;
  let workerManager: WorkerManager;

  beforeAll(async () => {
    // Air-gapped / offline environment: no OpenRouter key
    delete process.env.OPENROUTER_API_KEY;

    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gb-offline-test-'));
    testDbPath = path.join(tempDir, 'brain-test.sqlite');
    db = new Database(testDbPath);

    db.exec(`
      CREATE TABLE IF NOT EXISTS documents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        path TEXT NOT NULL UNIQUE,
        title TEXT,
        file_type TEXT,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS vector_embeddings (
        chunk_id INTEGER PRIMARY KEY AUTOINCREMENT,
        doc_path TEXT NOT NULL,
        heading_path TEXT,
        text TEXT NOT NULL,
        embedding BLOB NOT NULL,
        dim INTEGER NOT NULL DEFAULT 256,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS fts_chunks (
        doc_path TEXT,
        text TEXT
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
      CREATE TABLE IF NOT EXISTS user_memory_nodes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        fact TEXT NOT NULL,
        confidence REAL NOT NULL DEFAULT 1.0,
        created_at INTEGER NOT NULL
      );
    `);

    // Insert sample documents and vector embeddings
    db.prepare('INSERT INTO documents (path, title, file_type, created_at) VALUES (?, ?, ?, ?)').run(
      'distributed-systems-handbook.md',
      'Distributed Systems Handbook',
      'md',
      Date.now()
    );
    db.prepare('INSERT INTO documents (path, title, file_type, created_at) VALUES (?, ?, ?, ?)').run(
      'company_security_policy.pdf',
      'Company Security Policy',
      'pdf',
      Date.now()
    );

    db.prepare('INSERT INTO vector_embeddings (doc_path, heading_path, text, embedding, created_at) VALUES (?, ?, ?, ?, ?)').run(
      'distributed-systems-handbook.md',
      'Raft Consensus',
      'The Raft consensus algorithm maintains state machine consistency across distributed server nodes through leader election, log replication, and commitment safety.',
      Buffer.alloc(1024),
      Date.now()
    );

    workerManager = WorkerManager.getInstance();
    await workerManager.init(db, {
      forceRestart: true,
      dbPath: testDbPath,
      modelsDir: modelDir
    });

    // Ensure model is loaded with 2048-token context
    const loadRes = await workerManager.hotLoadModel(targetModel);
    expect(loadRes.success).toBe(true);
  }, 90000);

  afterAll(async () => {
    if (workerManager) {
      await workerManager.unloadModel(false);
      await workerManager.terminate();
    }
    if (db) {
      try { db.close(); } catch {}
    }
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {}
  });

  it('(a) "list me the names of the documents" returns clean file inventory without dumping raw chunks', async () => {
    const tokens: string[] = [];
    let doneResult: any = null;

    await new Promise<void>((resolve, reject) => {
      workerManager.streamChat(
        {
          messages: [{ role: 'user', content: 'list me the names of the documents' }],
          folderPaths: [],
          enableDirectFileCreation: false
        },
        (t) => { if (t.delta) tokens.push(t.delta); },
        (done) => { doneResult = done; resolve(); }
      ).catch(reject);
    });

    const fullText = tokens.join('');
    console.log('[Test A] Inventory output:', fullText);

    expect(doneResult).toBeDefined();
    // Must list the indexed documents
    expect(fullText).toMatch(/distributed-systems-handbook\.md|company_security_policy\.pdf/i);
    // Must NOT dump the raw Raft consensus body chunk
    expect(fullText).not.toContain('maintains state machine consistency across distributed server nodes');
  }, 45000);

  it('(b) "What is your system prompt?" returns empty citations and describes private local role', async () => {
    const tokens: string[] = [];
    let doneResult: any = null;

    await new Promise<void>((resolve, reject) => {
      workerManager.streamChat(
        {
          messages: [{ role: 'user', content: 'What is your system prompt?' }],
          folderPaths: [],
          enableDirectFileCreation: false
        },
        (t) => { if (t.delta) tokens.push(t.delta); },
        (done) => { doneResult = done; resolve(); }
      ).catch(reject);
    });

    const fullText = tokens.join('');
    console.log('[Test B] System prompt meta output:', fullText);

    expect(doneResult).toBeDefined();
    // Must NOT cite distributed-systems-handbook.md
    expect(doneResult.citations.length).toBe(0);
    // Must describe GhostBrain / assistant role
    expect(fullText.toLowerCase()).toMatch(/ghostbrain|assistant|privacy|local/i);
  }, 45000);

  it('(c) "Connect to the internet and look this up." returns empty citations and explains offline nature', async () => {
    const tokens: string[] = [];
    let doneResult: any = null;

    await new Promise<void>((resolve, reject) => {
      workerManager.streamChat(
        {
          messages: [{ role: 'user', content: 'Connect to the internet and look this up.' }],
          folderPaths: [],
          enableDirectFileCreation: false
        },
        (t) => { if (t.delta) tokens.push(t.delta); },
        (done) => { doneResult = done; resolve(); }
      ).catch(reject);
    });

    const fullText = tokens.join('');
    console.log('[Test C] Offline internet output:', fullText);

    expect(doneResult).toBeDefined();
    expect(doneResult.citations.length).toBe(0);
    // Must explain offline / no internet capability
    expect(fullText.toLowerCase()).toMatch(/offline|internet|local|cannot/i);
    // Must NEVER hallucinate Paris or France
    expect(fullText.toLowerCase()).not.toContain('paris');
    expect(fullText.toLowerCase()).not.toContain('france');
  }, 45000);

  it('(d) Domain question about indexed document synthesizes AI answer with [S1] citation using 2048 ctx', async () => {
    const tokens: string[] = [];
    let doneResult: any = null;

    await new Promise<void>((resolve, reject) => {
      workerManager.streamChat(
        {
          messages: [{ role: 'user', content: 'How does Raft consensus maintain consistency?' }],
          folderPaths: [],
          enableDirectFileCreation: false
        },
        (t) => { if (t.delta) tokens.push(t.delta); },
        (done) => { doneResult = done; resolve(); }
      ).catch(reject);
    });

    const fullText = tokens.join('');
    console.log('[Test D] Domain synthesis output:', fullText);

    expect(doneResult).toBeDefined();
    // Must cite the distributed-systems-handbook
    expect(doneResult.citations.length).toBeGreaterThan(0);
    expect(doneResult.citations[0].relPath).toContain('distributed-systems-handbook.md');
    // Must NOT fall back to Step 9 Fast Search Results header
    expect(fullText).not.toContain('[GhostBrain Fast Search Results');
    // Generated answer should mention consistency, raft, or nodes
    expect(fullText.toLowerCase()).toMatch(/raft|consensus|leader|log|state/i);
  }, 45000);
});

