import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';
import { VectorStore } from '../src/main/db/vector-store.js';
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gb-privacy-proof-'));
const vault = path.join(root, 'vault'), outside = path.join(root, 'vault-backup');
fs.mkdirSync(vault); fs.mkdirSync(outside);
const modelsDir = path.join(root, 'models'); fs.mkdirSync(modelsDir);
const note = path.join(vault, 'note.md'), secret = path.join(outside, 'private.txt');
fs.writeFileSync(note, 'Astronomy private local source'); fs.writeFileSync(secret, 'OUTSIDE MUST REMAIN UNCHANGED');
fs.symlinkSync(outside, path.join(vault, 'escape'), 'junction');
const dbPath = path.join(root, 'brain.sqlite'), store = new VectorStore(dbPath);

const worker = new Worker(new URL('../out/main/workers/rag-worker.js', import.meta.url), {
  env: { ...process.env, OPENROUTER_API_KEY: 'privacy-regression-sentinel' }
});
let id = 0;
function request(type, payload, responseType) {
  const requestId = ++id, streamId = `proof-${requestId}`;
  return new Promise((resolve, reject) => {
    const tokens = []; const timer = setTimeout(() => finish(new Error(`${type} timeout`)), 20000);
    function finish(error, value) { clearTimeout(timer); worker.off('message', receive); worker.off('error', fail); error ? reject(error) : resolve(value); }
    function fail(error) { finish(error); }
    function receive(msg) {
      if (type !== 'INIT' && msg.id !== requestId && msg.streamId !== streamId) return;
      if (msg.type === 'ERROR') finish(new Error(msg.error));
      else if (msg.type === 'CHAT_TOKEN') tokens.push(msg.payload.delta);
      else if (msg.type === responseType) finish(null, type === 'CHAT_ASK' ? { ...msg.payload, text: tokens.join('') } : msg.payload);
    }
    worker.on('message', receive); worker.on('error', fail);
    worker.postMessage({ type, id: requestId, streamId, payload: { ...payload, streamId } });
  });
}
async function blocked(type, targetPath, extra = {}) {
  await assert.rejects(request(type, { targetPath, content: 'UNAUTHORIZED', ...extra }, type === 'READ_FILE' ? 'READ_FILE_RESULT' : 'WRITE_FILE_RESULT'), /Access denied|Path traversal blocked/);
}
try {
  const ready = await request('INIT', { options: { dbPath, modelsDir, forceGpu: false, forceTotalMemBytes: 4 * 1024 ** 3 } }, 'READY');
  assert.equal(ready.activeProfile.tier, 'SEARCH_ONLY');
  console.log('REAL_WORKER_READY', ready.activeProfile.tier);
  await blocked('READ_FILE', note, { allowedRoots: [root] });
  await blocked('WRITE_FILE', note);
  console.log('NO_WATCHED_ROOTS read/write denied; supplied roots ignored');
  store.db.prepare('INSERT INTO watched_folders (abs_path, is_enabled) VALUES (?, 1)').run(vault);
  assert.equal((await request('READ_FILE', { targetPath: note }, 'READ_FILE_RESULT')).content, 'Astronomy private local source');
  await request('WRITE_FILE', { targetPath: note, content: 'Astronomy updated on physical disk' }, 'WRITE_FILE_RESULT');
  assert.equal(fs.readFileSync(note, 'utf8'), 'Astronomy updated on physical disk');
  assert.equal(fs.readFileSync(note + '.bak', 'utf8'), 'Astronomy private local source');
  console.log('AUTHORIZED_WRITE_BYTES', fs.statSync(note).size, 'BACKUP_BYTES', fs.statSync(note + '.bak').size);
  const nested = path.join(vault, 'new', 'nested.md');
  await request('WRITE_FILE', { targetPath: nested, content: 'Nested real file' }, 'WRITE_FILE_RESULT');
  assert.equal(fs.readFileSync(nested, 'utf8'), 'Nested real file');
  for (const target of [secret, path.join(vault, '..', 'vault-backup', 'private.txt'), path.join(vault, 'escape', 'private.txt'), path.join(vault, 'escape', 'new', 'file.txt')]) {
    await blocked('READ_FILE', target); await blocked('WRITE_FILE', target);
  }
  console.log('OUTSIDE_SIBLING_AND_JUNCTION read/write denied');
  fs.unlinkSync(note + '.bak'); fs.linkSync(secret, note + '.bak');
  await blocked('WRITE_FILE', note);
  await blocked('READ_FILE', note + '.bak');
  fs.unlinkSync(note + '.bak');
  // Companion links must not redirect writes or reads outside the vault.
  const binary = path.join(vault, 'document.pdf'); fs.writeFileSync(binary, Buffer.from([0x25,0x50,0x44,0x46]));
  fs.linkSync(secret, binary + '.ghost.md');
  await blocked('WRITE_FILE', binary);
  await blocked('READ_FILE', binary);
  fs.unlinkSync(binary + '.ghost.md');

  console.log('HARDLINK_BACKUP_AND_COMPANION reads/writes denied');
  await request('INDEX_FOLDER', { folderPath: vault }, 'INDEX_DONE');
  const count = store.db.prepare('SELECT count(*) AS n FROM vector_embeddings').get().n;
  assert.ok(count > 0); console.log('REAL_SQLITE_VECTOR_ROWS', count);
  const chat = await request('CHAT_ASK', { query: 'Astronomy', allowOnlineFallback: true }, 'CHAT_DONE');
  assert.ok(chat.text.includes('Astronomy updated on physical disk'));
  assert.ok(chat.text.includes('Cloud inference is disabled'));
  assert.notEqual(chat.tier, 'ONLINE_FREE_FALLBACK');
  // Check the actual built runtime has no cloud API implementation or credential loading.
  const built = fs.readFileSync(new URL('../out/main/workers/rag-worker.js', import.meta.url), 'utf8');
  assert.doesNotMatch(built, /openrouter\.ai|OPENROUTER_API_KEY|loadDesktopEnv|streamOpenRouterFallback/);
  console.log('CHAT_WITH_KEY_AND_FALLBACK_FLAG local SQLite excerpts; built worker contains no cloud API path');
  store.db.prepare('UPDATE watched_folders SET is_enabled = 0').run();
  await blocked('READ_FILE', note); await blocked('WRITE_FILE', note);
  assert.equal(fs.readFileSync(secret, 'utf8'), 'OUTSIDE MUST REMAIN UNCHANGED');
  console.log('DISABLED_ROOT read/write denied; outside file unchanged');
  console.log('PASS real worker, real files, real SQLite; no mocked I/O');
} finally {
  await worker.terminate(); store.close(); console.log('PROOF_DIRECTORY', root);
}
