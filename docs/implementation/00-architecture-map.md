# Task 00 — Architecture map
Date: 2026-10-26.

```mermaid
flowchart LR
  UI["Desktop React renderer"] --> Bridge["CJS preload: window.ghostbrain"]
  Bridge --> IPC["main/ipc.ts"]
  IPC --> DB["Main SQLite: chat/settings/devices"]
  IPC --> WM["WorkerManager"]
  Watch["FolderWatcherManager / chokidar"] --> WM
  WM --> Worker["worker_threads: rag-worker"]
  Worker --> Files["safe-write / file-translator"]
  Worker --> Vec["VectorStore: FTS5 + hash vectors"]
  Worker --> LLM["node-llama-cpp / local GGUF"]
  IPC --> DesktopRelay["RelayClient"]
  DesktopRelay <--> Cloud["Cloudflare RelaySessionDO"]
  Cloud <--> Browser["BrowserRelayClient / WebCrypto"]
  Browser --> Remote["React MobileRemote"]
```

## Trust boundaries
Renderer has contextIsolation:true and nodeIntegration:false, but current createWindow uses sandbox:false. preload/index.ts exposes named IPC methods instead of Node primitives. Preserve separation and do not expand filesystem access for visual changes. IPC runtime validation is incomplete; TypeScript is not a runtime authorization layer.
Filesystem reads/writes must continue through WorkerManager to safe-write.js and enabled watched roots. Translation/model work remains off main. Never import Electron, fs, native SQLite or model engines into browser/renderer components.
Main db/index.ts uses cipher-capable SQLite; worker VectorStore uses plain SQLite. Main schema evolution includes ad hoc ALTERs plus SCHEMA_V3. No encryption switch/schema change is safe without a separate migration plan, backup and restore tests.
Relay keys belong to main safeStorage and the browser endpoint. Browser private JWK localStorage is accessible to same-origin scripts, making XSS/origin isolation important. sendSyncInit currently violates the ciphertext-only boundary. Relay room names/fingerprints from URL parameters are not authentication.
Desktop chat creation/save/stream and remote QUERY creation are separate paths. Shared IDs, transactional ordering, clear epochs, reconnect hydration and revocation need integration tests before a unified-history claim.

## Frontend-only allowed change boundary
Use apps/desktop/src/renderer/src, apps/web/src presentation components/styles, official assets, and a compatible shared UI package if justified. Reuse existing React 19/Tailwind 4. Preserve window.ghostbrain contracts, chat event subscriptions, IDs, file authorization, model management behavior and relay client state machine. Add semantic tokens and accessible primitives without implementing pretend settings or replacing services.
Keep unavailable controls unavailable. Do not change main/preload/workers/db/relay/core crypto, migrations, licensing or storage merely to match the reference image. Existing root src/ duplicates are not a reason to refactor the backend.

## Build and deploy ownership
apps/desktop/electron.vite.config.ts explicitly builds main/index and workers/rag-worker, CJS preload and renderer. Root pnpm build first builds shared-types/core then desktop. Web builds independently. apps/relay is Worker source; dev/deploy scripts use npx wrangler (not pinned in its dependencies).
.github/workflows/deploy-web.yml deploys web changes pushed to main or feat/* to Cloudflare Pages. Do not push as part of visual work. No publish/deploy was performed.
brag-output is a separate composition/artifact area with its own AGENTS.md; it is not an app entry point.

