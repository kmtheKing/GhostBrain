import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';
import { parentPort } from 'worker_threads';
import { profileHardware } from './hardware-profiler.js';
import { translateFileToMarkdown } from './file-translator.js';
import { safeWriteFile, safeReadFile, createFolderOrFile, assertSafePath } from './safe-write.js';
import { VectorStore } from '../db/vector-store.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let activeProfile = null;
let vectorStore = null;
let activeLlamaSession = null;
let activeLoadedModelPath = null;
let globalModelsDir = null;
let globalDbPath = null;

export function setModelsDirectory(dir) {
  globalModelsDir = dir;
}

export function getModelsDirectory() {
  if (globalModelsDir && fs.existsSync(globalModelsDir)) {
    return globalModelsDir;
  }
  try {
    const electron = require('electron');
    if (electron?.app?.getPath) {
      return path.join(electron.app.getPath('userData'), 'models');
    }
  } catch {}
  return globalModelsDir || path.join(os.homedir(), '.ghostbrain', 'models');
}

export function findLocalGgufModel(modelsDir = getModelsDirectory()) {
  if (fs.existsSync(modelsDir)) {
    try {
      const files = fs.readdirSync(modelsDir).filter((f) => f.endsWith('.gguf') && !f.endsWith('.part'));
      if (files.length > 0) {
        return path.join(modelsDir, files[0]);
      }
    } catch {}
  }
  return null;
}

export function getRuntimeStatus() {
  return { modelLoaded: Boolean(activeLlamaSession), modelPath: activeLoadedModelPath, tier: activeProfile?.tier || 'SEARCH_ONLY' };
}

export async function hotLoadModel(modelPath) {
  if (!modelPath || !fs.existsSync(modelPath)) return false;
  try {
    const llamaModule = await import('node-llama-cpp');
    if (!llamaModule || typeof llamaModule.getLlama !== 'function') return false;

    const gpuType = activeProfile?.gpu?.backend === 'cuda' ? 'cuda' : activeProfile?.gpu?.backend === 'vulkan' ? 'vulkan' : 'auto';
    let llama;
    try {
      llama = await llamaModule.getLlama({ gpu: gpuType });
    } catch {
      llama = await llamaModule.getLlama();
    }

    const model = await llama.loadModel({ modelPath, gpuLayers: activeProfile?.modelConfig?.gpuLayers ?? 0 });
    const context = await model.createContext({
      contextSize: activeProfile?.modelConfig?.ctxSize || 2048,
      threads: activeProfile?.modelConfig?.threads || 4
    });
    activeLlamaSession = new llamaModule.LlamaChatSession({
      contextSequence: context.getSequence()
    });
    activeLoadedModelPath = modelPath;

    if (activeProfile) {
      activeProfile.modelConfig.llmEnabled = true;
      activeProfile.modelConfig.model = path.basename(modelPath);
    }
    return true;
  } catch (err) {
    console.error('[RAG Worker] hotLoadModel failed:', err);
    throw err;
  }
}

export async function initWorker(options = {}) {
  activeProfile = await profileHardware(options);
  if (options.modelsDir) {
    globalModelsDir = options.modelsDir;
  }
  if (options.dbPath) {
    globalDbPath = options.dbPath;
    vectorStore = new VectorStore(options.dbPath);
  } else if (!vectorStore) {
    vectorStore = getVectorStore();
  }
  return { activeProfile, dbPath: globalDbPath || vectorStore?.dbPath };
}

export function setVectorStore(store) {
  vectorStore = store;
}

export function getVectorStore() {
  if (!vectorStore) {
    let dbPath = globalDbPath;
    if (!dbPath) {
      try {
        const electron = require('electron');
        if (electron?.app?.getPath) {
          dbPath = path.join(electron.app.getPath('userData'), 'data', 'brain.sqlite');
        }
      } catch {}
    }
    if (!dbPath) {
      dbPath = path.join(process.cwd(), 'brain.sqlite');
    }
    globalDbPath = dbPath;
    vectorStore = new VectorStore(dbPath);
  }
  return vectorStore;
}

/**
 * Retrieve active watched folders from SQLite database
 */
