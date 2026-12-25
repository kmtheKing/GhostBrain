# GhostBrain

> **Version:** `v0.1.2` (December 2026) · **Platform:** Windows 10 / 11 x64 (`Electron 35`)  
> **Privacy Posture:** 100% Local-First Desktop Engine · Zero-Socket Unpaired Boot · Zero Telemetry

GhostBrain is a privacy-first offline AI desktop workspace for searching, chatting with, and safely editing your local `.docx`, `.xlsx`/`.xlsb`, `.pdf`, `.md`, and `.txt` files on your own Windows PC—with clickable `[S1]`–`[S4]` source citations, hardware-aware local `Qwen3.5` models, and an optional end-to-end encrypted mobile companion.

---

## Live Links & Release Downloads

- **Website:** https://ghostbrain.kamalmoayed.workers.dev/
- **Documentation Hub:** https://ghostbrain.kamalmoayed.workers.dev/docs/
- **Windows Installer (`v0.1.2`, `140.97 MB`):** https://github.com/kmtheKing/GhostBrain/releases/download/v0.1.2/GhostBrain-Setup-0.1.2.exe
  - Exact size: `147,815,316` bytes · SHA-256: `ea4e724812ade26225fc4bd498dc5f057bf8dc5e4e3a6a8e48a2f3b1028cc744`
