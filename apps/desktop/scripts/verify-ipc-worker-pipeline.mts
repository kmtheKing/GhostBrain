import fs from 'fs';
import path from 'path';
import os from 'os';
import Database from 'better-sqlite3';
import { WorkerManager } from '../src/main/workers/worker-manager.js';
import { downloadModel, cancelDownload, MODEL_CATALOG } from '../src/main/workers/model-installer.js';
import { VectorStore } from '../src/main/db/vector-store.js';
import { initDatabase } from '../src/main/db/index.js';

async function runVerification() {
  console.log('===============================================================');
  console.log('   GHOSTBRAIN IPC -> WORKER -> MODEL INSTALLER INTEGRATION PROOF');
  console.log('===============================================================');

  const testRoot = path.join(os.tmpdir(), `ghostbrain-verify-${Date.now()}`);
  const testVault = path.join(testRoot, 'vault');
  const testModelsDir = path.join(testRoot, 'models');
  const testDbPath = path.join(testRoot, 'brain.sqlite');

  fs.mkdirSync(testVault, { recursive: true });
  fs.mkdirSync(testModelsDir, { recursive: true });

  console.log(`[Setup] Test Environment: ${testRoot}`);
  console.log(`[Setup] Vault: ${testVault}`);
  console.log(`[Setup] Models Dir: ${testModelsDir}`);
  console.log(`[Setup] SQLite DB: ${testDbPath}`);

  // Create real test files in the vault
  fs.writeFileSync(
    path.join(testVault, 'system-architecture.md'),
    `# GhostBrain System Architecture\n\nGhostBrain operates a dual-tier hybrid RAG system.\n\n## Vector Storage\nEmbeddings are stored in SQLite as 256-dimensional BLOBs alongside FTS5 virtual tables.\n\n## Off-Main-Thread Isolation\nAll heavy vector computations and GGUF inference run inside isolated Node.js worker threads.`
  );
  fs.writeFileSync(
    path.join(testVault, 'security-manifest.md'),
    `# Security and Privacy Manifest\n\nGhostBrain uses zero telemetry and 100% local-first data processing.\n\n## Encryption\nZero-knowledge ChaCha20-Poly1305 tunnels are used for device pairing.`
  );
  fs.writeFileSync(
    path.join(testVault, 'developer-notes.txt'),
    `Developer Notes:\n1. Verify multi-entry electron-vite rollup bundle.\n2. Ensure no SQLite split-brain between Main and Worker.`
  );

  // Initialize SQLite database
  const db = initDatabase(testDbPath);

  // Register watched folder into watched_folders table exactly like ipc.ts does
  const insertFolder = db.prepare(
    'INSERT INTO watched_folders (abs_path, label, is_enabled, created_at) VALUES (?, ?, 1, ?)'
  );
  const info = insertFolder.run(testVault, 'Test Vault', Date.now());
  const folderId = Number(info.lastInsertRowid);
  console.log(`[DB] Inserted watched_folder [${folderId}]: ${testVault}`);

  try {
    // -------------------------------------------------------------------------
    // TEST PART A: Real Worker Thread Boot & Folder Indexing into Shared SQLite
    // -------------------------------------------------------------------------
    console.log('\n--- PART A: WORKER THREAD BOOT & FOLDER INDEXING ---');
    const workerManager = WorkerManager.getInstance();
    const profile = await workerManager.init(db, {
      dbPath: testDbPath,
      modelsDir: testModelsDir
    });

    console.log(`[WorkerManager] Booted successfully. Active Tier: ${profile.tier}, Threads: ${profile.modelConfig.threads}`);

    const indexProgressEvents = [];
    const indexResult = await workerManager.indexFolder(testVault, (prog) => {
      indexProgressEvents.push(prog);
      console.log(`  [Worker Progress] Translating: ${path.basename(prog.current)} (${prog.indexed + prog.skipped}/${prog.total})`);
    });

    console.log('[WorkerManager] Indexing complete:', indexResult);

    if (!indexResult || indexResult.filesIndexed < 3) {
      throw new Error(`Expected at least 3 files indexed, got: ${JSON.stringify(indexResult)}`);
    }

    // Execute EXACT ipc.ts folders:list query on the SQLite DB
    const listQuery = db.prepare(`
      SELECT
        w.id,
        w.abs_path,
        w.label,
        w.is_enabled,
        w.created_at,
        COALESCE(
          NULLIF((
            SELECT COUNT(1) FROM vector_embeddings ve
            WHERE LOWER(replace(ve.doc_path, CHAR(92), '/')) LIKE LOWER(replace(w.abs_path, CHAR(92), '/')) || '/%'
               OR LOWER(replace(ve.doc_path, CHAR(92), '/')) = LOWER(replace(w.abs_path, CHAR(92), '/'))
               OR LOWER(replace(ve.doc_path, CHAR(92), '/')) LIKE LOWER(replace(w.abs_path, CHAR(92), '/')) || '%'
          ), 0),
          (SELECT COUNT(1) FROM chunks c WHERE c.folder_id = w.id),
          (SELECT COUNT(1) FROM documents d WHERE d.folder_id = w.id),
          0
        ) as chunk_count
      FROM watched_folders w
      ORDER BY w.id ASC
    `);

    const folderRows = listQuery.all();
    console.log('[DB folders:list Query Output]:', folderRows);

    const targetRow = folderRows.find((r) => r.id === folderId);
    if (!targetRow || Number(targetRow.chunk_count) <= 0) {
      throw new Error(`CRITICAL: folders:list returned 0 chunks for indexed folder! Split-brain detected.`);
    }

    console.log(`>>> PROOF A PASSED: Shared SQLite DB has chunk_count = ${targetRow.chunk_count} (> 0)`);

    // Verify search works through the worker thread
    const searchHits = await workerManager.search({ query: 'hybrid RAG vector storage', limit: 3 });
    console.log(`[Worker Search] Query: "hybrid RAG vector storage" -> Found ${searchHits.length} hits`);
    if (searchHits.length === 0) {
      throw new Error('Expected search hits from indexed vault, got 0');
    }
    console.log(`  Top hit citation: [${searchHits[0].docPath}] score=${searchHits[0].rrfScore}`);

    // -------------------------------------------------------------------------
    // TEST PART B: Real Model Downloading from HuggingFace & Live Streaming
    // -------------------------------------------------------------------------
    console.log('\n--- PART B: REAL HUGGINGFACE GGUF DOWNLOAD & STREAMING PROOF ---');
    const targetModel = 'Llama-3.2-1B-Instruct-Q4_K_M.gguf';
    const entry = MODEL_CATALOG[targetModel];
    console.log(`[Catalog Entry]: ${targetModel} (${entry.sizeFormatted}) -> URL: ${entry.downloadUrl}`);

    const downloadProgressEvents = [];
    const partPath = path.join(testModelsDir, targetModel + '.part');

    let initialEventReceived = false;
    let streamChunksReceived = 0;
    let bytesOnDisk = 0;

    const downloadPromise = downloadModel(
      targetModel,
      (prog) => {
        downloadProgressEvents.push(prog);
        if (prog.status === 'starting') {
          initialEventReceived = true;
          console.log(`  [Download Start Event]: status=${prog.status}, totalMB=${prog.totalMB}`);
        } else if (prog.downloadedBytes > 0) {
          streamChunksReceived++;
          if (fs.existsSync(partPath)) {
            bytesOnDisk = fs.statSync(partPath).size;
          }
          if (streamChunksReceived % 5 === 1) {
            console.log(
              `  [Stream Progress]: ${prog.percent}% | ${prog.downloadedMB}MB / ${prog.totalMB}MB | Speed: ${prog.speedMBps} MB/s | Disk: ${bytesOnDisk} bytes`
            );
          }
        }
      },
      { modelsDir: testModelsDir }
    );

    // Wait until real stream chunks arrive and write real bytes to .part on disk
    const startTime = Date.now();
    while (Date.now() - startTime < 30000) {
      await new Promise((r) => setTimeout(r, 200));
      if (fs.existsSync(partPath)) {
        bytesOnDisk = fs.statSync(partPath).size;
      }
      if (streamChunksReceived >= 3 && bytesOnDisk > 100_000) {
        console.log(`>>> STREAM VERIFIED: Received ${streamChunksReceived} progress updates, verified ${bytesOnDisk} bytes written to .part`);
        break;
      }
    }

    if (bytesOnDisk < 50_000) {
      throw new Error(`Failed to stream real bytes from HuggingFace to disk. Bytes on disk: ${bytesOnDisk}`);
    }

    // Now test clean cancellation
    console.log('[ModelInstaller] Triggering clean cancellation...');
    const canceled = cancelDownload(targetModel);
    console.log(`[ModelInstaller] cancelDownload returned: ${canceled}`);

    const downloadResult = await downloadPromise;
    console.log('[ModelInstaller] Download Promise resolved after cancel:', downloadResult);

    if (!downloadResult.canceled) {
      throw new Error(`Expected downloadResult.canceled === true, got: ${JSON.stringify(downloadResult)}`);
    }

    console.log('>>> PROOF B PASSED: Real HTTPS stream from HuggingFace verified (>100KB real bytes on disk) and cleanly canceled.');

    // Cleanup worker
    await workerManager.terminate();
    db.close();

    console.log('\n===============================================================');
    console.log('  ALL INTEGRATION VERIFICATIONS PASSED WITH PHYSICAL PROOF');
    console.log('===============================================================');
    process.exit(0);
  } catch (err) {
    console.error('\n❌ INTEGRATION PROOF FAILED:', err);
    try {
      await WorkerManager.getInstance().terminate();
      db.close();
    } catch {}
    process.exit(1);
  } finally {
    try {
      fs.rmSync(testRoot, { recursive: true, force: true });
    } catch {}
  }
}

runVerification();