export function getWatchedFolders(dbOrStore) {
  try {
    const rawDb = dbOrStore?.db || dbOrStore || getVectorStore()?.db;
    if (rawDb && typeof rawDb.prepare === 'function') {
      const rows = rawDb.prepare('SELECT abs_path FROM watched_folders WHERE is_enabled = 1').all();
      return rows.map((r) => r.abs_path);
    }
  } catch {}
  return [];
}

/**
 * Workspace Tool: List all files in watched folders
 */
export function listWatchedFiles(folders = []) {
  const result = [];
  for (const folder of folders) {
    if (!fs.existsSync(folder)) continue;
    function walk(dir) {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isSymbolicLink() || entry.name.startsWith('.') || entry.name === 'node_modules') continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else {
          try {
            const stat = fs.statSync(full);
            result.push({
              path: full,
              relPath: path.relative(folder, full),
              size: stat.size,
              ext: path.extname(entry.name).toLowerCase()
            });
          } catch {}
        }
      }
    }
    walk(folder);
  }
  return result;
}

/**
 * Workspace Tool: Summarize file
 */
export async function summarizeFile(filePath, allowedRoots = []) {
  const fileData = await safeReadFile(filePath, allowedRoots);
  const lines = fileData.content.split('\n');
  const headings = lines.filter((l) => l.trim().startsWith('#')).slice(0, 10);
  const preview = lines.slice(0, 25).join('\n').slice(0, 500);

  return {
    path: filePath,
    type: fileData.type,
    lineCount: lines.length,
    charCount: fileData.content.length,
    headings,
    summary: `### Executive Summary: ${path.basename(filePath)}\n- **Document Type:** ${fileData.type}\n- **Length:** ${lines.length} lines (${fileData.content.length} bytes)\n- **Structure & Headings:**\n${headings.map((h) => `  ${h}`).join('\n') || '  *(No markdown headings)*'}\n\n**Initial Excerpt:**\n\`\`\`\n${preview}\n\`\`\``
  };
}

/**
 * Recursively scan and index any local folder into SQLite FTS5 + 256-dim BLOB vectors
 */
export async function indexFolder(folderPath, onProgress, customStore = null) {
  const store = customStore || getVectorStore();
  const startTime = Date.now();
  let filesIndexed = 0;
  let filesSkipped = 0;

  const validExtensions = new Set([
    '.pdf', '.docx', '.xlsx', '.xls', '.csv', '.html', '.htm',
    '.md', '.markdown', '.txt', '.js', '.ts', '.jsx', '.tsx',
    '.py', '.json', '.yaml', '.yml', '.c', '.cpp', '.java', '.go', '.rs'
  ]);

  function scanDir(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    let files = [];
    for (const entry of entries) {
      if (entry.isSymbolicLink() || entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        files = files.concat(scanDir(fullPath));
      } else {
        const ext = path.extname(entry.name).toLowerCase();
        if (validExtensions.has(ext)) {
          files.push(fullPath);
        }
      }
    }
    return files;
  }

  folderPath = fs.realpathSync.native(folderPath);
  if (!fs.statSync(folderPath).isDirectory()) throw new Error(`Not a directory: ${folderPath}`);
  const allFiles = scanDir(folderPath);
  const present = new Set(allFiles.map(file => path.resolve(file)));
  // Reconcile removed/renamed/unsupported paths in all search representations.
  const known = store.db.prepare('SELECT path AS doc_path FROM documents WHERE path IS NOT NULL UNION SELECT doc_path FROM vector_embeddings UNION SELECT doc_path FROM fts_chunks').all();
  const removed = known.filter(row => {
    const absolute = path.resolve(row.doc_path);
    const rel = path.relative(folderPath, absolute);
    return rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel) && !present.has(absolute);
  });
  store.db.transaction(() => {
    for (const row of removed) {
      store.db.prepare('DELETE FROM vector_embeddings WHERE doc_path = ?').run(row.doc_path);
      store.db.prepare('DELETE FROM fts_chunks WHERE doc_path = ?').run(row.doc_path);
      store.db.prepare('DELETE FROM chunks WHERE document_id IN (SELECT id FROM documents WHERE path = ?)').run(row.doc_path);
      store.db.prepare('DELETE FROM documents WHERE path = ?').run(row.doc_path);
    }
  })();
  const failures = [];

  for (const filePath of allFiles) {
    try {
      if (typeof store.canSkipByMtime === 'function' && store.canSkipByMtime(filePath)) {
        filesSkipped++;
        if (onProgress) {
          onProgress({ current: filePath, total: allFiles.length, indexed: filesIndexed, skipped: filesSkipped });
        }
        continue;
      }

      const translated = await translateFileToMarkdown(filePath);
      const res = await store.indexDocument(filePath, translated.markdown, translated.title, translated.type);
      if (res.skipped) {
        filesSkipped++;
      } else {
        filesIndexed++;
      }
      if (onProgress) {
        onProgress({ current: filePath, total: allFiles.length, indexed: filesIndexed, skipped: filesSkipped });
      }
    } catch (err) {
      failures.push(new Error(`Failed to index ${filePath}: ${err.stack || err.message}`));
    }
  }

  if (failures.length) throw new AggregateError(failures, failures.map(error => error.message).join('\n'));
  const durationMs = Date.now() - startTime;
  return {
    removedFiles: removed.length,
    folderPath,
    totalFiles: allFiles.length,
    filesIndexed,
    filesSkipped,
    durationMs
  };
}

