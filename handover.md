# GhostBrain: Incoming Agent Technical Handover & Runbook

> **Generated:** October 25, 2026  
> **Repository:** `d:/My Projects/GhostBrain`  
> **Current Working Branch:** `feat/real-gguf-model-installer-catalog`  
> **Primary Trunk:** `main`  
> **Last Verified Clean Commit:** `bb7c0b3` (`feat(desktop): fix real Electron IPC preload worker pipeline and eliminate SQLite split-brain`)  
> **Project Health:** 71/71 Tests Passing | 0 TypeScript Errors Across All Packages | Clean Build  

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