- **Mobile Companion (`/remote`):** https://ghostbrain.kamalmoayed.workers.dev/remote/
- **Security & Privacy Policies:** [docs/PRIVACY_SECURITY_POLICIES.md](docs/PRIVACY_SECURITY_POLICIES.md) · [`/.well-known/security.txt`](https://ghostbrain.kamalmoayed.workers.dev/.well-known/security.txt)

---

## Verified `v0.1.2` Capabilities

- **True Zero-Socket Offline Desktop App:** Windows 10/11 x64 NSIS installer (`GhostBrain-Setup-0.1.2.exe`, `140.97 MB`) supporting custom install directories (including `D:\GhostBrain`), a 4-step Guided Welcome & Theme Setup Wizard, zero outbound network sockets on boot when unpaired, and an on-demand GitHub Releases updater (no background auto-check on startup).
- **2-Category Workspace Navigation:**
  - **Workspace**
    - **Assistant:** Local hybrid RAG combining SQLite `FTS5` BM25 keyword search with deterministic 256-dimensional vector projections fused via Reciprocal Rank Fusion (`k = 60`), clickable `[S1]`–`[S4]` source citations, and built-in A-to-Z app knowledge.
    - **Knowledge & Documents:** Watched folder allowlist, `.docx` / `.xlsx` / `.xlsb` / `.pdf` / `.md` / `.txt` viewer, and safe atomic in-place edits with automatic sibling `.bak` backups.
    - **Activities:** Persisted local activity log (`activity-log.jsonl`, capped at ~500 entries) across `Indexed`, `Modified`, `Searches`, `Models`, and `System` categories with raw-query privacy redaction.
  - **System**
    - **AI Models:** Hardware Profiler + optional local `Qwen3.5-2B` (Mid), `Qwen3.5-4B` (High), and `Qwen3.5-9B` (Max) GGUF inference via `node-llama-cpp` inside an isolated worker process with a guaranteed `2,048 MB` OS RAM reserve.
    - **Paired Devices:** **Connect My Phone** via scannable ISO QR code or 8-character pairing code (`GB-XXXX-XXXX`), explicit Device Approval, instant revocation, and phone-to-PC Quick Notes.
    - **Privacy:** Live local data counters (`0 bytes uploaded to cloud`) and the canonical Privacy & Security dashboard.
    - **Settings:** General, Appearance (Light / Dark / System), License & Plan, and Advanced controls.
- **Hardened Zero-Knowledge Remote Connectivity Service (`apps/relay`):** Cloudflare Workers + SQLite-backed Durable Objects (`wss://ghostbrain-relay.kamalmoayed.workers.dev`) using Ed25519 identity pinning, ephemeral X25519 + HKDF-SHA256 + AES-256-GCM (strict nonce-after-tag verification), PBKDF2-HMAC-SHA256 (600,000 iterations) pairing proofs with 3-strike lockout, SHA-256 hashed ephemeral pairing directory (`/pair/register`, `/pair/resolve`), per-IP rate limiting (`429`), 1 KB payload cap (`413`), active-code overwrite lock (`409`), anchored `/session/:sessionId` routing, and automatic DO `alarm()` cleanup.
- **Offline Ed25519 Licensing & Instant `/claim` (`apps/dodo-signer`):** Dodo Payments checkout (`Personal Pro` & `Cloud+` with `redirect_url=.../claim`), Standard Webhooks HMAC-SHA256 verification, 7-day KV claim delivery (`/claim`), and offline `GB1.` Ed25519 signature verification (`apps/desktop/src/main/licensing.ts`).

---

## Monorepo Structure

```text
GhostBrain/
├── apps/
│   ├── desktop/                  # Electron 35 + React 19 + TypeScript desktop app & NSIS build
│   │   ├── build/                # NSIS installer config (installer.nsh) & app icons
│   │   ├── src/main/             # Main process, IPC, Licensing, RelayClient, ActivityLog, Workers
│   │   ├── src/preload/          # Sandboxed CommonJS contextBridge (out/preload/index.cjs)
│   │   └── src/renderer/         # React 19 UI (Assistant, Knowledge, Activities, Models, Devices, Privacy)
│   ├── web/                      # Landing site, /docs, /privacy, /security, /claim & /remote companion
│   ├── relay/                    # Cloudflare Worker + SQLite Durable Object Zero-Knowledge Relay
│   └── dodo-signer/              # Cloudflare Worker webhook for Dodo Payments -> Ed25519 GB1 licenses
├── packages/
│   ├── core/                     # BLAKE3 hasher, Markdown chunker, RRF, FTS5 sanitizer, E2E crypto
│   └── shared-types/             # Shared TypeScript IPC & wire protocol contracts
├── docs/                         # Canonical Privacy & Security policies and architecture specifications
└── scripts/                      # Build, QA, and local dev license utilities
```

---

## Prerequisites & Commands

- **Node.js:** `>= 22.0.0`
- **Package Manager:** `pnpm >= 10.0.0`
- **Operating System:** Windows 10 / 11 x64

```powershell
# Install workspace dependencies
pnpm install

# Strictly typecheck all 6 workspace packages
pnpm -r typecheck

# Run unit and integration test suites (Vitest)
pnpm test

# Build shared packages and package the Windows NSIS installer (apps/desktop/dist/GhostBrain-Setup-0.1.2.exe)
pnpm --filter @ghostbrain/shared-types build
pnpm --filter @ghostbrain/desktop build

# Optional: generate a local dev/test license key (never committed)
node scripts/generate-dev-license.mjs --tier PRO_INDIVIDUAL --days 30
```

---

## Security & Data Storage

- **Windows User Data Path:** `%APPDATA%\GhostBrain` (overridable via `GHOSTBRAIN_DATA_DIR`), containing:
  - `data\brain.sqlite` (local FTS5 keyword index, 256-dim vector projections, BLAKE3 hashes, chat history, folder allowlist, paired devices)
  - `models\` (optional downloaded `.gguf` model weights)
  - `activity-log.jsonl` (local workspace activity feed)
  - `logs\app.log` (local rotating diagnostic log, never uploaded)
- **Honest Storage & Certification Disclosure:** Sensitive credentials (activated license tokens and desktop relay private keys) are encrypted via **Windows DPAPI (`safeStorage`)**. In `v0.1.2`, `brain.sqlite` relies on Windows login permissions and OS full-disk encryption (**BitLocker** is strongly recommended for confidential files; SQLCipher passphrase encryption at rest is scheduled for a future release). GhostBrain does not currently hold third-party HIPAA, SOC 2 Type II, ISO 27001, or HITRUST certifications. See [docs/PRIVACY_SECURITY_POLICIES.md](docs/PRIVACY_SECURITY_POLICIES.md) for the full disclosure and threat model.
- **Sandboxed Renderer:** `BrowserWindow` runs with `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, strict production CSP, and a default-deny permission handler.
- **1-Click Clean Reset:** Wipe all local conversations, indexed chunks, watched-folder links, paired devices, and `activity-log.jsonl` anytime via **System → Settings → Advanced → Reset App Data** (while preserving your original documents on disk).

---

## License

Proprietary commercial software. Copyright © 2026 GhostBrain / VinHub Labs. All rights reserved.
