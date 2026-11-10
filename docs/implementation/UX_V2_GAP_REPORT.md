# GhostBrain UI/UX completion — Phase 1 audit and baseline

Date: 2026-10-26. Stage: **audit complete; implementation phases not started**. Product release remains **NO-GO**. No application functionality changed.

## Scope and provenance

The latest pasted assignment explicitly requires stopping after each phase. This report completes Phase 1 only: application map, reference-to-component map, API inventory, tests and prioritized gaps. The four pasted assignment copies are identical. The supplied improvement prompt, README, HTML prototypes, Python generators, scene manifest, video and 28 images are available: 37 files total, inventoried with size and SHA-256 in `logs/reference-inventory.json`. Reference scripts were not executed. Video metadata confirms a 74-second, 1600×900 H.264 slideshow; this is not runtime evidence. The supplied boards and individual screen images were reviewed as visual references; the entire video was not independently reviewed frame by frame.

Read root AGENTS.md and the existing audit/handover reconciliation. No applicable nested AGENTS.md was found in application paths. `docs/GHOSTBRAIN_UI_UX_SPEC.md` remains absent; the supplied handover and current assignment provide requirements, not proof of implemented capabilities. Prior Task 10 and independent audit acceptance was NOT met. Their blockers are carried forward, not concealed by this visual phase.

Working branch: `feat/ghostbrain-2-design-baseline`; HEAD `49c8f1eb22027bf4a7ba23389b2813e1632da29b`. Existing changes include main bootstrap, worker, desktop renderer, web renderer/configuration, assets and untracked components/reports. They were preserved. See `logs/git-status.txt`. Sandboxed Git status failed with “must be run in a work tree”; the read-only command succeeded outside the sandbox. Source fingerprint comparison: **125 checked, zero changed** against the independent audit (`logs/source-check.json`).

## Actual application and backend boundaries

| Area | Actual files and responsibility |
|---|---|
| Desktop bootstrap | `apps/desktop/src/main/index.ts` → `out/main/index.js`; native windows/tray/IPC/service wiring. Production bootstrap selects D:/GhostBrainData; do not use it for disposable UI tests. |
| Trusted bridge | `apps/desktop/src/preload/index.ts` → CJS preload, `contextBridge.exposeInMainWorld('ghostbrain', api)`; named IPC only. Preserve contextIsolation=true and nodeIntegration=false. Existing sandbox=false is a limitation, not a new change. |
| Desktop UI | `apps/desktop/src/renderer/src/main.tsx`, `App.tsx`, `index.css`, `shell.css`; React routes represented by application state. |
| Shared visual foundation | `apps/web/src/ui/` including tokens.css, Brand, Button, Fields, Feedback, Navigation and Overlays; desktop imports this existing foundation. React/Tailwind, not another UI framework. |
| Web/mobile/marketing | `apps/web/src/main.tsx`, `App.tsx`; landing, demo and MobileRemote share one Vite app. `?remote=1` selects companion; separate deployed origins are not established. No native phone repository identified. |
| Inference/indexing | Main `ipc.ts` → worker manager → `workers/rag-worker.js`; node-llama-cpp, file translation, folder watcher and vector store. Preserve workers and public contracts. |
| Storage/retrieval | Main `db/` and worker SQLite/vector store; core chunking/hash/RRF utilities. Existing cipher-capable dependency does not establish encryption; observed database is unkeyed. Vector generation is hash projection, not verified learned embeddings. |
| Pairing/transport | Main `relay-client.ts`, web `lib/relay-client.ts`, apps/relay; existing authorization/key exchange. Neither UI changes nor URL fragments can repair or prove these protocols. |

Installed baseline from the existing audit: Electron 35.7.5, React 19.3.1, Vite 6.4.4, electron-vite 3.1.0, Tailwind 4.3.3, TypeScript 5.9.3. No dependency added.

## Reference-to-component map

Paths in desktop rows are under `apps/desktop/src/renderer/src/`; screenshot names refer to `docs/audit/screenshots/`. Proposed templates use the supplied numbered filenames, with the temporary `(1)` suffix.

