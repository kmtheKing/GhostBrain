import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
const project='D:/My Projects/GhostBrain', qa='C:/Users/kamal/Documents/Codex/2026-10-25/c-users-kamal-gemini-config-skills/work/ux-v2-phase07';
const req=createRequire(project+'/apps/desktop/package.json');
const {build}=createRequire(req.resolve('vite/package.json'))('esbuild');
const native={name:'native-boundaries',setup(b){b.onResolve({filter:/^(better-sqlite3|better-sqlite3-multiple-ciphers|sqlite-vec|chokidar|node-llama-cpp|mammoth|turndown|unpdf|xlsx)$/},args=>({path:pathToFileURL(req.resolve(args.path)).href,external:true}));}};
fs.mkdirSync(qa+'/workers',{recursive:true});
fs.writeFileSync(qa+'/package.json',JSON.stringify({type:'module'}));
const opts={bundle:true,platform:'node',format:'esm',external:['electron'],plugins:[native]};
await build({...opts,stdin:{contents:`export {registerIpcHandlers} from '${project}/apps/desktop/src/main/ipc.ts';export {initDatabase,closeDatabase} from '${project}/apps/desktop/src/main/db/index.ts';export {FolderWatcherManager} from '${project}/apps/desktop/src/main/indexer/watcher.ts';export {WorkerManager} from '${project}/apps/desktop/src/main/workers/worker-manager.ts';export {RelayClient} from '${project}/apps/desktop/src/main/relay-client.ts';export * from '${project}/packages/core/src/crypto.ts';`,resolveDir:project+'/apps/desktop',loader:'ts'},outfile:qa+'/native-api.mjs'});
await build({...opts,entryPoints:[project+'/apps/desktop/src/main/workers/rag-worker.js'],outfile:qa+'/workers/rag-worker.js'});
await build({bundle:true,platform:'browser',format:'esm',entryPoints:[project+'/apps/web/src/lib/relay-client.ts'],outfile:qa+'/browser-relay.js'});
console.log('QA bundles use current source; only native dependencies are external.');