/**
 * Execute Hybrid RRF Search across FTS5 and 256-dim BLOB vectors (<50ms)
 */
export function executeSearch(dbOrStore, payload, profile = activeProfile) {
  const limit = payload.limit || profile?.modelConfig?.topKChunks || 5;
  if (dbOrStore && typeof dbOrStore.search === 'function') {
    return dbOrStore.search(payload.query || '', limit);
  }
  if (dbOrStore && typeof dbOrStore.prepare === 'function') {
    try {
      const rows = dbOrStore.prepare('SELECT chunk_id, doc_path, heading_path, text FROM vector_embeddings LIMIT ?').all(limit);
      return {
        hits: rows.map((r, i) => ({
          chunkId: r.chunk_id || i + 1,
          docPath: r.rel_path || r.doc_path || 'unknown',
          headingPath: r.heading_path,
          text: r.text,
          rrfScore: r.score || 1.0,
          tag: `[S${i + 1}]`
        })),
        latencyMs: 1
      };
    } catch {
      return { hits: [], latencyMs: 0 };
    }
  }
  if (dbOrStore === null) {
    return { hits: [], latencyMs: 0 };
  }
  const store = getVectorStore();
  if (store && typeof store.search === 'function') {
    return store.search(payload.query || '', limit);
  }
  return { hits: [], latencyMs: 0 };
}

/**
 * Continuous Personal Assistant Chat Stream with Sandboxed Workspace Tools and Thought Steps
 */