| Proposed templates | Existing implementation / current evidence | Gap and safe scope |
|---|---|---|
| 01 assistant home | App.tsx, components/MainSearchArea.tsx, NavigationSidebar.tsx, TitleBar.tsx; desktop-800/1280/1366/1920.png | Responsive model card, readable sans typography, 760–860px conversation width, short actions; preserve search-only availability. |
| 02 assistant answer | MainSearchArea.tsx, ContextPanel.tsx; assistant-final-citation.png, assistant-real-source-preview.png | Structured citations, hide raw FILE wrappers/paths, scope selected source to relevant route, friendly missing-source errors. |
| 03 knowledge | KnowledgeManagement.tsx; desktop-knowledge.png | Compact real source cards; accurate progress. Add File, exclusions, Explorer and safe drop mapping are missing contracts. |
| 04 activity | RecentActivity.tsx; desktop-activity.png | Summarize persisted conversation rows; do not invent folder/device events. |
| 05–06 devices/pairing | SettingsModal.tsx devices section, App.tsx; desktop-devices.png | Separate authorized from connected; invitation expiry/errors. QR and LAN endpoint/trust flow absent. No decorative QR. |
| 07–13 settings | SettingsModal.tsx, shared UI tokens; settings-dark.png, desktop-light-heading.png | Seven categories exist but dense monospace/technical presentation remains. Focus containment fails; several proposed preferences lack persistence APIs. |
| 14–16 onboarding | Onboarding.tsx; onboarding-system-dark.png | Preserve actual five-step flow including System Check, despite four-step concept. Readiness must be revalidated; no sample hardware or fake installation. |
| 17–19 mobile | `apps/web/src/components/remote/MobileRemote.tsx`, relay hook/client; mobile-final-320/360/390/430/768/light.png | Authenticated journey blocked by handshake failure; knowledge is citation-derived, not source browsing. Safe mobile shell improvements must not imply successful pairing. |
| 20 marketing | `apps/web/src/components/landing/LandingPage.tsx`, web App.tsx; marketing-320/390/1280.png | Compact product navigation, truthful claims, remove public pairing emphasis. Deployment separation and commerce require verified configuration. |

Official authority remains `assets/logo.png` and `assets/ghostbrain-horizontal-lockup.png`; preserve original proportions and red accent. Prototype counts, model-ready labels, 16GB hardware, answers, events, device states and QR placeholders are demo content. None is production evidence. The light heading screenshot requires care: the prior settled-state test measured 9.12:1 contrast; a frame captured during transition is not proof of persistent unreadability.

## Existing API inventory and control eligibility

All desktop methods below are from the inspected `window.ghostbrain` preload object; handlers live in main `ipc.ts`. Existence alone does not certify correctness.

| UI action | Existing methods/events | Eligibility or gap |
|---|---|---|
| Chat/history | ask, search, ragSearch, getChatHistory, saveChatMessage, clearChatHistory; onChatToken/onChatDone/onThoughtStep/onRemoteMessage | Reuse. LLM success not verified; distinguish source-only output. No inference cancellation method; cancelInstall is model-download cancellation only. |
| Citations | readRagFile | Retain main authorization. UI can sanitize errors and labels; ingestion authorization defect requires separate backend repair. |
| Sources | listFolders, addFolder, removeFolder, reindexFolder, selectRagFolder/indexRagFolder; onFoldersUpdated/onRagIndexProgress | Real folder workflows. No Add File, exclusions editor, Explorer opener or source-file browser. File.path drop handling is incompatible with Electron 35; do not expose unrestricted paths as a workaround. |
| Watch/index | getIndexStatus, pauseIndexing, onIndexStatus | Reuse global supported operation; do not imply unsupported per-source states. |
| Model setup | getModelCatalog, installModel, installRecommendedModel, setupTier, deleteModel, selectModelFile, onModelInstallProgress, cancelInstallModel | Real service contracts; no new inference engine. Catalog/download errors and actual loaded readiness must govern labels. |
| Hardware/performance | getSystemTelemetry, getPowerMode, setPowerMode | Do not infer GPU acceleration from detected GPU, tier or a model name. Missing disk/backend detail must be unavailable. |
| Devices | generatePairingSession, listPairedDevices, revokePairedDevice, onDevicesUpdated | Real invitations/records, but browser proof fails. Authorized record is not current connectivity. |
| Relay | getRelayStatus, onRelayStatus | Transport connectivity is independent from model readiness. Plaintext history leak blocks confidentiality claims. |
| License | getLicenseStatus, activateLicense | Current active entitlement is fabricated; cannot govern verified paid modes/checkout. |
| Native window | minimizeWindow, maximizeWindow, closeWindow, onMaximizeChange | Preserve existing IPC and title-bar controls. |
| Preferences | existing theme localStorage and power APIs | No general settings persistence API for every concept toggle. No invented autosave success; critical actions need real confirmation. |

## Prioritized issue register

