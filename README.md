# GhostBrain

> **Version:** `v0.0.1` | **Status:** Active Development (Phase 1: Local Hybrid RAG)  
> **Privacy Posture:** 100% Offline-First | Local-First Storage | Zero Telemetry

GhostBrain is a commercial, privacy-first "second brain" desktop engine that indexes your local documents with hardware-accelerated local AI. It delivers cited, accurate answers using **Hybrid Reciprocal Rank Fusion (RRF)** across dense vectors and full-text search—backed by an encrypted zero-knowledge remote relay and an air-gapped LAN edition for medical clinics.

---

## Verified desktop state (October 25, 2026)

The Windows desktop now runs a sandboxed CommonJS preload and real background worker. Folder ingestion, live add/edit/rename/delete, pause/resume, reindex/removal, filesystem containment, native window controls, real telemetry, local GGUF chat with persisted citations, and source-file previews passed live tests. The test suite passes 70 tests.

Cloud inference fallback is removed. Model weights download on demand; model storage can be configured by an absolute `modelsDir` value in the desktop user-data `model-storage.json` file. Search currently combines BM25 with deterministic 256-dimensional hash projections; learned semantic embeddings are pending. Database encryption, deployed relay/mobile end-to-end behavior, licensing and cross-platform packaging are not verified. Unsupported settings are labeled unavailable.

See [the repair log](docs/DESKTOP-INTEGRATION-REPAIR-2026-10-25.md) for physical verification and limitations. Older roadmap entries below are historical and do not override this status.

## Key Architecture Pillars

- **Hybrid RRF Search:** Combines deterministic BLOB hash-projection vectors and SQLite `FTS5` BM25 using rank fusion. Learned semantic embeddings and native KNN are pending.
- **FTS5 Query Sanitization:** Cleans query input by stripping syntax-breaking punctuation while preserving double-quoted phrases and Boolean operators (`AND`, `OR`, `NOT`).
- **Streaming Local LLM Engine:** Native local GGUF inference through the worker, with real token events and persisted source citations. Cloud inference is disabled.
- **Citation Resolution & Provenance:** System prompts enforce `[S1]...[Sn]` bracketed source references. The engine verifies and maps citations back to relative file paths, heading hierarchies, and chunk IDs.
- **Content-Addressable Ingestion:** Streaming 64 KB **BLAKE3** file hashing skips unchanged files instantly (0 ms waste) and preserves chunk embeddings during file renames.
- **Heading-Aware Chunking:** Intelligently preserves Markdown hierarchy (`H1 > H2 > H3`) with fenced code block and table protection, preventing semantic fragmentation.
- **SQLCipher-Ready Foundation:** Built from day one on `better-sqlite3-multiple-ciphers` with Write-Ahead Logging (WAL) and memory temp stores.
- **Zero-Knowledge Cloud Relay:** Pinned end-to-end encrypted relay (X25519 + HKDF-SHA256 + AES-256-GCM) where cloud infrastructure never sees plaintext.
- **Clinical Air-Gap LAN Host:** Dedicated air-gapped LAN server mode for clinic workflows with hash-chained audit trails and zero public internet dependency.

---

## Monorepo Structure

GhostBrain is organized as a high-performance `pnpm` monorepo:

```
GhostBrain/
├── apps/
│   └── desktop/                  # Electron 35 + React 19 + TypeScript desktop daemon
│       ├── src/main/             # Main process, Tray daemon, IPC handlers, SQLite & Watcher
│       │   ├── db/               # SQLite schema v1, migrations & hybridSearch
│       │   ├── indexer/          # WatcherManager (chokidar debounced at 500ms)
│       │   └── ipc.ts            # Typed IPC handlers (search:query, chat:ask, index:status)
│       ├── src/preload/          # Hardened typed contextBridge interface
│       ├── src/renderer/         # React 19 UI (Stats, Watched Folders, Search, Local AI Chat)
│       └── out/                  # Electron build artifacts
├── packages/
│   ├── core/                     # Platform-agnostic RAG primitives & algorithms
│   │   ├── src/hash.ts           # Streaming 64 KB BLAKE3 file hasher
│   │   ├── src/chunker.ts        # Markdown heading-aware hierarchical chunker
│   │   ├── src/parser.ts         # Document parser router (.md, .txt, .json, .yaml)
│   │   ├── src/sanitizer.ts      # SQLite FTS5 query sanitizer
│   │   ├── src/prompt.ts         # RAG prompt builder & citation extractor
│   │   ├── src/llm/              # Local LLM providers (Ollama NDJSON streamer)
│   │   └── src/rrf.ts            # Reciprocal Rank Fusion ranking algorithm
│   └── shared-types/             # Strictly typed IPC contracts, payloads & schemas
├── docs/                         # Master architectural & compliance specifications
└── pnpm-workspace.yaml           # Workspace configuration
```

