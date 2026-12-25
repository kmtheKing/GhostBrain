# GhostBrain 2.0 — Final handover after Phase 7

Date: 2026-10-28. Repository: `D:/My Projects/GhostBrain`. Branch: `feat/ghostbrain-2-design-baseline`.

**Decision: NO-GO for public release or sensitive remote use.** The UI/UX completion work and bounded Phase 7 QA are finished. This is not a claim that the complete product specification, secure remote synchronization or production release acceptance has passed. No application functionality was changed in Phase 7; only test harnesses, evidence and documentation were added. No dependencies were added, no migration ran, and nothing was published, pushed or released.

## What is done

| Area | Delivered | Status and limit |
| --- | --- | --- |
| Discovery | Architecture/API map, reference inventory, regression and security findings | Complete as documented; master `docs/GHOSTBRAIN_UI_UX_SPEC.md` is still missing. |
| Shared design | Official unchanged logos, semantic tokens, dark/light themes, readable UI typography, shared controls and focus states | Scoped component checks passed; not a full accessibility certification. |
| Desktop shell | Primary navigation, collapsible sidebar, shortcut guards, responsive workspace, existing native window controls | Real Electron checks passed. |
| Assistant | Multiline composer, real search/history, search-only disclosure, citation/source panel, sanitized missing-source error, preview lifecycle | Real search and source reads passed; successful LLM generation is not verified. |
| Knowledge | Actual folder/section counts, watcher pause/resume, reindex, failure display and confirmed index removal | Tested with physical files; originals preserved on index removal. Individual-file intake and exclusions remain unsupported. |
| Activity | Compact persisted-question list and conversation navigation | Works for recorded questions; no fabricated file/device event stream. |
| Desktop devices | Actual authorization records, invitation generation and confirmed revoke | Native test identity and revoked reconnect denial passed; browser pairing remains broken. |
| Settings | Seven sections, persisted theme/System preference, keyboard-safe modal, actual model catalog, explicit unsupported preferences | Persisted settings checks passed; forced failed-save rollback remains unexercised. |
| Onboarding | Welcome → System Check → AI Setup → Add Knowledge → Ready, persisted progress, revalidation | Three-process restart checks passed; setup completion does not claim a loaded model. |
| Companion | Responsive Chat/Knowledge/Devices/More, disabled unauthenticated chat, real pairing UI, safe errors, metadata-only source presentation | UI works in tested states; authenticated browser journey is blocked. |
| Marketing | Official branding, actual desktop image, responsive sections, honest hardware/security/pricing/download states | No public chat, fake benchmark or fake checkout. No public deployment or installer certified. |
| Phase 7 | Fresh builds, isolated real-I/O regression suites, screenshots and review | Bounded QA complete; release gates below remain open. |

## Latest verification

Fresh workspace typechecking, web production build, desktop production bundle and real-service harness build passed. Exact commands and logs are in [Phase 7 QA](07-visual-regression-qa.md). Test totals are recorded there; do not add older phase counts to these reruns as independent product coverage.

Real I/O included physical fixture files, actual indexing and retrieval, SQLite persistence, preload IPC, native window actions, real device identities and authorization over local sockets, localStorage and process restarts. No mocked backend success, invented model output or seeded paired-device records were substituted. Test documents, malformed/incomplete model files and isolated identities are deliberate inputs to actual services, not working model or production-account evidence.

Tested assistant widths are 800/1280/1366/1920 CSS content pixels in both themes; 125% zoom also covered. Settings include both themes, 800/1280 layouts and seven sections at 125%. Management pages use 800/1280. Companion uses 320/360/390/430/768, marketing 320/360/390/430/768/1280. Screenshot files can be larger in physical pixels because Windows display scaling is separate from CSS width.

Chrome reaches the real desktop handler but cannot authorize a fresh invitation. Electron browser testing additionally encounters an unsupported WebCrypto algorithm. Those are blocked positive workflows, not successful pairing tests. The negative checks confirm chat remains disabled after failure.

