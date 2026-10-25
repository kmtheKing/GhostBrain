import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { VectorStore } from '../src/main/db/vector-store.js';

// Isolated audit: no production database, models, credentials, or network calls.
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ghostbrain-core-audit-'));
const dbPath = path.join(root, 'brain.sqlite');
const store = new VectorStore(dbPath);
const worker = new Worker(new URL('../out/main/workers/rag-worker.js', import.meta.url));
let counter = 0;
function request(type, payload, responseType) {
  const id = ++counter;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => finish(new Error(`${type} timed out`)), 20000);
    function finish(error, value) {
      clearTimeout(timer);
      worker.off('message', receive);
      worker.off('error', fail);
      error ? reject(error) : resolve(value);
    }
    function fail(error) { finish(error); }
    function receive(message) {
      if (message.type === responseType && (message.id === id || type === 'INIT')) finish(null, message.payload);
      else if (message.type === 'ERROR' && message.id === id) finish(new Error(message.error));
    }
    worker.on('message', receive);
    worker.on('error', fail);
    worker.postMessage({ type, id, payload });
  });
}
try {
  const vault = path.join(root, 'vault');
  fs.mkdirSync(vault);
  const file = path.join(vault, 'note.md');
  fs.writeFileSync(file, '# Audit note\n\nOriginal astronomy information.');
  const ready = await request('INIT', { options: { dbPath, modelsDir: path.join(root, 'models'), forceGpu: false, forceTotalMemBytes: 4 * 1024 ** 3 } }, 'READY');
  console.log('WORKER_READY', ready.activeProfile.tier);
  console.log('INITIAL_INDEX', JSON.stringify(await request('INDEX_FOLDER', { folderPath: vault }, 'INDEX_DONE')));
  console.log('SEARCH_HITS', (await request('SEARCH', { query: 'astronomy' }, 'SEARCH_RESULT')).hits.length);
  fs.unlinkSync(file);
  await request('INDEX_FOLDER', { folderPath: vault }, 'INDEX_DONE');
  console.log('DELETED_FILE_VECTOR_ROWS', store.db.prepare('SELECT count(*) AS n FROM vector_embeddings WHERE doc_path = ?').get(file).n);
  const insert = store.db.prepare('INSERT INTO vector_embeddings (doc_path, text, embedding, created_at) VALUES (?, ?, ?, ?)');
  store.db.exec('DELETE FROM vector_embeddings; DELETE FROM fts_chunks;');
  for (let i = 0; i < 201; i++) insert.run(`document-${i}`, `record ${i}`, store.generate256Embedding(`record ${i}`), Date.now());
  const result = store.search('a query without any keyword entries', 250);
  console.log('VECTOR_ROWS', 201, 'LATE_DOCUMENT_SEARCHABLE', result.hits.some(hit => hit.docPath === 'document-200'));
  const chunks = store.chunkMarkdown('x'.repeat(20000));
  console.log('LONG_PARAGRAPH_MAX_CHUNK_CHARS', Math.max(...chunks.map(chunk => chunk.text.length)), 'EXPECTED_APPROX_MAX', 1024);
} finally {
  await worker.terminate();
  store.close();
  console.log('AUDIT_TEMP_DIRECTORY', root);
}
