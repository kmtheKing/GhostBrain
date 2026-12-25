# Task 10 — Final QA and regression testing

Date: 2026-10-26. Branch: `feat/ghostbrain-2-design-baseline`; HEAD `49c8f1e`, uncommitted work preserved.

## Outcome

QA execution and five small frontend hardening fixes are complete. **Release acceptance is not met. Do not release.** Passing builds and unit tests coexist with reproducible privacy, authentication interoperability, encryption, and licensing failures. This report supersedes earlier stage completion statements where they implied full acceptance.

Read before work: project `AGENTS.md`, permanent engineering policy, the supplied non-negotiables, stage reports and current source. `docs/GHOSTBRAIN_UI_UX_SPEC.md` remains absent. The explicit Task 10 request provided scope for this QA; no replacement specification was invented.

## Isolation and methodology

All new databases, watched folders, browser identities and sockets were isolated under `D:/GhostBrain-QA-Task10-20261026`. The installed `D:/GhostBrainData/models/Llama-3.2-1B-Instruct-Q4_K_M.gguf` was opened read-only for a load attempt. No production history, settings, authorization records, model files, or encryption configuration was modified by the tests.

New integration checks execute current production source, real Electron preload/IPC, actual worker threads, SQLite files, physical files, filesystem watchers, native crypto, real local WebSocket connections, and Chrome. No services or crypto were mocked. The local WebSocket courier only forwards actual frames; it is **not** a Cloudflare deployment or proof of Cloudflare Durable Object behavior, WSS, LAN HTTPS, or certificate trust. Native protocol tests exercise the existing legacy code-based pairing route; they do not establish browser compatibility.

The production bootstrap was not launched because `src/main/index.ts` forcibly selects the user's live `D:/GhostBrainData` profile. Instead, current main services were bundled into a QA entry with isolated storage and the production-built preload/renderer. This checks component integration, not packaged startup or the exact production startup sequence.

## Actual commands and results

Commands below run from `D:/My Projects/GhostBrain`, except harness commands, which run from the Codex workspace. Full outputs are retained in `docs/implementation/logs/10/`.

| Command | Actual result |
|---|---|
| `pnpm.cmd -r typecheck` | PASS, all five workspace packages, repeated after frontend fixes |
| `pnpm.cmd exec vitest run --maxWorkers=1` | PASS: 14 files, 70 tests; existing DEP0187 warning |
| `pnpm.cmd --filter @ghostbrain/desktop exec electron-vite build --outDir D:/GhostBrain-QA-Task10-20261026/desktop-out` | Initial production build PASS |
| Same desktop build after fixes | First retry FAIL: V8 Zone Allocation/system memory exhaustion |
| Same command with output `desktop-final`, `NODE_OPTIONS=--max-old-space-size=192 --max-semi-space-size=4` | PASS: main, worker, CJS preload, renderer; 1,951 renderer modules |
| `pnpm.cmd --filter @ghostbrain/web build --outDir D:/GhostBrain-QA-Task10-20261026/web-final` with the same bounded heap | PASS: TypeScript and Vite; 1,949 modules |
| `pnpm.cmd --filter @ghostbrain/desktop run package` | FAIL: `ERR_PNPM_RECURSIVE_RUN_NO_SCRIPT`; no packaging workflow configured |
| `node work/task10/build-qa.mjs` | PASS, current source bundled for isolated tests |
| Electron `work/task10/verify-final.cjs`, final desktop-only run | 23 PASS, 5 FAIL, one explicit model-retry SKIP; see interpretation below |
| Electron `work/task10/verify-assistant.cjs` | PASS: actual keyboard submission, streaming search response, SQLite persistence, authorized source preview |
| Electron `work/task10/verify-mobile.cjs` + headless Chrome | 6 PASS, 1 FAIL: fresh valid invitation rejected by desktop |
| `git diff --check` (authorized repository owner context) | PASS |

For the final desktop-only run, `QA_DESKTOP_ONLY=1`, `QA_SKIP_MODEL_RETRY=1`, `TEMP` and `TMP` pointing to the isolated D: temp directory were used. These are test-runner switches, not production branches. The model had already been attempted twice and failed; no inference pass was substituted.

The existing 70-test suite includes mocked transport and hardware cases inherited from the repository. Its success is regression evidence only. The new socket/worker checks provide separate physical-I/O evidence.