## Must fix before release

P0 means privacy/security release blocker. P1 means a core capability or trusted-state blocker. These are proposed engineering responsibilities, not assigned personnel.

| Priority / issue | Evidence and affected boundary | Required repair and acceptance proof |
| --- | --- | --- |
| **P0 — Initial history sent in readable form** | Prior independent wire capture; unchanged `apps/desktop/src/main/relay-client.ts`, `sendSyncInit`, sends plaintext SYNC_INIT as well as encrypted delivery | Remove unprotected history transmission through the existing authenticated protocol. Capture initial connect, reconnect, history changes and errors; assert no readable document/chat contents at the relay. Include replay and revocation tests. Browser ignoring plaintext is insufficient. |
| **P0 — Hardlink ingestion escapes source authorization** | Prior real outside-file sentinel became retrievable; `apps/desktop/src/main/workers/rag-worker.js`, `indexFolder`, ingestion/translator boundary. Direct read denial passed but does not protect ingestion | Apply a consistent authorization policy before ingesting and on watcher updates, including hardlinks/junctions/symlinks and races. Demonstrate outside content never enters retrieval. Plan remediation of contaminated indexes separately; never delete originals. |
| **P0 — At-rest encryption requirement unmet** | Prior fresh DB header was ordinary SQLite; main `src/main/db/` has no key and worker uses plain storage | Separately approve/design key lifecycle, SQLCipher configuration, migration, backup, recovery and rollback. Verify main and worker storage, reopen with correct key, rejection with wrong/no key and migration without data loss. Installing a cipher-capable package is not encryption. |
| **P1 — Browser/native pairing contract mismatch** | Fresh Phase 7 Chrome invite rejected. Desktop `pairingHmac` derives a PBKDF2-based proof; web `apps/web/src/lib/relay-client.ts` uses raw-code HMAC | Align existing proof derivation/transcripts without weakening identity checks. Real desktop+browser tests for valid/invalid/expired/replayed invites, pinned identity, restart/reconnect and revoke. Retest crypto support in supported browsers. |
| **P1 — Entitlement is not verified** | `apps/desktop/src/main/ipc.ts`, license status returns fixed active PERSONAL; previous actual IPC audit | Implement verified persisted license/entitlement state and desktop-side mode enforcement. Invalid/expired/offline/grace conditions must behave as specified. Confirm approved pricing before enabling paid checkout. |
| **P1 — Fabricated runtime metadata** | `relay-client.ts` sync includes fixed model/GPU/online values; current UI avoids displaying them | Source every status from the actual runtime or mark unavailable. Test no-model, loading, CPU, actual supported GPU and failed-load states; detection alone is not acceleration. |
| **P1 — Successful local inference not demonstrated** | Earlier native allocation/load attempt failed; current runs intentionally use no loaded model | Diagnose with a valid compatible GGUF and actual available resources. Verify load, generation, streaming, errors, restart and supported cancellation without confusing search-only output with LLM output. This is a verification gap, not proof all inference is broken. |
| **P1 — No validated installer/release path** | Desktop package has dev/build/typecheck/start, no configured packaging script | Define packaging and native-module inclusion, create installer, test clean install/start/update/uninstall and storage paths on supported machines. Frontend bundle success is insufficient. |
| **P2 — Model removal can report success after unlink failure** | Phase 5 source inspection of existing model service; actual failed-removal fixture/catalog behavior covered | Propagate filesystem failure accurately, retain recoverable state and verify permissions/locked-file cases with real I/O. |

The first three findings were confirmed by the independent audit and were not re-exploited in Phase 7. Source review and preservation mean they remain open; passing UI tests does not clear them. Browser pairing was freshly reproduced in Phase 7.

## Unsupported features and remaining verification

