# GhostBrain: Incoming Agent Technical Handover & Runbook

> **Generated:** October 25, 2026  
> **Repository:** `d:/My Projects/GhostBrain`  
> **Current Working Branch:** `feat/real-gguf-model-installer-catalog`  
> **Primary Trunk:** `main`  
> **Last Verified Clean Commit:** `bb7c0b3` (`feat(desktop): fix real Electron IPC preload worker pipeline and eliminate SQLite split-brain`)  
> **Project Health:** 70/70 Tests Passing | 0 TypeScript Errors Across All Packages | Clean Build

---

## Verified desktop repair — 2026-10-25

Current branch: `feat/real-gguf-model-installer-catalog`; changes are uncommitted. This update supersedes older completion claims below. Historical milestones are retained as history, not proof that the product is production ready.

The restarted production build uses a sandbox-compatible CommonJS preload (`out/preload/index.cjs`). Its real renderer exposes 52 IPC methods with sandboxing and context isolation enabled, and Node integration disabled. RAG operations execute in the native worker; the manager no longer falls back to main-process computation and rejects failed/pending requests with actual errors.

Privacy and filesystem fixes: removed automatic cloud inference and desktop credential loading; file reads/writes fail closed without enabled watched roots, resolve actual filesystem ancestors, and validate backup/companion paths. Actual outside-file operations were rejected without changing the file. Native errors propagate to UI/logs; no simulated progress or fake chat answers were introduced.

Production ingestion repairs: populate legacy NOT NULL document metadata from real file stats/BLAKE3, reindex metadata-only legacy rows lacking vectors, and migrate obsolete `chunks_ai`/`chunks_ad` external-content FTS triggers. `SCHEMA_V3` records the worker-owned FTS migration. Watcher events and real OS event bursts reconcile through worker ingestion, including rapid rename/delete and pause/resume. Folder removal deletes vector/FTS/chunk representations before foreign-key cascade and preserves sibling boundaries and source files.

UI fixes: real add-directory completion/errors, native minimize/maximize/restore/close-to-tray, real telemetry and response latency, actual relay status, source-file citation previews, real pairing session persistence/expiry and immediate revocation dispatch. Removed invented OTPs, canned disconnected replies, fabricated RAM/latency, unsupported encryption/key/license claims, and cloud fallback badges. Unsupported search/security/network-policy/GPU controls are unavailable rather than claiming successful execution. Native custom-GGUF selection now awaits actual worker loading.

Storage incident and recovery: a user-initiated model download exhausted C:. With explicit user approval, stopped GhostBrain and moved the 974,664,188-byte partial file into `D:\GhostBrainData\models`. Persisted the selection in `%APPDATA%\@ghostbrain\desktop\model-storage.json`. The real download resumed and completed at 2,104,932,768 bytes with a GGUF header, and local inference loaded the Qwen weights. Catalog, installer, telemetry and worker all use the configured location. Downloads check physical free capacity, await actual writes, fsync, validate final byte count/header and report I/O errors. Removed the VITEST-only installed-size bypass. C: recovered about 1 GB when the partial download moved. The later final snapshot showed 605,147,136 bytes free on C: and 161,359,654,912 bytes free on D:. Model storage is on D:, while C: remains low on space; unrelated system files/caches were not removed.

Validation: 70/70 tests across 14 suites, all workspace typechecks, desktop production build and `git diff --check` passed. Live verification passed 17 checks using the actual Electron renderer/preload, registered IPC, built worker, physical files and the existing application SQLite database. A full copy of the clean production database (including sqlite-vec, legacy triggers, constraints and indexes) also passed ingestion/edit/rename/delete and `integrity_check`.

Real local answer persisted with citations: **“The QuartzNebula telescope is made of copper. [S4]”**. Native generation took approximately 36.5 seconds in the observed run. CUDA's prebuilt binary reported incompatibility on this machine; the local engine still loaded and generated through its available fallback. GPU acceleration and VRAM-release behavior are not claimed verified.

Raw live proof output:

```text
PASS sandboxed_cjs_preload {"preload":"D:\\My Projects\\GhostBrain\\apps\\desktop\\out\\preload\\index.cjs","bridgeMethods":52,"sandbox":true}
PASS real_telemetry {"cpuCores":12,"totalRamMB":16107,"usedRamMB":11519,"processRssMB":123,"modelLoaded":false}
PASS themes_and_layout [{"width":732,"scrollWidth":732}]
PASS maximize_restore {"maximizedAndRestored":true}
PASS minimize_and_close_to_tray {"minimized":true,"hiddenToTray":true,"restored":true}
PASS add_directory_ui_real_sqlite {"folderId":4,"chunkCount":3,"noteVectorRows":2,"sourceBytes":92}
PASS file_ipc_and_live_watcher_update {"writtenBytes":91,"backupBytes":92}
PASS outside_file_access_denied {"deniedOperations":2,"outsideUnchanged":true}
PASS live_add_rename_delete {"add":true,"rename":true,"delete":true}
PASS pause_resume_actual_watcher {"pausedRows":0,"resumedRows":1}
PASS reindex_ui {"finished":true}
PASS search_and_chat_ui_persisted {"searchHits":4,"persistedMessages":1,"localExcerpt":true}
PASS citation_reads_physical_source {"physicalSourceBytes":91,"contentMatchesDisk":true}
PASS pairing_ui_persists_real_session {"persisted":true,"ttlSeconds":300,"identityMatchesRelay":true,"relayConnected":false}
PASS models_ui_truthful_catalog {"catalogItems":3,"modelLoaded":true,"installedBytes":2104932768,"modelPath":"D:\\GhostBrainData\\models\\Qwen2.5-3B-Instruct-Q4_K_M.gguf","cloudFallbackClaims":false}
PASS remove_folder_ui_cleans_index {"vectors":0,"fts":0,"integrity":"ok","originalFilePreserved":true}
PASS final_local_answer_and_status {"persistedLocalAnswer":"The QuartzNebula telescope is made of copper. [S4]","citationsPersisted":true,"relayDisconnected":true}
PASS ALL LIVE UI / IPC / WORKER / DISK / SQLITE CHECKS
```

### Final build runtime and download checks

After the streaming-progress correction, rebuilt and restarted once more. Streaming progress is capped at 99% until the file has been fsynced, its byte count and GGUF header validated, and atomic rename completed. The same 70 tests, workspace typechecks, production build and diff checks passed again.

Two additional real-runtime checks passed: a Llama download wrote 1,954,772 physical bytes on D:, emitted six real progress events, canceled through the preload IPC, and removed its partial file through model management. No model bytes were written to C:. The final running build loaded Qwen from D: and generated the actual response `READY` in 10,242 ms. Combined verification is 17 full UI checks plus these two final runtime checks. No mock I/O was used.

```text
PASS real_d_drive_download_progress_cancel_cleanup {"physicalPartialBytes":1954772,"progressEvents":6,"maxPercent":0,"canceled":true,"cleanedPartial":true,"cDriveModelBytesWritten":0}
PASS final_native_local_inference {"answer":"READY","latencyMs":10242,"modelLoaded":true,"installedModel":"Qwen2.5-3B-Instruct-Q4_K_M.gguf"}
PASS FINAL DOWNLOAD AND NATIVE RUNTIME CHECKS
```

Remaining release blockers: active embeddings are deterministic hash projections, not learned ONNX/Nomic semantic embeddings; remote relay is disconnected (no service on localhost:8787), so no end-to-end mobile pairing is claimed; durable cross-restart device identity/pinning, encrypted-at-rest driver parity, licensing, packaging and cross-platform native ABI remain unverified. Runtime model switching/unloading requires a restart and deletion of currently loaded weights is blocked. Unsupported controls remain explicitly unavailable. No merge, commit, push or global policy injection was performed.

Preservation/rollback: clean pre-restart SQLite backup and timestamped source backups are retained in this Codex session's `work/` directory. Rollback must pair the matching application build with its pre-migration database backup; do not recreate external-content triggers on the current regular FTS table. Restoring an old database would discard later writes and must be planned explicitly. Original user source files were preserved. Test folders were removed from the watched index, while test files and the persisted verification chat remain as evidence.

See `docs/DESKTOP-INTEGRATION-REPAIR-2026-10-25.md` for the session log and `apps/desktop/scripts/verify-live-ui.mjs` for the reusable real-I/O test driver. The current app is left running with the downloaded model; the temporary inspector is closed after verification.

---

## 1. Executive Summary & Product Mission

**GhostBrain** is a commercial, privacy-first desktop "Second Brain" AI workstation. It operates 100% locally on personal devices with zero telemetry and zero cloud dependency.

### Core Architecture Pillars:
1. **Local Hybrid RAG Engine:** Combines 256-dimensional BLOB vector embeddings (`sqlite-vec` / Matryoshka projection) with SQLite FTS5 full-text keyword indexing using Reciprocal Rank Fusion (RRF) for sub-5ms retrieval.
2. **Off-Main-Thread Isolation:** Electron Main thread strictly handles IPC window lifecycle and OS events. Heavy vector math, file parsing (PDF, DOCX, XLSX, TXT, MD), BLAKE3 content-addressable hashing, and GGUF LLM inference execute entirely inside an isolated Node.js background Worker Thread (`rag-worker.js`).
3. **Real Model Catalog & Resumable Downloader:** GGUF weights are never bundled into the installer. Real weights (`Qwen2.5-3B-Instruct` for GPU, `Llama-3.2-1B-Instruct` for CPU) are downloaded on-demand from HuggingFace directly into `userData/models/` with chunked streaming and atomic `.part` handling.
4. **Zero-Knowledge Device Pairing:** Encrypted X25519/Ed25519 Diffie-Hellman handshake with RFC 8628 pairing codes (`GB-XXXX-XXXX`) connecting remote web clients to desktop via Cloudflare Durable Object WebSocket relay without ever exposing plaintext data.