## Regression results

| Capability | Result and evidence |
|---|---|
| Electron boundary | PASS for context isolation and no `window.require`/Node `process`; current `sandbox:false` remains a security limitation |
| Worker startup, no model | PASS: real worker starts; `modelLoaded:false` |
| Ingestion | PASS via `window.ghostbrain.addFolder`; physical SQLite initially has 1 document, 2 vector rows, 2 FTS rows |
| Watcher modification/add/delete | PASS after physical file changes; observed SQLite reconciliation |
| Hybrid retrieval and citations | PASS: nonempty search results and authorized reads of the indexed source |
| Safe file access | Direct reads outside authorized roots, junction escapes and hardlinks denied |
| Hardlink ingestion | **FAIL**: one vector row contains the outside fixture sentinel through a hardlink; direct-read protection does not cover ingestion |
| Search-only streaming | PASS: real source excerpt and citations returned without a loaded model |
| SQLite persistence | PASS: IPC save, renderer reload, database close/reopen, `integrity_check=ok` |
| Model load / inference | **FAIL / blocked**: actual 807,694,464-byte GGUF load fails with native allocation errors; no successful inference in Task 10 |
| SQLCipher at rest | **FAIL**: actual database starts with `SQLite format 3\0`; no key/cipher configuration in initialization |
| Native authorization | PASS over local sockets; paired identity persisted and invitation consumed |
| Expired/invalid/replayed invitation | PASS: denied using separate generated identities and real SQLite sessions |
| Native encrypted query | PASS: encrypted request produces an actual persisted source-based response |
| Native reconnect and revocation | PASS: known identity reconnects; revoked identity denied |
| Relay confidentiality | **FAIL**: captured plaintext `SYNC_INIT` containing shared timeline plus fabricated model-ready telemetry |
| Browser pairing | **FAIL** in Chrome 155.0.8059.85 with an unexpired fresh invitation; Electron 35 Chromium additionally lacks the WebCrypto algorithm needed by this client |
| License | **FAIL**: active PERSONAL license returned from IPC with no persisted license record or verification |
| Native packaging | **BLOCKED**: no package script/config, installer or signed release validation |
| LAN HTTPS / Cloudflare WSS deployment | Not tested; no working authorized LAN hosting/certificate workflow established |

Physical proof from the final logs includes:

```text
PASS secure_preload_folder_indexing {"documents":1,"vectors":2,"fts":2}
PASS real_watcher_change_and_delete {"changed":true,"deleted":true}
FAIL hardlinked_content_excluded_from_index Hard-linked outside source ingested into 1 retrievable vector row(s) despite direct read denial
PASS encrypted_native_query_roundtrip {"persistedResponse":true}
PASS revocation_denies_native_reconnect {"denied":true,"dbStatus":"revoked"}
PASS database_integrity_and_restart_reopen {"integrity":"ok","chatRows":3}
```

The independent Assistant check persisted two chat rows and opened the physical 58-byte citation source.

## User journeys

| Journey | Acceptance outcome |
|---|---|
| A: fresh setup → model → folder → question → citation | PARTIAL: onboarding resume/completion and folder/search/citation pass; actual model load fails, install/download recovery not tested |
| B: existing user → knowledge search → inspect source | PASS for isolated persisted profile and focused keyboard-to-source journey; user's production profile not accessed |
| C: pair phone → mobile question → citation | FAIL/BLOCKED: actual browser pairing rejected; connected mobile chat/knowledge screens cannot be certified |
| D: revoke → reconnect denied | PASS for isolated native peer over actual local sockets; browser cannot reach authorization successfully |
| E: change settings → restart → persistence | PASS for dark/light preference across renderer reload and SQLite close/reopen; native process relaunch/general settings remain unverified |
| F: desktop offline → mobile offline → reconnect | NOT certified end-to-end: native reconnect passes, browser handshake blocks this journey |

## Accessibility and visual review

Fixed and retested onboarding Tab containment, settings dialog accessible name, saved dark/light choice, mobile PWA launch route, header wrapping, and duplicate viewport metadata. UI-styling guidance informed focus, naming, and responsive changes; no new UI stack/dependencies were introduced.