---

## Completed Milestones & Feature Status

| Milestone | Chapter | Description | Status |
| :--- | :--- | :--- | :--- |
| **Phase 1** | **Ch 1.1: Electron IPC & Tray** | Hardened window, single instance lock, system tray, SQLite schema v1, WAL pragmas | **Complete** (`692f3b2`) |
| **Phase 1** | **Ch 1.2: Watcher & Chunker** | Chokidar watcher (500ms debounce), BLAKE3 streaming hasher, heading chunker, 11/11 tests | **Complete** (`309345b`) |
| **Phase 1** | **Startup & Native ABI Fix** | Electron 35 upgrade for N-API compatibility with `better-sqlite3-multiple-ciphers` v13 + `sqlite-vec` | **Complete** (`782d9d2`) |
| **Phase 1** | **Ch 1.3: Vector RRF & LLM** | `sqlite-vec` cosine similarity + FTS5 RRF hybrid retrieval & local LLM streaming inference with citations | **Complete** |
| **Phase 1** | **Ch 1.4: Low-Power Modes** | CPU-only and low-VRAM gaming toggles (< 3s release) | **Next** |
| **Phase 2** | **Ch 2.1–2.3: Cloud Relay** | E2E encrypted WSS tunnel, Cloudflare Workers/DO, sealed D1 clipper queue | Planned |
| **Phase 3** | **Ch 3.1–3.2: Demo & CI/CD** | WebAssembly demo sandbox, GitHub Actions release matrix | Planned |

---

## Prerequisites & Setup

- **Node.js:** `>= 22.0.0`
- **Package Manager:** `pnpm >= 12.0.0`
- **Local LLM:** Install a GGUF model through GhostBrain Settings; inference uses `node-llama-cpp`.
- **Platform:** Windows 10/11, macOS, or Linux

### Installation

```bash
# Install all dependencies across the workspace
pnpm install

# Build internal shared packages and desktop bundles
pnpm build
```

---

## Development Commands

```bash
# Run unit tests across all packages (Vitest)
pnpm test

# Typecheck all packages in the workspace strictly
pnpm typecheck

# Launch the desktop application in production build mode
pnpm --filter @ghostbrain/desktop start

# Launch the desktop app with hot-reloading (Vite Dev Server)
pnpm dev
```

---

## Testing Local AI Inference

1. Run `pnpm build`, then `pnpm --filter @ghostbrain/desktop start`.
2. Add a local directory containing real documents and wait for its indexed chunk count.
3. Open Settings → Local LLM & Hardware and install the recommended GGUF model. Progress comes from downloaded bytes; installation and loaded-session status are distinct.
4. Ask a question about an indexed document. The worker streams an actual local answer; source buttons read the authorized physical source file.

The desktop may use a CPU backend if the installed GPU runtime is incompatible. No speed guarantee or verified GPU-memory-release claim is made.

---

## Security & Data Integrity

- **Local-First Storage:** All file metadata, extracted chunks, and vector embeddings reside strictly inside:
  - Windows: `%APPDATA%\@ghostbrain\desktop\data\brain.sqlite`
  - macOS: `~/Library/Application Support/@ghostbrain/desktop/data/brain.sqlite`
  - Linux: `~/.config/@ghostbrain/desktop/data/brain.sqlite`
- **Sandboxed Context Bridge:** Renderer runs with `contextIsolation: true` and `nodeIntegration: false`. All renderer-to-main communication is strictly typechecked across dedicated IPC handlers.
- **Non-Destructive Indexing:** GhostBrain never modifies or moves your original files; it only reads and indexes them into the local SQLite vector database.

---

## License & Compliance

GhostBrain is a commercial proprietary project. All rights reserved.
The clinical edition is planned; regulatory compliance has not been verified.
