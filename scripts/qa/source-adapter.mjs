import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import os from 'node:os';
import { createRequire, isBuiltin } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { EventEmitter } from 'node:events';

// Executes unmodified application modules. Electron, relay and child transport are
// explicit TEST ADAPTERS, not evidence of production Electron or OS-fork behavior.
export async function createSourceAdapter({ repo, temp, mode }) {
  const require = createRequire(path.join(repo, 'apps/desktop/package.json'));
  const typescript = require('typescript');
  const modules = new Map(), overrides = new Map(), traces = new Map();
  const handlers = new Map(), events = [], network = [], children = [];
  let rag, database;
  const inside = target => { const rel = path.relative(temp, path.resolve(String(target))); return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel)); };
  const writable = target => { if (!inside(target)) throw new Error(`QA refused source write outside temporary root: ${target}`); };
  const envFile = target => typeof target === 'string' && path.basename(target) === '.env';
  const writes = new Set(['writeFileSync', 'appendFileSync', 'mkdirSync', 'rmSync', 'rmdirSync', 'unlinkSync', 'truncateSync', 'createWriteStream']);
  const guardedFs = new Proxy(fs, { get(target, key) {
    if (key === 'existsSync') return p => !envFile(p) && target.existsSync(p);
    if (key === 'readFileSync') return (p, ...args) => { if (envFile(p)) throw new Error('QA disables .env discovery'); return target.readFileSync(p, ...args); };
    if (writes.has(key)) return (p, ...args) => { writable(p); return target[key](p, ...args); };
    if (key === 'renameSync' || key === 'copyFileSync') return (a, b, ...args) => { writable(b); if (key === 'renameSync') writable(a); return target[key](a, b, ...args); };
    return target[key];
  } });
  const isolatedEnv = { ...process.env, GHOSTBRAIN_FORCE_CPU: '1', OPENROUTER_API_KEY: mode === 'online' ? process.env.OPENROUTER_API_KEY || '' : 'privacy-regression-sentinel' };
  const isolatedProcess = { ...process, env: isolatedEnv, cwd: () => temp, send: undefined, on: process.on.bind(process), memoryUsage: process.memoryUsage.bind(process) };
  const context = vm.createContext({ console, process: isolatedProcess, Buffer, URL, URLSearchParams, TextDecoder, TextEncoder, AbortController, setTimeout, clearTimeout, setInterval, clearInterval, structuredClone, fetch: async (url, options) => {
    network.push({ url: String(url), mode });
    if (mode !== 'online' || String(url) !== 'https://openrouter.ai/api/v1/chat/completions') throw new Error('QA blocked network request');
    if (network.length > 20) throw new Error('QA network budget exhausted');
    return fetch(url, { ...options, signal: AbortSignal.any([options?.signal || new AbortController().signal, AbortSignal.timeout(30000)]) });
  } });
  context.global = context;
  function synthetic(key, exports) {
    if (!modules.has(key)) modules.set(key, new vm.SyntheticModule(Object.keys(exports), function () { for (const [name, value] of Object.entries(exports)) this.setExport(name, value); }, { context, identifier: key }));
    return modules.get(key);
  }
  const isolatedOs = { ...os, homedir: () => temp, tmpdir: () => temp };
  overrides.set('fs', { ...guardedFs, default: guardedFs });
  overrides.set('os', { ...isolatedOs, default: isolatedOs });
  const ipcMain = { handle: (channel, callback) => handlers.set(channel, callback), on() {} };
  const app = { getPath: () => temp, getVersion: () => 'qa-adapter' };
  overrides.set('electron', { ipcMain, app, dialog: { showOpenDialog: async () => ({ canceled: true, filePaths: [] }) }, BrowserWindow: class {} });
  const dbModule = path.join(repo, 'apps/desktop/src/main/db/index.js');
  overrides.set(dbModule, { getDatabase: () => database, getDatabasePath: () => path.join(temp, 'brain.sqlite') });
  overrides.set(path.join(repo, 'apps/desktop/src/main/tray.js'), { getPowerMode: () => 'balanced', setPowerMode() {}, isIndexingCurrentlyPaused: () => false });
  const relay = new EventEmitter(); Object.assign(relay, { setDatabase() {}, broadcastMessageToPeers() {}, broadcastClearToPeers() {} });
  overrides.set(path.join(repo, 'apps/desktop/src/main/relay-client.js'), { RelayClient: class { static getInstance() { return relay; } } });
  overrides.set(path.join(repo, 'apps/desktop/src/main/indexer/watcher.js'), { FolderWatcherManager: class {} });
  async function dispatch(child, message) {
    const reply = value => child.emit('message', value);
    try {
      const payload = message.payload || {};
      if (message.type === 'INIT') { const info = await rag.initWorker(payload.options); database = rag.getVectorStore().db; reply({ type: 'READY', payload: info }); }
      else if (message.type === 'GET_RUNTIME_STATUS') reply({ type: 'RUNTIME_STATUS', id: message.id, payload: rag.getRuntimeStatus(payload) });
      else if (message.type === 'INDEX_FOLDER') reply({ type: 'INDEX_DONE', id: message.id, payload: await rag.indexFolder(payload.folderPath) });
      else if (message.type === 'SEARCH') reply({ type: 'SEARCH_RESULT', id: message.id, payload: rag.executeSearch(rag.getVectorStore(), payload) });
      else if (message.type === 'HOT_LOAD_MODEL') reply({ type: 'HOT_LOAD_DONE', id: message.id, payload: await rag.hotLoadModel(payload.modelPath, payload.governorOptions) });
      else if (message.type === 'UNLOAD_MODEL') reply({ type: 'UNLOAD_MODEL_DONE', id: message.id, payload: { success: await rag.unloadModel() } });
      else if (message.type === 'CHAT_ASK') {
        let done;
        const trace = await rag.processChatStream(rag.getVectorStore(), payload, token => reply({ type: 'CHAT_TOKEN', streamId: message.streamId, payload: token }), value => { done = value; }, undefined, thought => reply({ type: 'THOUGHT_STEP', streamId: message.streamId, payload: thought }));
        traces.set(message.streamId, trace);
        reply({ type: 'CHAT_DONE', streamId: message.streamId, payload: done });
      } else throw new Error(`Unsupported QA transport message ${message.type}`);
    } catch (error) { reply({ type: 'ERROR', id: message.id, streamId: message.streamId, error: error.stack }); }
  }
  const transport = { fork() {
    const child = new EventEmitter(); child.pid = 'in-process-test-transport'; child.killed = false; child.stdout = null; child.stderr = null;
    child.send = message => { setImmediate(() => dispatch(child, message)); };
    child.kill = () => { child.killed = true; child.emit('exit', 0); return true; };
    children.push(child); return child;
  } };
  overrides.set('child_process', { ...(await import('node:child_process')), ...transport });
  async function moduleFor(specifier, parent) {
    const bare = specifier.replace(/^node:/, '');
    if (overrides.has(bare)) return synthetic(bare, overrides.get(bare));
    let filename;
    if (specifier.startsWith('.') || path.isAbsolute(specifier)) {
      filename = path.resolve(parent ? path.dirname(fileURLToPath(parent.identifier)) : repo, specifier);
      if (overrides.has(filename)) return synthetic(filename, overrides.get(filename));
      if (!fs.existsSync(filename) && filename.endsWith('.js') && fs.existsSync(filename.slice(0, -3) + '.ts')) filename = filename.slice(0, -3) + '.ts';
    } else {
      const exports = await import(isBuiltin(specifier) ? `node:${bare}` : pathToFileURL(require.resolve(specifier)).href);
      return synthetic(specifier, exports);
    }
    const identifier = pathToFileURL(filename).href;
    if (modules.has(identifier)) return modules.get(identifier);
    let source = fs.readFileSync(filename, 'utf8');
    if (filename.endsWith('.ts')) source = typescript.transpileModule(source, { compilerOptions: { module: typescript.ModuleKind.ESNext, target: typescript.ScriptTarget.ES2022 } }).outputText;
    const mod = new vm.SourceTextModule(source, { context, identifier, initializeImportMeta: meta => { meta.url = identifier; }, importModuleDynamically: async (s, p) => { const imported = await moduleFor(s, p); if (imported.status === 'unlinked') await imported.link(moduleFor); if (imported.status === 'linked') await imported.evaluate(); return imported; } });
    modules.set(identifier, mod); return mod;
  }
  async function load(relative) {
    const mod = await moduleFor(path.join(repo, relative));
    if (mod.status === 'unlinked') await mod.link(moduleFor);
    if (mod.status === 'linked') await mod.evaluate();
    return mod.namespace;
  }
  rag = await load('apps/desktop/src/main/workers/rag-worker.js');
  const { WorkerManager } = await load('apps/desktop/src/main/workers/worker-manager.ts');
  const manager = WorkerManager.getInstance();
  await manager.init(null, { forceGpu: false, forceCpu: true, forceTotalMemBytes: mode === 'search' ? 4 * 1024 ** 3 : os.totalmem(), dbPath: path.join(temp, 'brain.sqlite'), modelsDir: path.join(temp, 'models') });
  database.exec("CREATE TABLE IF NOT EXISTS chat_messages (id TEXT PRIMARY KEY,conversation_id TEXT NOT NULL DEFAULT 'default',role TEXT,content TEXT,thoughts TEXT,tool_calls TEXT,citations TEXT,is_archived INTEGER DEFAULT 0,created_at INTEGER); CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY,value_json TEXT,updated_at INTEGER)");
  const ipc = await load('apps/desktop/src/main/ipc.ts');
  const window = new EventEmitter(); Object.assign(window, { isDestroyed: () => false, webContents: { send: (channel, payload) => events.push({ channel, payload }) } });
  ipc.registerIpcHandlers(window, { onEvent() {}, getPaused: () => false });
  return { rag, manager, database, network, events, traces, invoke: (channel, ...args) => { if (!handlers.has(channel)) throw new Error(`Missing real IPC handler ${channel}`); return handlers.get(channel)({}, ...args); }, close: async () => { await rag.unloadModel(); await manager.terminate(); database.close(); for (const child of children) if (!child.killed) child.kill(); } };
}