| Priority | Evidence / issue | Planned owner phase / boundary |
|---|---|---|
| Critical | Relay sendSyncInit sends plaintext timeline alongside encrypted delivery | Backend release blocker; separate protocol repair and wire tests, not styling. |
| Critical | Real hardlink ingestion indexed outside authorized source; direct-read protection alone insufficient | Backend authorization repair; no schema/data cleanup without tested plan. |
| High | Fresh DB unkeyed; browser proof rejects valid pairing; license IPC hardcoded active | Separate encryption/key lifecycle, authentication and licensing work. Preserve truthful unavailable states. |
| High | Source preview stale across navigation; raw errors/paths; 800px banner crush | Phase 3 presentation/state lifecycle. |
| High | Search-only excerpts presented like generated answers; runtime telemetry contains fixed values | Phase 3 truthful presentation; backend status provenance remains a blocker. |
| Medium | Dense chat/technical header, oversized activity rows, missing multiline composer | Phases 2–4, reuse existing chat/history. |
| Medium | Knowledge actions missing; drop intake unsafe/incompatible; progress/pause ambiguities | Phase 4 truthful supported controls; narrowly scoped bridge plan before new intake. |
| Medium | Settings focus escape, unsupported preferences, permissive onboarding Ready | Phase 5 keyboard/state UX; no fabricated persistence or readiness. |
| Medium | Public remote entry, unsupported marketing claims/performance, unapproved pricing | Phase 6 verified copy/navigation; no invented checkout or domain deployment. |
| Release gate | No packaging script; native model allocation failed; physical phone/LAN HTTPS/installer unverified | Retain NO-GO; frontend build success is not release certification. |

## Tests, builds and evidence

Fresh Phase 1 checks: `pnpm.cmd -r typecheck` passed all five workspace packages. Source fingerprint comparison passed 125/125 unchanged. Reference inventory and video metadata inspection completed. Fresh `pnpm.cmd exec vitest run --maxWorkers=1` passed 14 test files and 70 tests (exit 0); inherited tests include mocked hardware/transport and are not real-I/O proof. Logs: logs/typecheck.txt and logs/unit-tests.txt.

Retained independent-audit evidence on this unchanged application snapshot (not rerun or claimed as fresh):

- `pnpm.cmd exec vitest run --maxWorkers=1`: 14 files, 70 tests passed.
- `pnpm.cmd --filter @ghostbrain/desktop exec electron-vite build --outDir D:/GhostBrain-Independent-Audit-20261026/desktop-final`: passed.
- `pnpm.cmd --filter @ghostbrain/web build --outDir D:/GhostBrain-Independent-Audit-20261026/web-final`: passed.
- Real isolated desktop I/O: 24 pass, 4 fail, 1 model skip, 1 metrics info. Supplemental assistant: 8 pass, 1 fail (Settings focus), 1 contrast info. Real browser/mobile: 7 pass, 1 fail (pairing), 1 browser info. These failures remain open.
- Original fixture files, worker indexing/watcher updates, SQLite persistence, source citations and native revocation exercised real I/O. Local WebSocket courier does not prove deployed relay/TLS or LAN certificate trust. Search-only streaming does not prove LLM inference.

See `docs/audit/GHOSTBRAIN_V2_FUNCTIONAL_TESTS.md`, `GHOSTBRAIN_V2_SECURITY_REVIEW.md`, `GHOSTBRAIN_V2_VISUAL_AUDIT.md` and their logs/screenshots for exact assertions. Existing screenshots are baseline evidence; no after screenshots or fresh UI rendering claimed for a documentation-only phase. Builds are retained because application source is unchanged. No lint or installer/package script exists. No large download, production profile launch or real-user pairing performed.

## Stage outcome and next acceptance gate

Files created: this report plus `docs/implementation/logs/ux-v2-phase01/` inventory/status/check logs. Updated: PROJECT_HUB.md and PROJECT_HUB.html with this checkpoint. Matching deliverable copies are in workspace outputs/ux-v2-phase01. Reused services: existing preload/IPC, worker/indexing, storage, relay and shared UI; none replaced. New dependencies: none. Application regressions introduced: none intended; source fingerprints unchanged.

Phase 1 acceptance is met for discovery/mapping/baseline documentation. Overall product acceptance is NOT met. Required later manual/runtime checks include all settings screenshots, 125% zoom, physical mobile keyboard/PWA, real paired mobile chat/source preview, successful model inference and installer startup. No fake screenshots will substitute for blocked journeys.

Next phase is **2: design tokens and shared controls**, confined to shared UI/styles and representative component rendering. It must verify dark/light, focus, reduced motion, official-logo proportions, states and frontend builds before Phase 3. Stop here per assignment; no Phase 2 implementation performed.


## Phase 2 checkpoint — 2026-10-26

Shared visual foundations completed; see [Phase 2 report](02-design-tokens-and-controls.md). Three shared UI files changed; backend/official assets unchanged. Five-package typecheck, both production builds and 42 isolated component assertions pass. Historical release blockers remain unresolved. Phase 3 not started.


## Phase 3 checkpoint — 2026-10-28

Desktop shell/assistant renderer refinement complete; see [Phase 3 report](03-desktop-shell-and-assistant.md). Final typecheck/build and 21 real-I/O checks pass. Readable source-only chat, multiline keyboard composer, safe source preview lifecycle, compact model guidance, real chunk counts and archive confirmation implemented. Backend unchanged; LLM generation and prior release blockers remain unverified/unresolved. Phase 4 not started.