---

## 2. Monorepo Structure

```text
GhostBrain/
├── apps/
│   ├── desktop/              # Flagship Electron desktop application
│   │   ├── src/
│   │   │   ├── main/         # Main process (index.ts, ipc.ts, relay-client.ts)
│   │   │   │   ├── db/       # SQLite schema, vector-store.js, indexing queries
│   │   │   │   ├── indexer/  # Chokidar folder watcher, ingestion pipeline
│   │   │   │   └── workers/  # rag-worker.js, worker-manager.ts, model-installer.js, hardware-profiler.js
│   │   │   ├── preload/      # Secure ContextBridge API (index.ts)
│   │   │   └── renderer/     # React 19 + Tailwind v4 workstation UI (App.tsx, components/)
│   │   ├── electron.vite.config.ts # Multi-entry Rollup build configuration
│   │   └── scripts/          # Integration proof scripts (verify-ipc-worker-pipeline.mts)
│   ├── web/                  # Web marketing diorama + mobile remote PWA (/remote)
│   └── relay/                # Zero-knowledge E2E WebSocket relay tunnel
├── packages/
│   ├── core/                 # BLAKE3 hashing, crypto (X25519/Ed25519), chunker, sanitizer, RRF
│   └── shared-types/         # Strongly-typed IPC interfaces, hardware profiles, device models
├── docs/                     # Architectural specifications and plans
├── PROJECT_HUB.md            # Internal roadmap & changelog (EXCLUDED from git)
└── handover.md               # This document
```

---

## 3. The Execution Pipeline (What Was Just Built & Fixed)

### A. Preload Bridge (`apps/desktop/src/preload/index.ts`)
- Explicitly exposes `window.ghostbrain` to the renderer via `contextBridge.exposeInMainWorld('ghostbrain', api)`.
- All methods are strictly aligned with `GhostBrainApi` in `packages/shared-types/src/ipc.ts`:
  - **Models:** `getModelCatalog`, `installRecommendedModel`, `installModel`, `cancelInstallModel`, `cancelInstall`, `deleteModel`, `onModelInstallProgress`, `onDownloadProgress`, `selectModelFile`.
  - **Folders & Ingestion:** `listFolders`, `addFolder`, `removeFolder`, `reindexFolder`, `selectRagFolder`, `selectFolder`, `indexRagFolder`, `indexFolder`, `onFoldersUpdated`, `onRagIndexProgress`, `onIndexProgress`.
  - **Search & Assistant:** `search`, `ask`, `ragSearch`, `readRagFile`, `writeRagFile`, `onChatToken`, `onChatDone`, `onThoughtStep`.
  - **Pairing & Telemetry:** `generatePairingSession`, `listPairedDevices`, `revokePairedDevice`, `getSystemTelemetry`.

### B. Worker Thread Bundling & Split-Brain Elimination
- **Build Bundling:** Electron-Vite uses a multi-entry config in `apps/desktop/electron.vite.config.ts`:
  ```ts
  build: {
    rollupOptions: {
      input: {
        index: resolve('src/main/index.ts'),
        'workers/rag-worker': resolve('src/main/workers/rag-worker.js')
      }
    }
  }
  ```
  This outputs `out/main/workers/rag-worker.js` (79 kB) with all dependencies bundled cleanly.
- **SQLite Database Path Synchronization:**
  - Electron Main opens: `app.getPath('userData')/data/brain.sqlite`.
  - `WorkerManager.init(db)` passes `{ options: { dbPath, modelsDir } }` in the `{ type: 'INIT' }` message to `rag-worker.js`.
  - Worker Thread initializes its internal `VectorStore` using `options.dbPath`.
  - **Result:** Electron Main and Worker Thread read and write the exact same SQLite database. No split-brain.

### C. Real Model Installer & HuggingFace Downloader (`model-installer.js`)
- **Official Model Catalog:**
  - `GPU_HIGH` (dGPU $\ge$ 4GB VRAM): `Qwen2.5-3B-Instruct-Q4_K_M.gguf` (1.93 GB)
  - `CPU_LITE` (No dGPU, $\ge$ 8GB RAM): `Llama-3.2-1B-Instruct-Q4_K_M.gguf` (0.81 GB)
  - `UNIVERSAL_EMBEDDER`: `nomic-ai/nomic-embed-text-v1.5`
