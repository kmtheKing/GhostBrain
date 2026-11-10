# Task 00 — Repository audit
Date: 2026-10-26 (Asia/Calcutta). Baseline HEAD: 49c8f1e. Audit only; no intentional application behavior changes.

## Evidence and scope
Read root manifests, Electron/Vite configuration, all active frontend component locations, IPC/preload, worker/storage/relay implementation, core crypto, existing tests, README/handover/PROJECT_HUB and docs/01–05 plus earlier audits. No ancestor or root AGENTS.md existed at audit start; the only discovered AGENTS.md was scoped to brag-output/composition. Historical completion claims are not current verification. No separate approved 2.0 specification file was found in assets; the user-supplied engineering policy and reference image supplement the existing numbered architecture specifications.

## Actual architecture and entry points
Five pnpm packages: apps/desktop, apps/web, apps/relay, packages/core, packages/shared-types. Desktop uses Electron 35.7.5, React 19, TypeScript, electron-vite 3, Vite 6, Tailwind 4 and lucide-react. Main entry apps/desktop/src/main/index.ts builds to out/main/index.js; preload src/preload/index.ts builds to out/preload/index.cjs; renderer src/renderer/index.html → src/renderer/src/main.tsx → App.tsx. WorkerManager.init starts the built rag-worker.js using node:worker_threads.
Web is React 19/Vite/Tailwind 4 with GSAP/Three dependencies; src/main.tsx → App.tsx. Marketing, sample demo and browser remote share this application. App uses local activeTab state, not URL routing. Relay is a Cloudflare Worker with RelaySessionDO and WebSocket Hibernation. Core holds crypto, hash, chunking, parsing, prompt and RRF utilities. Shared-types defines IPC and relay contracts.
Root src/ contains duplicate older worker/preload files; configured desktop builds use apps/desktop/src, not those root copies. db/search.ts explicitly marks hybridSearch deprecated; active retrieval is VectorStore.search in the worker. indexer/pipeline.ts contains the older IndexingPipeline; FolderWatcherManager now calls WorkerManager.indexFolder.

## Frontend inventory
Desktop paths below are relative to apps/desktop/src/renderer/src:
- App.tsx: application shell, theme state, folder/device/telemetry subscriptions, source preview overlay, settings/add-directory modal state.
- components/TitleBar.tsx: branding, theme and native window controls.
- components/LeftSidebar.tsx: watched folders, reindex/remove, device list, hardware/model status.
- components/MainSearchArea.tsx: continuous chat, source links, actions, clear/history/stream subscriptions.
- components/SettingsModal.tsx: network, llm, search, security and indexing sections. Network has pairing/device revocation; llm has catalog/install/cancel/delete/custom-model controls. Search weights, security/key management and watcher timing are explicitly unavailable.
- components/AddDirectoryModal.tsx: path/native picker and add operation.
- components/StatusBar.tsx: status/latency; index.css, tailwind.config.js and inline utility classes own styling.
Web src/App.tsx selects components/landing/LandingPage.tsx (marketing), components/demo/DemoSandbox.tsx (sample vault), components/remote/MobileRemote.tsx (browser companion), components/landing/ConnectModal.tsx (pairing). components/3d/DioramaHero.tsx is a visual asset component. src/index.css and many hardcoded inline utility colors define the theme. hooks/useRelayClient.ts wraps lib/relay-client.ts.
No independent native mobile application, mobile repository, LAN web application or separate marketing repository was found inside this repository. The mobile companion and marketing source are present in apps/web; existence elsewhere is unknown. No implemented onboarding/Knowledge/Code route matching the reference mockup was found.

## Critical current findings
1. main/index.ts:createWindow sets sandbox:false, contextIsolation:true, nodeIntegration:false; DevTools opens unconditionally. Prior reports of sandbox:true do not describe this HEAD.
2. relay-client.ts:sendSyncInit sends plaintext SYNC_INIT containing history, then an encrypted copy. It fabricates cpuLoad:14, GPU_HIGH, online:true and a model label.
3. Desktop pairingHmac uses PBKDF2-SHA256 600000 iterations; browser hmac/verifyHmac uses the raw code directly. Fresh real browser pairing is incompatible. Desktop also accepts legacy signed transcripts and plaintext pairingCode.
4. MainSearchArea.onRemoteMessage discards an existing ID rather than upserting. IPC chat:ask forwards streams only to the desktop renderer; it does not broadcast those stream tokens to peers. Clear/reconnect/concurrent histories are not proven consistent.
5. RelaySessionDO.webSocketMessage forwards arbitrary parsed frames without binding from/session/type to the authenticated socket. Claimed ciphertext-only behavior is not enforced.
6. Main storage is hardcoded to D:\\GhostBrainData. getDatabasePath uses require('electron') inside an ESM module and falls back to process.cwd()/brain.sqlite; split-storage risk requires real runtime confirmation. Do not migrate live databases during visual work.
7. Main DB uses better-sqlite3-multiple-ciphers; VectorStore uses better-sqlite3. No PRAGMA key is applied in initDatabase. Driver availability is not at-rest encryption.
8. license:status returns a fabricated active PERSONAL license with one-year future dates; preload activateLicense has no matching handler.
9. Active embeddings are deterministic 256-dimensional hash projections. Metadata still names all-MiniLM-L6-v2/384. Installed transformers/Nomic catalog entries do not prove learned embeddings.
10. IPC handlers generally accept typed arguments without a central runtime sender/schema validator. Worker safe-write boundaries exist and must be preserved.

## Assets
Official unchanged files: assets/logo.png (square G), assets/ghostbrain-horizontal-lockup.png (horizontal lockup). assets/e144534b-089e-484b-8e62-5cf340658caa.png is the supplied visual reference, not a working application screenshot. Existing web public assets include hero_neural_core.jpg and workstation_demo.jpg. Current web header uses a Shield icon rather than the official G.

## Git safety and audit changes
Starting branch feat/real-gguf-model-installer-catalog. Pre-existing changes: main/index.ts removes 17 lines of legacy database copy logic; workers/rag-worker.js adds 16 lines to skip inaccessible/over-25MB files; reference image is untracked. Preserve all three. Audit adds only these four reports, repository engineering instructions and hub log updates; no dependencies, schema or source behavior changes.
Tests: all workspace typechecks pass; 70/70 existing tests pass; isolated web and desktop production builds pass; diff whitespace check passes. See regression baseline for limitations and raw logs.
Acceptance: audit inventory/boundaries/mock identification/build attempts complete. Product security and live pairing acceptance NOT met. Stop at Task 00 unless explicitly instructed to start the next task.