## Checkpoint update — Phase 4 Knowledge, Activity and Devices — 2026-10-28

Completed renderer-only management refinements: real folder/section counts and monitoring state, visible re-index failures, confirmed index removal, compact persisted-question navigation, actual authorization records, real invitations and confirmed revocation. Unsupported file/drop/LAN/QR functionality remains explicitly unavailable; browser pairing and encrypted-sync defects are visible. Official artwork and backend boundaries preserved; no dependencies added.

Final five-package typecheck and desktop production bundle PASS. Isolated Electron/files/SQLite/native-device checks: 21/21 PASS, including original-file preservation, re-index retrieval, revoked reconnect rejection and dark/light layouts at 800/1280 CSS px. This does not verify browser pairing, deployed relay, LLM inference or packaging. Product release remains NO-GO.

Report: docs/implementation/04-knowledge-activity-devices.md. Logs: docs/implementation/logs/ux-v2-phase04/. Screenshots: docs/implementation/screenshots/ux-v2-phase04/. No production restart or release. Phase 4 scoped checkpoint complete; Phase 5 not started.

---


## Checkpoint update — Phase 5 Settings and onboarding — 2026-10-28

Completed scoped renderer refinement: seven settings sections, persisted Dark/Light/System preferences, native modal focus containment/restoration, shared real model controls, resumable setup and real prerequisite revalidation. Installed weights are not labeled ready; unavailable controls and known security gaps are explicit. Official assets, main/preload, backend services and schema remain unchanged; no new dependencies.

Final five-package typecheck and desktop production bundle PASS. Three-process isolated real-I/O run: 49 PASS, 1 NOT EXERCISED. Actual theme/setup/source persistence, model-file discovery/removal/recovery, keyboard behavior and 33 responsive assertions passed. Failed-save rollback remains unverified because Electron file-origin storage accepted the bounded quota probe. Earlier failed attempts and the fixed narrow-layout/focus regressions are retained in logs.

Report: docs/implementation/05-settings-and-onboarding.md. Logs: docs/implementation/logs/ux-v2-phase05/. Screenshots: docs/implementation/screenshots/ux-v2-phase05/. Valid inference, network downloads, native pickers, mobile and release packaging were not certified. Release remains NO-GO. No production restart or release. Phase 6 not started.

---


## UI/UX completion — Phase 6 Mobile and marketing — 2026-10-28

Completed scoped web presentation: separate public product and companion views, official assets/shared themes, responsive Chat/Knowledge/Devices/More, safe pairing errors and factual unavailable states. Public simulated demos and unsupported claims are no longer routed. No backend/protocol/schema changes or new dependencies.

Workspace typecheck and web/desktop production bundles PASS. Final isolated real-I/O browser suite: 63 PASS, 2 BLOCKED, 1 INFO, zero FAIL. Both themes, keyboard focus, narrow layouts, localStorage persistence and token contrast verified; minimum tested contrast 5.59:1. Current Chrome reached the real desktop service but fresh-invitation authorization failed; Electron browser additionally lacks the required WebCrypto algorithm. Successful mobile chat/citations/sync remain unverified. Earlier failures and fixes retained in logs.

Report: docs/implementation/06-mobile-and-marketing.md. Logs: docs/implementation/logs/ux-v2-phase06/. Screenshots: docs/implementation/screenshots/ux-v2-phase06/. Full mobile acceptance is BLOCKED; known initial-history privacy, pairing, ingestion, encryption and release gaps remain. Release NO-GO. No publication or production restart. Phase 7 not started.

---


## Final handover — Phase 7 QA — 2026-10-28

UI/UX phases and bounded final QA documented. Fresh typecheck, desktop production bundle and web production build passed. Final real-I/O checks: 168 PASS, 2 BLOCKED, 1 NOT EXERCISED, 1 INFO; no final failed assertions. Captured 89 screenshots covering dark/light, desktop/mobile layouts, real source states, settings and onboarding. Initial legacy test-script failures were corrected to follow the real resumable setup flow; original logs retained. No application code changed in Phase 7.

Release remains NO-GO. Must fix readable initial history sync, hardlink ingestion authorization, unkeyed database storage, browser pairing, fabricated entitlement/runtime values; validate real model inference and installer packaging. Full mobile acceptance remains blocked. Failed-save rollback, physical-phone/deployed-network and other manual gaps remain explicitly recorded. No publication or next implementation stage.

Final handover: docs/implementation/GHOSTBRAIN_V2_FINAL_HANDOVER.md. Phase 7 report: docs/implementation/07-visual-regression-qa.md. Evidence: docs/implementation/logs/ux-v2-phase07/ and docs/implementation/screenshots/ux-v2-phase07/. These are the latest status; earlier stop notes are historical.

---
