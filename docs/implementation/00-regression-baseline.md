# Task 00 — Regression baseline
Date: 2026-10-26, Asia/Calcutta. HEAD 49c8f1e. No application launched, restarted, paired, migrated, downloaded or published in this audit.

## Commands executed and results
| Command | Result |
|---|---|
| pnpm.cmd -r typecheck | PASS, all five workspace packages, including both desktop TS projects |
| pnpm.cmd test -- --maxWorkers=1 | PASS: 14 test files, 70 tests; emitted fs.existsSync DEP0187 warning. Extra separator means worker-limit enforcement is not claimed. |
| apps/web: pnpm.cmd exec vite build --outDir <audit-workspace>/web-dist | PASS, Vite 6.4.4, 1940 modules |
| apps/desktop: pnpm.cmd exec electron-vite build --outDir <audit-workspace>/desktop-out | PASS: main, worker, CJS preload, renderer; renderer 1939 modules |
| git diff --check | PASS at baseline |

Build outputs were redirected into the Codex workspace, leaving production dist/out intact. Outside-root output warnings are expected. No new dependencies installed. No lint script or configured ESLint setup was found; lint not executed. Relay deployment/build requires Wrangler environment; not deployed or downloaded for this audit.
Raw logs are included in docs/implementation/logs/00-{typecheck,tests,web-build,desktop-build}.log.

## What passing tests do and do not prove
Existing tests exercise actual crypto primitives, parser/chunker/RRF utilities and temporary file/SQLite operations. relay-pairing.test.ts replaces sendWireMessage with vi.fn and accepts legacy transcript/plaintext-code paths. relay.test.ts uses mock socket/Cloudflare context objects. hardware-profiler.test.ts supplies mock DB/profile data. Model tests use fixture files rather than full live model inference. These are baseline results from the existing suite, not new mocks introduced for verification and not real two-device transport proof.
No new GUI screenshots or real browser/desktop roundtrip acceptance was performed in Task 00. Historical real-I/O evidence is in DESKTOP-INTEGRATION-REPAIR-2026-10-25.md; current security/storage changes mean it cannot certify this tree.
Future manual/live regression checks: native preload, file containment including symlinks/hardlinks, watcher rename/delete/pause, real GGUF loading, canonical persisted citations, encrypted pairing invalid/expired/replayed proof, both-direction streaming, reconnect, revoke and clear using an isolated database. Do not clear the user's real history.

## Preserved uncommitted work
At start and after checks:
- apps/desktop/src/main/index.ts: deletion of legacy SQLite copying block.
- apps/desktop/src/main/workers/rag-worker.js: inaccessible/oversized-file skip.
- assets/e144534b-089e-484b-8e62-5cf340658caa.png: untracked user reference.
No reset/stash/commit/push. Audit documentation is additive. Work moves to a dedicated audit/design feature branch preserving this work.

## Stage report and acceptance
Stage completed: repository/source audit and safe baseline checks.
Files created: 00-repository-audit.md, 00-feature-matrix.md, 00-architecture-map.md, this report and four raw logs. Repository AGENTS.md records supplied engineering rules; PROJECT_HUB.md/html record the audit.
Existing services reused: existing package manifests, build configuration, Vitest suite; no service replacement.
Dependencies added: none.
Manual verification required: all native GUI and real multi-device flows; deployment status and other operating systems.
Gaps/risks: sandbox disabled, plaintext initial sync, fabricated telemetry/licensing, inconsistent handshake, hash embeddings, SQLite driver/path drift, mock-only network coverage, absent LAN/licensing/installer implementations. See matrix.
Acceptance criteria: audit criteria met; application production-readiness criteria are NOT met. No application behavior intentionally changed. Task 01 may begin only on the user's explicit request.