Reviewed screenshots of workstation, Knowledge, settings, onboarding, source preview, unpaired mobile dark/light, and mobile widths 360/390/430/768. Desktop requested sizes 1280×720, 1366×768, 1920×1080 and 800×600 were exercised; Windows scaling rounded actual inner widths (for example 1368). Raw JSON records measured widths. There was no page-level horizontal overflow in these samples. Mobile header controls were also checked for clipping, rather than relying solely on root overflow being hidden.

Semantic primary-text contrast measured 18.37:1 dark and 15.84:1 light; muted-text contrast 9.81:1 and 6.54:1. This is a token-pair check, not WCAG certification. Small header controls remain below 44×44 px (6 at phone widths, 7 at tablet width). Settings/legacy dialog focus behavior and assistive-technology announcements need further review. Authenticated mobile Chat/Knowledge/Devices visuals remain blocked by pairing; no fabricated connected screenshot was created. Invitation screenshots are not included in exported evidence.

## Performance and environmental limits

- Final isolated worker startup: 108 ms; renderer load/bridge observation: 301 ms. These are harness samples, not packaged application startup benchmarks.
- Desktop harness process memory and per-process Chromium snapshots are in `10/checks.json`; not an overhead comparison against an old release.
- Final web JS: application chunk 90,844 bytes (22,176 gzip), shared chunk 224,735 bytes (69,934 gzip), gallery chunk 11,085 bytes (3,633 gzip). Imported images add about 1.08 MB before unrelated marketing assets/fonts.
- App and Assistant independently poll telemetry every 3 seconds; App also polls relay every 3 seconds, and the relay broadcasts telemetry every 3 seconds with active sessions. Consolidation remains a performance opportunity, not a measured improvement.
- C: had about 107 MB free initially. Windows commit headroom later fell below 0.5 GB, despite more physical RAM being available. Native GGUF allocation and one build failed. A bounded-heap rebuild passed; no user applications were closed and no system memory configuration changed.
- Large source/conversation stress, physical mobile keyboard, Lighthouse, real PWA installation/offline behavior and sustained response performance were not certified under these resource constraints.

## Failed attempts retained

Initial harness defects were corrected: Windows path normalization in the static server and document assertions; encryption helper argument order; screenshot capture failure was separated from measured layout checks. A combined desktop/browser attempt stalled under memory pressure and only its verified QA process/children were stopped. Desktop and browser checks were then run separately.

The broad runner's fifth failure was keyboard input delivery, not established application failure: Enter lacked its carriage-return text event. The focused CDP run with the complete Enter event passed question submission, streaming and citation preview. Both outputs are retained. The four other final desktop failures remain real blockers. Model failures are retained in `checks-before-hardening.json`, not counted as passes or silently skipped.

## Modified files and reused services

Evidence: [desktop results](logs/10/checks.json), [mobile results](logs/10/mobile-checks.json), [focused Assistant results](logs/10/assistant-checks.json), [Assistant citation screenshot](screenshots/10/assistant-final-citation.png), [mobile 390px](screenshots/10/mobile-final-390.png), [mobile light theme](screenshots/10/mobile-final-light.png), [settings](screenshots/10/settings-dark.png), and [onboarding](screenshots/10/onboarding-system-dark.png).

Production files changed only in this stage:

- `apps/desktop/src/renderer/src/App.tsx`: save/restore non-sensitive theme preference.
- `apps/desktop/src/renderer/src/components/Onboarding.tsx`: keyboard focus containment and restoration.
- `apps/desktop/src/renderer/src/components/SettingsModal.tsx`: accessible dialog name.
- `apps/web/src/App.tsx`: manifest query entry, theme persistence and responsive header.
- `apps/web/index.html`: remove duplicate viewport metadata.

Created the three Task 10 reports, logs, selected screenshots and reproducible harnesses; updated both project hub views. Existing IPC, worker, inference, watcher, retrieval, authorization, crypto, SQLite drivers and schema were reused. No dependencies were added. Current main/preload production bundle SHA-256 hashes match the initial Task 10 build, demonstrating these frontend fixes did not change those bundles. Existing uncommitted backend changes were preserved.

Acceptance: builds and substantial core regression coverage pass; complete user journeys, secure sync, at-rest encryption, accurate license/runtime states, packaging and release readiness do not. No publish, release, merge or push was performed.
