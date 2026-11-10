# GhostBrain

> **Version:** `v0.1.2` | **Status:** Production Desktop Milestone (`P1-CORE` + `P2-LICENSE` + Zero-Knowledge Relay)  
> **Privacy Posture:** 100% Local-First Desktop Engine | Sandboxed Renderer | Zero Telemetry

GhostBrain is a privacy-first, local/offline desktop AI workspace assistant (`Electron 35`, `node-llama-cpp`, local hybrid RAG, and zero-knowledge mobile/web companion relay). It indexes your local folders on your machine and answers questions with verified `[S1]...[Sn]` source citations.

---

## Verified Milestone Status (`v0.1.2` — November 10, 2026)

Every architectural claim below is verified directly against the repository codebase and automated QA suites:

- **Local Hybrid RAG (`VERIFIED`):** Combines SQLite `FTS5` BM25 keyword retrieval with deterministic 256-dimensional token-hash projection vectors (`apps/desktop/src/main/db/vector-store.js`) fused via Reciprocal Rank Fusion (`packages/core/src/rrf.ts`, $k=60$). Learned ONNX semantic embeddings are scheduled for `v0.2.0` (`P4-TUNING`).
- **Native Local GGUF Inference (`VERIFIED`):** Powered by `node-llama-cpp` (`^3.22.2`) inside an isolated background worker (`apps/desktop/src/main/workers/rag-worker.js`) with dynamic hardware profiling (`GPU_HIGH`, `CPU_STANDARD`, `CPU_LITE`, `SEARCH_ONLY`), Intel 128 MB iGPU Vulkan rejection guard, and a 2,048 MB host RAM reserve governor (`apps/desktop/src/main/workers/resource-governor.js`). Optional OpenRouter assist is available only when explicitly configured and not in air-gapped mode.
- **Document & Office File Translation (`VERIFIED`):** Parses Markdown (`.md`), plain text, source code, PDF (`unpdf`), Word `.docx` (`mammoth` + `turndown`), and Excel `.xlsx`/`.xlsb`/`.csv` (`xlsx`). Any natural-language file creation or edit requires explicit user approval in chat before execution.
- **Zero-Knowledge Remote Companion Relay (`VERIFIED`):** End-to-end encrypted WebSocket relay (`apps/relay/src/index.ts` Cloudflare Durable Objects + `apps/desktop/src/main/relay-client.ts` + `apps/web/src/lib/relay-client.ts`). Uses Ed25519 identity pinning, X25519 ephemeral Diffie-Hellman, PBKDF2-HMAC-SHA256 pairing proofs (with 3-strike room lockout), HKDF-SHA256 session keys, and AES-256-GCM directional envelopes with strict **Nonce-After-Tag** verification.
- **Offline Ed25519 Licensing (`VERIFIED`):** Offline `GB1.<payload>.<signature>` license tokens signed by `apps/dodo-signer/src/index.ts` and verified offline in `apps/desktop/src/main/licensing.ts` (`FREE_STARTER`, `PRO_INDIVIDUAL`, `TEAM_BUSINESS`).
- **Platform Support (`VERIFIED`):** Windows 10/11 x64 NSIS installer (`GhostBrain Setup 0.1.2.exe`) is built and verified today. macOS (`.dmg`), Linux (`.AppImage`), Clinic Air-Gap Edition (`P3-CLINIC`), and SQLCipher passphrase derivation at rest are roadmap items for `v0.2.0+`.

---

## Monorepo Structure

```text
GhostBrain/
├── .agents/                      # Unified agent hub (skills/, qa/, codex/)
├── apps/
│   ├── desktop/                  # Electron 35 + React 19 + TypeScript desktop application
│   │   ├── src/main/             # Main process, Tray, IPC handlers, Licensing, RelayClient, Workers
│   │   ├── src/preload/          # Sandboxed CommonJS contextBridge (out/preload/index.cjs)
│   │   └── src/renderer/         # React 19 UI (Assistant, My Knowledge, Paired Devices, Settings)
│   ├── web/                      # Marketing portal + /remote E2E encrypted mobile/web companion
│   ├── relay/                    # Cloudflare Worker + SQLite Durable Object Zero-Knowledge Relay
│   └── dodo-signer/              # Cloudflare Worker webhook for Dodo Payments -> Ed25519 GB1 licenses
├── packages/
│   ├── core/                     # BLAKE3 hasher, Markdown chunker, RRF, FTS5 sanitizer, E2E crypto
│   └── shared-types/             # Shared TypeScript IPC & wire protocol contracts
├── docs/                         # Numbered P1–P4 specifications & execution plans (docs/plans/)
└── scripts/                      # Build, verification, and dev/test license utilities
```

---

## Prerequisites & Setup

- **Node.js:** `>= 22.0.0`
- **Package Manager:** `pnpm >= 10.0.0`
- **Operating System:** Windows 10/11 (macOS and Linux builds planned for `v0.2.0`)

```bash
# Install workspace dependencies
pnpm install

# Build shared packages and desktop bundles
pnpm build
```

---

## Development & QA Commands

```bash
# Run unit and integration test suites (Vitest)
pnpm test

# Strictly typecheck all 6 workspace packages
pnpm typecheck

# Generate a local dev/test license key (never committed to git)
node scripts/generate-dev-license.mjs --tier PRO_INDIVIDUAL --days 30

# Package the Windows NSIS installer (dist/GhostBrain Setup 0.1.2.exe)
pnpm --filter @ghostbrain/desktop package:win
```

---

## Security & Data Storage

- **User Data Location:**
  - Windows: `%APPDATA%\@ghostbrain\desktop\data\brain.sqlite` (or custom path via `GHOSTBRAIN_DATA_DIR`)
  - Resetting Application Data: Available anytime via **Settings → Advanced → Reset Application Data** (wipes chat history, indexed chunks, and paired devices while optionally keeping downloaded `.gguf` models).
- **Sandboxed Renderer:** `BrowserWindow` runs with `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, and a default-deny permission handler.

---

## License

Proprietary commercial software. Copyright © 2026 GhostBrain / VinHub Labs. All rights reserved.