- Add File, secure drag-and-drop, file browsing, Open in Explorer, exclusions editor and per-source watcher controls lack verified bridge contracts. Existing supported folder actions remain usable.
- Full mobile knowledge browsing/search and file-content previews are absent. Companion Knowledge can only filter citation metadata received in conversation.
- Nearby LAN HTTPS/certificate flow, real QR invitations/scanning, deployed Cloud+ relay, physical phone keyboard/PWA installation and full offline/reconnect journeys are not verified.
- Start-on-login/tray/notification preferences, density, ranking presets and several diagnostics lack verified persistence/runtime APIs. No fake settings were supplied.
- Real model download/cancel/recovery, disk-full handling, native file pickers, loaded-model chat and long generated responses require end-to-end validation. No large downloads or disk exhaustion were attempted.
- Failed-save rollback could not be forced: Electron file-origin storage accepted the bounded quota probe. This is NOT EXERCISED, not PASS.
- `sandbox:false`, IPC sender/frame authorization, external URL policy, production CSP, browser private-key localStorage, origin separation and log redaction require security review. Context isolation remains true and Node integration false. Marketing no longer loads Google Fonts, but route separation in one web package is not separate-origin deployment.
- Existing vector generation uses hash projection; learned semantic embeddings/search quality are not established by successful indexing tests.
- Performance: no new startup-time, memory, large-source-list or long-conversation benchmark. Emitted bundle sizes are documented in Phase 6/7 logs; no invented speed improvements.
- Accessibility: targeted focus, keyboard, layout and token-contrast checks passed. Screen readers, all contrast combinations, high-contrast OS settings and physical touch require manual review. The narrow onboarding step strip is intentionally scrollable; this is not page-canvas overflow.
- The user-reported EPIPE screenshot was traced in the independent audit to an isolated harness losing its console pipe. Durable redirected launches avoid that test failure. This does not certify detached-console production behavior; no broad exception suppression was added.

## Handover map and safe continuation

1. Start with root `AGENTS.md`, this handover, [Phase 7 QA](07-visual-regression-qa.md), [gap report](UX_V2_GAP_REPORT.md), and [security review](../audit/GHOSTBRAIN_V2_SECURITY_REVIEW.md). Earlier stage stop notes are historical checkpoints, not the latest status.
2. Preserve the dirty working tree. It includes pre-existing main/worker modifications and UI/report files from several phases. Do not reset, replace or automatically commit it. Capture a scoped diff before any next repair.
3. Fix transport confidentiality and ingestion authorization first. Treat encryption migration as its own justified plan. Repair browser pairing and verify real bidirectional chat after confidentiality is established. Do not weaken authorization simply to make the mobile screen connect.
4. Correct entitlement/runtime provenance, validate real model execution, then packaging/deployment. Add missing product integrations only through secure existing architecture or separately reviewed contracts.
5. Rerun negative security checks and journeys A–F with real data in disposable profiles; then repeat UI regression. Require zero P0/P1 blockers, working native inference and mobile authorization, validated installation and documented supported platforms before release approval.

Desktop architecture remains Electron main → validated named IPC → preload → React renderer, with inference/indexing workers and SQLite storage. Web remains a client of the desktop, not a second inference backend. Do not launch the production main entry for disposable tests: it remaps storage to `D:/GhostBrainData`. QA uses isolated profiles and model directories, hidden launch helpers and durable logs.

Stage reports 02–06 contain exact application change lists. Phase 7 adds only `07-visual-regression-qa.md`, this handover, evidence under `logs/ux-v2-phase07/` and `screenshots/ux-v2-phase07/`, and updates to the gap report and both project hubs. Reused services: existing UI, preload/IPC, workers, SQLite, watcher, model catalog and relay clients. No new dependencies or intentional application regressions.

**Acceptance:** the requested handover and bounded visual QA are complete. Full functional/security/release acceptance is not met. Stop here; no automatic release or next implementation stage.