export async function processChatStream(dbOrStore, payload, onToken, onDone, profile = activeProfile, onThought = null) {
  const startTime = Date.now();
  const streamId = payload.streamId || ('stream_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7));
  const currentProfile = profile || (await initWorker()).activeProfile;
  const topK = currentProfile.modelConfig?.topKChunks || 5;
  const rawQuery = (payload.query || '').trim();

  const emitThought = (step) => {
    if (typeof onThought === 'function') {
      try {
        onThought(step);
      } catch {}
    }
  };

  emitThought('🔍 Scanning watched folders and workspace files...');

  const watchedFolders = getWatchedFolders(dbOrStore);

  // 1. Tool Intent Detection: List Files / What's in the folder
  if (
    /^(?:list|show|get)\s+(?:all\s+)?(?:watched\s+)?files/i.test(rawQuery) ||
    /(?:what(?:'?s|\s+is)\s+(?:in\s+the|inside)\s+(?:f[lo]+der|directory|workspace))/i.test(rawQuery)
  ) {
    emitThought('📂 Querying watched directories for file inventory...');
    const files = listWatchedFiles(watchedFolders);
    emitThought(`📄 Found ${files.length} indexed files in workspace.`);
    emitThought('🧠 Formulating response...');

    let text = `### Watched Workspace Files (${files.length} found)\n\n`;
    if (files.length === 0) {
      text += 'No files are currently found in your watched directories. Add folders in the sidebar to index your codebase or notes.';
    } else {
      files.slice(0, 30).forEach((f, idx) => {
        text += `${idx + 1}. **${f.relPath}** (${(f.size / 1024).toFixed(1)} KB) - \`${f.ext}\`\n`;
      });
      if (files.length > 30) {
        text += `\n*...and ${files.length - 30} more files.*`;
      }
    }

    for (const w of text.split(/(\s+)/)) {
      if (w) onToken({ streamId, delta: w });
    }

    onDone({
      streamId,
      citations: [],
      latencyMs: Date.now() - startTime,
      tier: currentProfile.tier
    });
    return { streamId, totalLatency: Date.now() - startTime };
  }

  // 2. Tool Intent Detection: Summarize File
  const summarizeMatch = rawQuery.match(/^(?:summarize|overview|inspect)\s+(?:file\s+)?["']?([^"'\n]+)["']?/i);
  if (summarizeMatch && summarizeMatch[1]) {
    const targetFile = summarizeMatch[1].trim();
    emitThought(`📄 Reading file for summarization: ${path.basename(targetFile)}...`);
    try {
      const summaryResult = await summarizeFile(targetFile, watchedFolders);
      emitThought('🧠 Synthesizing executive summary...');

      for (const w of summaryResult.summary.split(/(\s+)/)) {
        if (w) onToken({ streamId, delta: w });
      }

      onDone({
        streamId,
        citations: [{ chunkId: 1, documentId: 1, relPath: targetFile, score: 1.0, tag: '[S1]' }],
        latencyMs: Date.now() - startTime,
        tier: currentProfile.tier
      });
      return { streamId, totalLatency: Date.now() - startTime };
    } catch (err) {
      emitThought(`⚠️ Summarization note: ${err.message}`);
      throw err;
    }
  }

  // 3. Tool Intent Detection: Write File / Create File
  const writeMatch = rawQuery.match(/^(?:write|create|save|update)\s+file\s+["']?([^"'\s]+)["']?\s*(?:with content[:\s]+([\s\S]+))?/i);
  if (writeMatch && writeMatch[1]) {
    const targetFile = writeMatch[1].trim();
    const content = writeMatch[2] ? writeMatch[2].trim() : `// Created by GhostBrain on ${new Date().toISOString()}\n`;
    emitThought(`✍️ Validating path and writing file: ${path.basename(targetFile)}...`);

    try {
      const writeResult = await safeWriteFile(targetFile, content, watchedFolders);
      emitThought(writeResult.isCompanion ? '🛡️ Binary protected, generated .ghost.md companion.' : '🛡️ Created .bak backup for safety.');
      emitThought('🧠 Formulating confirmation...');

      const responseText = `### Safe Write Operation Completed\n- **Target:** \`${writeResult.path}\`\n- **Status:** ${writeResult.message}\n- **Companion Mode:** ${writeResult.isCompanion ? 'Yes (.ghost.md)' : 'No (Direct write with .bak backup)'}\n\nYour file is securely persisted.`;

      for (const w of responseText.split(/(\s+)/)) {
        if (w) onToken({ streamId, delta: w });
      }

      onDone({
        streamId,
        citations: [{ chunkId: 1, documentId: 1, relPath: writeResult.path, score: 1.0, tag: '[S1]' }],
        latencyMs: Date.now() - startTime,
        tier: currentProfile.tier
      });
      return { streamId, totalLatency: Date.now() - startTime };
    } catch (err) {
      emitThought(`❌ Write blocked: ${err.message}`);
      const errText = `Could not write file: ${err.message}`;
      for (const w of errText.split(/(\s+)/)) {
        if (w) onToken({ streamId, delta: w });
      }
      onDone({
        streamId,
        citations: [],
        latencyMs: Date.now() - startTime,
        tier: currentProfile.tier
      });
      return { streamId, totalLatency: Date.now() - startTime };
    }
  }

  // 4. Hybrid RRF Search across FTS5 and BLOB vectors
  let hits = [];
  let searchLatency = 0;
  if (dbOrStore && typeof dbOrStore.search === 'function') {
    const res = dbOrStore.search(rawQuery, topK);
    hits = res.hits || [];
    searchLatency = res.latencyMs || 0;
  } else if (dbOrStore && typeof dbOrStore.prepare === 'function') {
    try {
      const rows = dbOrStore.prepare('SELECT chunk_id, doc_path, heading_path, text FROM vector_embeddings LIMIT ?').all(topK);
      hits = rows.map((r, i) => ({
        chunkId: r.chunk_id || i + 1,
        docPath: r.rel_path || r.doc_path || 'unknown',
        headingPath: r.heading_path,
        text: r.text,
        rrfScore: r.score || 1.0,
        tag: `[S${i + 1}]`
      }));
      searchLatency = 1;
    } catch {
      hits = [];
    }
  } else if (dbOrStore === undefined) {
    const res = getVectorStore().search(rawQuery, topK);
    hits = res.hits || [];
    searchLatency = res.latencyMs || 0;
  }

  if (hits.length > 0) {
    emitThought(`📄 Retrieved ${hits.length} relevant context chunks from vault (${searchLatency}ms)...`);
    emitThought('🧠 Synthesizing answer with source citations...');
  } else {
    emitThought('🧠 Formulating response as continuous personal assistant...');
  }

  // 5. Build dynamic workspace context prompt (watched folders, file inventory, search citations)
  const fileInventory = listWatchedFiles(watchedFolders);
  const inventoryList = fileInventory
    .slice(0, 100)
    .map((f) => `- ${f.relPath} (${f.ext || 'file'}, ${Math.round(f.size / 1024)} KB)`)
    .join('\n');

  let dynamicSystemPrompt = `You are GhostBrain, a private offline personal assistant and second brain.
You have direct read access to the user's watched local directories and hybrid SQLite index.

Watched Directories:
${watchedFolders.length > 0 ? watchedFolders.map((w) => `- ${w}`).join('\n') : 'No directories watched yet.'}

Current Indexed Files in Watched Vault (${fileInventory.length} total files):
${inventoryList || '(No files indexed in watched directories yet)'}
`;

  if (hits.length > 0) {
    const contextText = hits.map((h, i) => `[S${i + 1}] File: ${h.docPath}${h.headingPath ? ' (' + h.headingPath + ')' : ''}\n${h.text}`).join('\n\n');
    dynamicSystemPrompt += `\nRelevant Vault Excerpts:\n${contextText}\n\nAnswer the user's question accurately. When citing information from the excerpts, cite them using [S1], [S2] tags.`;
  }

  // 6. Try Local Installed GGUF via node-llama-cpp
  let localModelWorked = false;
  if (!activeLlamaSession) {
    const foundModel = findLocalGgufModel();
    if (foundModel) {
      await hotLoadModel(foundModel);
    }
  }

  if (activeLlamaSession) {
    try {
      emitThought(`🧠 Running local GGUF synthesis (${path.basename(activeLoadedModelPath || 'model')})...`);
      const prompt = `${dynamicSystemPrompt}\n\nUser Question: ${rawQuery}\n\nAnswer:`;

      let receivedAny = false;
      const generation = new AbortController();
      const deadline = setTimeout(() => generation.abort(new Error('Local inference exceeded 60 seconds')), 60000);
      try {
        await activeLlamaSession.prompt(prompt, {
          signal: generation.signal,
          maxTokens: 256,
          onTextChunk(chunk) {
            if (chunk && !generation.signal.aborted) {
              receivedAny = true;
              onToken({ streamId, delta: chunk });
            }
          }
        });
      } finally {
        clearTimeout(deadline);
      }
      if (!receivedAny) throw new Error('Local model returned no text');
      if (receivedAny) {
        localModelWorked = true;
      }
    } catch (err) {
      throw err;
    }
  }

  if (localModelWorked) {
    const citations = hits.map((hit, idx) => ({
      chunkId: hit.chunkId,
      documentId: hit.chunkId,
      relPath: hit.docPath,
      score: hit.rrfScore,
      tag: `[S${idx + 1}]`,
      headingPath: hit.headingPath || null
    }));

    onDone({
      streamId,
      citations,
      latencyMs: Date.now() - startTime,
      tier: currentProfile.tier
    });
    return { streamId, totalLatency: Date.now() - startTime };
  }

  // 8. Offline without local model installed and no online fallback available
  emitThought('⚡ Offline / No local model: Generating RRF file citations and setup guide...');
  let responseText = '';

  if (hits.length > 0) {
    responseText = `[GhostBrain Fast Search Results - Vault Search]\nFound ${hits.length} relevant document excerpt(s) in ${searchLatency}ms:\n\n`;
    hits.forEach((hit, idx) => {
      const heading = hit.headingPath ? ` (${hit.headingPath})` : '';
      const preview = hit.text.length > 240 ? hit.text.slice(0, 240) + '...' : hit.text;
      responseText += `[S${idx + 1}] **${hit.docPath}**${heading}:\n"${preview}"\n\n`;
    });
    responseText += `Local inference is unavailable. Install a local model in Settings to generate answers. Cloud inference is disabled.`;
  } else {
    responseText = `No indexed document chunks matched this query. Local inference is unavailable. Add watched folders or install a local model in Settings. Cloud inference is disabled.`;
  }

  for (const word of responseText.split(/(\s+)/)) {
    if (word) onToken({ streamId, delta: word });
  }

  const citations = hits.map((hit, idx) => ({
    chunkId: hit.chunkId,
    documentId: hit.chunkId,
    relPath: hit.docPath,
    score: hit.rrfScore,
    tag: `[S${idx + 1}]`,
    headingPath: hit.headingPath || null
  }));

  onDone({
    streamId,
    citations,
    latencyMs: Date.now() - startTime,
    tier: currentProfile.tier
  });

  return { streamId, totalLatency: Date.now() - startTime };
}

// Background Worker Thread Message Dispatcher
if (parentPort) {
  parentPort.on('message', async (msg) => {
    try {
      switch (msg.type) {
        case 'INIT': {
          const res = await initWorker(msg.payload?.options);
          parentPort.postMessage({ type: 'READY', payload: res });
          break;
        }
        case 'GET_RUNTIME_STATUS': {
          parentPort.postMessage({ type: 'RUNTIME_STATUS', id: msg.id, payload: getRuntimeStatus() });
          break;
        }
        case 'HOT_LOAD_MODEL': {
          const ok = await hotLoadModel(msg.payload.modelPath);
          parentPort.postMessage({ type: 'HOT_LOAD_DONE', id: msg.id, payload: { success: ok } });
          break;
        }
        case 'INDEX_FOLDER': {
          const result = await indexFolder(msg.payload.folderPath, (prog) => {
            parentPort.postMessage({ type: 'INDEX_PROGRESS', id: msg.id, payload: prog });
          });
          parentPort.postMessage({ type: 'INDEX_DONE', id: msg.id, payload: result });
          break;
        }
        case 'SEARCH': {
          const result = executeSearch(getVectorStore(), msg.payload);
          parentPort.postMessage({ type: 'SEARCH_RESULT', id: msg.id, payload: result });
          break;
        }
        case 'READ_FILE': {
          const result = await safeReadFile(msg.payload.targetPath, getWatchedFolders(getVectorStore()));
          parentPort.postMessage({ type: 'READ_FILE_RESULT', id: msg.id, payload: result });
          break;
        }
        case 'WRITE_FILE': {
          const result = await safeWriteFile(msg.payload.targetPath, msg.payload.content, getWatchedFolders(getVectorStore()));
          parentPort.postMessage({ type: 'WRITE_FILE_RESULT', id: msg.id, payload: result });
          break;
        }
        case 'CHAT_ASK': {
          const streamId = msg.streamId;
          await processChatStream(
            getVectorStore(),
            msg.payload,
            (tok) => parentPort.postMessage({ type: 'CHAT_TOKEN', streamId, payload: tok }),
            (done) => parentPort.postMessage({ type: 'CHAT_DONE', streamId, payload: done }),
            activeProfile,
            (thought) => parentPort.postMessage({ type: 'THOUGHT_STEP', streamId, payload: thought })
          );
          break;
        }
      }
    } catch (err) {
      parentPort.postMessage({ type: 'ERROR', id: msg.id, streamId: msg.streamId, error: err.stack || err.message });
    }
  });
}