- **Immediate UI Feedback:** Emits `{ status: 'starting', percent: 0, downloadedMB: 0, ... }` immediately on click.
- **Network & File Resilience:**
  - Follows HTTP 302/307 redirects from HuggingFace CDN (`redirect: 'follow'`).
  - Writes to `userData/models/*.part` with byte-speed calculation.
  - On cancellation (`cancelDownload`), destroys stream handles, unlinks partial locks, and cleanly resolves `{ success: false, canceled: true }`.

### D. Directory Watching & LeftSidebar Synchronization
- `folders:add` and `rag:index-folder` insert into `watched_folders`, attach `FolderWatcherManager.watchFolder()`, await indexing in the worker thread, and broadcast `folders:updated`.
- `FolderWatcherManager.onEvent` broadcasts `folders:updated` whenever files on disk are added, modified, or removed.
- `App.tsx` listens to `onFoldersUpdated` and calls `reloadFolders()`, instantly pulling fresh chunk counts into `LeftSidebar.tsx`.

---

## 4. Verification Runbook & Commands

Incoming agents MUST run these commands to verify system health before making any changes:

### 1. Run Unit Tests (71 Tests)
```bash
pnpm test
```
*Expected:* All 14 test suites pass (model installer, crypto, chunker, parser, hardware profiler, chat timeline, RAG foundation, assistant brain, relay pairing, fallback installer).

### 2. Run TypeScript Typecheck
```bash
pnpm -r typecheck
```
*Expected:* 0 errors across `@ghostbrain/shared-types`, `@ghostbrain/core`, `@ghostbrain/web`, `@ghostbrain/relay`, and `@ghostbrain/desktop`.

### 3. Build Production Bundles
```bash
pnpm --filter @ghostbrain/desktop build
```
*Expected:* Clean compilation producing:
- `out/main/index.js`
- `out/main/workers/rag-worker.js`
- `out/preload/index.mjs`
- `out/renderer/`

### 4. Run Physical Integration Proof Script
```bash
pnpm dlx tsx apps/desktop/scripts/verify-ipc-worker-pipeline.mts
```
*Expected:* Spawns real worker thread, indexes 3 documents into shared SQLite (`chunk_count = 8`), executes RRF search, connects to HuggingFace, writes >1MB real bytes to disk, cleanly cancels, and exits 0.

### 5. Launch Local Dev Environment
```bash
pnpm dev
```
*Expected:* Starts Vite dev servers for Desktop renderer and Web app, booting Electron window with live titlebar and sidebar.

---

## 5. Non-Negotiable Operational Rules

Incoming agents are bound by the following global rules:

1. **STRICT ZERO-MOCK POLICY:**
   - Never introduce mock timers (`setTimeout` fake progress bars), simulated download counts, or hardcoded fake chat replies.
   - All models, folder chunk counts, telemetry stats, and pairing sessions must come from physical disk, SQLite, or OS queries.
2. **GIT & EXCLUDE HYGIENE:**
   - Never commit `.env`, `apps/desktop/.env`, or credentials.
   - `PROJECT_HUB.md` and `PROJECT_HUB.html` are internal tracking documents registered in `.git/info/exclude`. Never push them to GitHub.
3. **WORKER THREAD ISOLATION:**
   - Never import `node-llama-cpp`, vector embedding math, or heavy file parsers into Electron Main (`apps/desktop/src/main/`).
   - Route all RAG operations through `WorkerManager.getInstance()`.
4. **SHARED TYPES SYNC:**
   - Whenever editing IPC methods or payloads, update `packages/shared-types/src/ipc.ts`, recompile with `pnpm --filter @ghostbrain/shared-types build`, and align `preload/index.ts`.

---

## 6. Current State & Immediate Next Tasks

### Active Branch:
`feat/real-gguf-model-installer-catalog` (Ready to merge into `main` after final visual review).

### Recommended Next Actions for Incoming Agent:
1. **Interactive UI Smoke Test:** Launch `pnpm dev`, open `Settings -> Local LLM & Hardware`, click **"Analyze Hardware & Install Recommended Model"**, and verify the live progress bar streams real bytes from HuggingFace.
2. **Folder Ingestion Test:** In the left sidebar, click **"Add Directory"**, pick a local folder with PDF/Markdown files, and verify `LeftSidebar` updates with the exact non-zero chunk count.
3. **Merge to Main:** Merge `feat/real-gguf-model-installer-catalog` into `main`.
4. **Proceed to Phase 3:** Begin Chapter 3.1 & 3.2 (Cross-platform packaging matrix, code signing, and auto-update infrastructure).
