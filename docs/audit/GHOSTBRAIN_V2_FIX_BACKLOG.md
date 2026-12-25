# GhostBrain 2.0 prioritized fix backlog

Date: 2026-10-26 (Asia/Calcutta). Branch: `feat/ghostbrain-2-design-baseline`. Commit: `49c8f1eb22027bf4a7ba23389b2813e1632da29b` plus the recorded dirty working tree. This audit certifies only the inspected snapshot, not that commit alone.

No task below was implemented. Priorities express impact and required release gates, not an assertion that the redesign introduced the issue. P0 confidentiality/data-boundary issues precede P1 product blockers. Validation-only R09 is explicitly not a diagnosed code regression.

## R01 — P0 — Relay confidentiality

- Problem: Initial history is sent as plaintext SYNC_INIT as well as encrypted DATA.
- Expected behavior / suggested repair: Transmit application history only inside authenticated encrypted envelopes; inspect first connect and reconnect wire traffic.
- Evidence: Source; checks.json wire_has_no_plaintext_history_or_fake_runtime FAIL; encrypted_native_query_roundtrip PASS
- Likely affected files: apps/desktop/src/main/relay-client.ts:258,273,282; apps/web/src/lib/relay-client.ts:189
- Requirements: G-13, J-17.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Confidentiality or authorization/data-protection boundary is demonstrably unmet; release must stop.

## R02 — P0 — Source authorization

- Problem: Hardlinked content outside the authorized root enters retrievable vectors, despite direct-read denial.
- Expected behavior / suggested repair: Apply a reviewed authorization policy before ingestion and retrieval; plan index reconciliation separately; test links and original-file preservation.
- Evidence: Fresh physical hardlink fixture; checks.json hardlinked_content_excluded_from_index FAIL and junction_hardlink_boundary PASS
- Likely affected files: apps/desktop/src/main/workers/rag-worker.js:195,272; apps/desktop/src/main/workers/safe-write.js:60
- Requirements: C-18, D-14, D-16, J-03, J-07.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Confidentiality or authorization/data-protection boundary is demonstrably unmet; release must stop.

## R03 — P0 — Encryption at rest

- Problem: Fresh main SQLite is unkeyed; worker uses a different plain SQLite driver. Encryption requirement is unmet, not proven a new regression.
- Expected behavior / suggested repair: Approve a separate encryption/key lifecycle/migration and backup/restore plan; verify unreadability without keys and authorized reopen across both drivers.
- Evidence: Fresh disk database header, reopen and integrity; checks.json sqlite_encryption_at_rest FAIL, database_integrity_and_restart_reopen PASS
- Likely affected files: apps/desktop/src/main/db/index.ts:31,34,129; apps/desktop/src/main/db/vector-store.js:19,107,367
- Requirements: J-14.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Confidentiality or authorization/data-protection boundary is demonstrably unmet; release must stop.

## R04 — P1 — Browser authentication

- Problem: A fresh valid browser invitation is rejected. Browser raw-code HMAC differs from desktop PBKDF2-derived HMAC.
- Expected behavior / suggested repair: Align the existing protocol using cross-runtime vectors; test actual Chrome/phone pairing, expiry, replay, encrypted history and reconnect without bypasses.
- Evidence: Fresh Chrome 155 real socket handshake; mobile-checks.json browser_pairing_against_real_desktop FAIL; Source; checks.json native_authorization_real_socket, expired_and_invalid_invitation_denied, replayed_invitation_denied, revocation_denies_native_reconnect
- Likely affected files: apps/web/src/lib/relay-client.ts:28,185,213; apps/web/src/components/remote/MobileRemote.tsx:1; apps/desktop/src/main/ipc.ts:553; apps/desktop/src/main/relay-client.ts:28,214,239; apps/web/src/lib/relay-client.ts:28
- Requirements: G-15, G-17, H-04, H-14, J-16.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Required product/release behavior is broken, unsupported, misleading or lacks essential operational evidence.

## R05 — P1 — Entitlements

- Problem: IPC returns active PERSONAL and rolling dates with no license verifier. LAN/Cloud+ entitlement is not enforced as specified.
- Expected behavior / suggested repair: Use approved trusted entitlement verification or unavailable state; test valid/expired/revoked license and server-side mode gates.
- Evidence: Source and actual license IPC on fresh DB; checks.json runtime_license_truthfulness FAIL
- Likely affected files: apps/desktop/src/main/ipc.ts:495; docs/02-LICENSING-AND-BILLING.md
- Requirements: G-03, J-18.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Required product/release behavior is broken, unsupported, misleading or lacks essential operational evidence.

## R06 — P1 — Runtime truthfulness

- Problem: Initial sync hardcodes CPU load 14, GPU_HIGH, Qwen/Gemma model and online=true. Device authorization is also labelled Syncing in settings.
- Expected behavior / suggested repair: Use measured runtime and last verified session data, separate authorization from connection; test no-model, CPU-only and disconnected devices.
- Evidence: Source; checks.json wire_has_no_plaintext_history_or_fake_runtime FAIL; encrypted_native_query_roundtrip PASS; Source; assistant-checks.json settings_category_navigation, settings_focus_containment; checks.json theme_survives_reload
- Likely affected files: apps/desktop/src/main/relay-client.ts:258,273,282; apps/web/src/lib/relay-client.ts:189; apps/desktop/src/renderer/src/components/SettingsModal.tsx:319,332,396,471,999; apps/desktop/src/renderer/src/App.tsx:60,321
- Requirements: B-11, F-08, F-13, G-01, G-10, H-10.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Required product/release behavior is broken, unsupported, misleading or lacks essential operational evidence.

## R07 — P1 — Release packaging

- Problem: No package script, installer/signing setup or clean-machine evidence; startup hardcodes D: userData and opens DevTools.
- Expected behavior / suggested repair: Create a reviewed packaging/storage plan; verify native ABI/resources, install, upgrade, relaunch and uninstall on clean supported machines.
- Evidence: Source; checks.json renderer_bridge_and_isolation; production bootstrap not executed; Baseline evidence reviewed against fresh logs/typecheck.log, tests.log, desktop-build.log, web-build.log; not an old-build A/B runtime comparison
- Likely affected files: apps/desktop/src/main/index.ts:15,130,139,184,208; apps/desktop/src/preload/index.ts:16; docs/implementation/00-regression-baseline.md; docs/implementation/00-architecture-map.md; apps/desktop/package.json
- Requirements: B-03, B-14, J-01.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Required product/release behavior is broken, unsupported, misleading or lacks essential operational evidence.

## R08 — P1 — Marketing/security claims

- Problem: Rendered Zero Cloud Leaks and secure-mirroring claims conflict with wire evidence; static sample latency is labelled LATENCY.
- Expected behavior / suggested repair: Remove or substantiate all guarantees and benchmarks; clearly label examples; align privacy wording with verified transport and storage.
- Evidence: Source and actual browser DOM; mobile-checks.json marketing_responsive_and_static_claims; screenshots/marketing-390.png; Source; checks.json wire_has_no_plaintext_history_or_fake_runtime FAIL; encrypted_native_query_roundtrip PASS
- Likely affected files: apps/web/src/components/landing/LandingPage.tsx:50,117,169,266,335,500,542,592,607; apps/web/src/App.tsx:1; apps/desktop/src/main/relay-client.ts:258,273,282; apps/web/src/lib/relay-client.ts:189
- Requirements: I-03, I-06, I-07, I-13.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Required product/release behavior is broken, unsupported, misleading or lacks essential operational evidence.

## R09 — P1 — Local inference validation gap

- Problem: No successful actual GGUF load/inference in this audit; prior logs show native allocation failures. Cause is not proven to be a UI regression.
- Expected behavior / suggested repair: On a resource-adequate isolated supported host execute model load, stream, general chat, failure recovery and relaunch; record real model/backend/memory.
- Evidence: Source; current unit tests; prior native model allocation failure inspected in docs/implementation/logs/10/checks-before-hardening.json; no new successful inference/download
- Likely affected files: apps/desktop/src/main/workers/model-installer.js; apps/desktop/src/main/workers/hardware-profiler.js; apps/desktop/src/main/workers/rag-worker.js; apps/desktop/src/main/ipc.ts:607,709
- Requirements: C-03, C-08, E-08, E-09, E-10, E-15, F-06, J-04, J-05.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Required product/release behavior is broken, unsupported, misleading or lacks essential operational evidence.

## R17 — P1 — Nearby/QR integration

- Problem: No actual QR renderer/authorized endpoint discovery or demonstrated LAN HTTPS service; instructions still say scan QR.
- Expected behavior / suggested repair: Implement only after endpoint/auth/certificate scope is verified; otherwise explicitly unavailable; test physical QR, expiry, LAN TLS and reachability.
- Evidence: Source; checks.json native_authorization_real_socket, expired_and_invalid_invitation_denied, replayed_invitation_denied, revocation_denies_native_reconnect; Source; assistant-checks.json settings_category_navigation, settings_focus_containment; checks.json theme_survives_reload
- Likely affected files: apps/desktop/src/main/ipc.ts:553; apps/desktop/src/main/relay-client.ts:28,214,239; apps/web/src/lib/relay-client.ts:28; apps/desktop/src/renderer/src/components/SettingsModal.tsx:319,332,396,471,999; apps/desktop/src/renderer/src/App.tsx:60,321
- Requirements: G-02, G-04, G-12, J-15.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Required product/release behavior is broken, unsupported, misleading or lacks essential operational evidence.

## R24 — P1 — Semantic retrieval claim

- Problem: Active vectors are 256-dimensional hash projections while metadata names MiniLM/384; learned semantic retrieval is not established.
- Expected behavior / suggested repair: Report actual algorithm/dimensions; separately plan any embedding change and reindex migration; test relevance on a documented dataset.
- Evidence: Fresh disk database header, reopen and integrity; checks.json sqlite_encryption_at_rest FAIL, database_integrity_and_restart_reopen PASS
- Likely affected files: apps/desktop/src/main/db/index.ts:31,34,129; apps/desktop/src/main/db/vector-store.js:19,107,367
- Requirements: D-16, J-06, J-10.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Required product/release behavior is broken, unsupported, misleading or lacks essential operational evidence.

## R10 — P2 — Assistant composition

- Problem: Single-line input cannot supply Shift+Enter newline; no attachment picker, advanced mode selector or formatted code-block renderer.
- Expected behavior / suggested repair: Scope supported composer/file APIs first; add multiline and accessible code presentation using existing inference paths; test long text and copy result.
- Evidence: Source; checks.json search_only_stream_and_citations; assistant-checks.json keyboard_submit_real_query_and_citation_preview, empty_composer_disabled
- Likely affected files: apps/desktop/src/renderer/src/components/MainSearchArea.tsx:80,202,215,466,595
- Requirements: C-04, C-07, C-12.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Important workflow, accuracy, accessibility or verification gap prevents full acceptance.

## R11 — P2 — Assistant recovery

- Problem: Retry dispatches assistant msg.text instead of retaining the failed original user question; missing-source errors expose raw technical wording.
- Expected behavior / suggested repair: Retain original request for retry and display actionable safe errors; test failed inference and removed source with real I/O.
- Evidence: Source; checks.json search_only_stream_and_citations; assistant-checks.json keyboard_submit_real_query_and_citation_preview, empty_composer_disabled; Source; assistant-checks.json missing_source_error, context_panel_dismissal; checks.json retrieval_and_authorized_citation
- Likely affected files: apps/desktop/src/renderer/src/components/MainSearchArea.tsx:80,202,215,466,595; apps/desktop/src/renderer/src/App.tsx:49; components/ContextPanel.tsx:4 (under renderer/src); apps/desktop/src/main/workers/safe-write.js:60
- Requirements: C-10.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Important workflow, accuracy, accessibility or verification gap prevents full acceptance.

## R12 — P2 — Knowledge integrations

- Problem: Add File, per-file listing, Explorer and user exclusions are unavailable; advertised drop uses removed File.path instead of a secure native mapping.
- Expected behavior / suggested repair: Define narrowly scoped secure integrations; disable unsupported drop advertising until native gesture is verified; test real files and exclusions.
- Evidence: Source; checks.json secure_preload_folder_indexing, remove_index_preserves_physical_sources; screenshots/desktop-knowledge.png
- Likely affected files: apps/desktop/src/renderer/src/components/KnowledgeManagement.tsx:13,24,45,52; apps/desktop/src/main/ipc.ts:243,310,440
- Requirements: C-15, D-02, D-03, D-12, D-13, F-11.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Important workflow, accuracy, accessibility or verification gap prevents full acceptance.

## R13 — P2 — Index status

- Problem: Progress completion and watcher-active state are not reliably authoritative; no initial pause-state fetch; per-file failures/status incomplete.
- Expected behavior / suggested repair: Use authoritative watcher/job state including done/error, initial paused state and partial failure; test paused mount and watcher completion.
- Evidence: Source; checks.json secure_preload_folder_indexing, remove_index_preserves_physical_sources; screenshots/desktop-knowledge.png; Source; checks.json real_watcher_change_and_delete; assistant-checks.json developer_source_identifier
- Likely affected files: apps/desktop/src/renderer/src/components/KnowledgeManagement.tsx:13,24,45,52; apps/desktop/src/main/ipc.ts:243,310,440; apps/desktop/src/main/indexer/watcher.ts:44,61,66; apps/desktop/src/main/workers/rag-worker.js:195,211,272
- Requirements: D-06, D-07, D-08, D-09.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Important workflow, accuracy, accessibility or verification gap prevents full acceptance.

## R14 — P2 — Onboarding readiness

- Problem: Catalog fallback is labelled recommended without compatibility proof; GPU/disk missing; Ready can complete with neither model nor knowledge; no readiness gate.
- Expected behavior / suggested repair: Separate search-ready/AI-ready/setup-incomplete; require catalog compatibility evidence, real storage/error recovery and prerequisite revalidation.
- Evidence: Source; checks.json fresh_onboarding_resume, onboarding_keyboard_focus_contained, onboarding_completion_and_reload; screenshots/onboarding-system-dark.png; Source; current unit tests; prior native model allocation failure inspected in docs/implementation/logs/10/checks-before-hardening.json; no new successful inference/download
- Likely affected files: apps/desktop/src/renderer/src/components/Onboarding.tsx:13,28,52,58,73; apps/desktop/src/main/workers/model-installer.js; apps/desktop/src/main/workers/hardware-profiler.js; apps/desktop/src/main/workers/rag-worker.js; apps/desktop/src/main/ipc.ts:607,709
- Requirements: E-02, E-04, E-05, E-06, E-07, E-11, E-16.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Important workflow, accuracy, accessibility or verification gap prevents full acceptance.

## R15 — P2 — Settings persistence/state

- Problem: Only theme reload persistence proven; system theme, ordinary preferences, search styles and real encryption status absent; network state is renderer-local.
- Expected behavior / suggested repair: Expose only existing supported persisted preferences; surface save errors and verified runtime/encryption state; test full process restart and rollback.
- Evidence: Source; assistant-checks.json settings_category_navigation, settings_focus_containment; checks.json theme_survives_reload
- Likely affected files: apps/desktop/src/renderer/src/components/SettingsModal.tsx:319,332,396,471,999; apps/desktop/src/renderer/src/App.tsx:60,321
- Requirements: C-14, F-02, F-03, F-04, F-07, F-09, F-12, F-15, J-19.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Important workflow, accuracy, accessibility or verification gap prevents full acceptance.

## R16 — P2 — Destructive confirmation

- Problem: Revoke and shared-history clear lack appropriate confirmation; Cancel in autosave settings is misleading.
- Expected behavior / suggested repair: Confirm irreversible supported operations with explicit scope and use accurate close labels; test cancel leaves data/authorization untouched.
- Evidence: Source; assistant-checks.json settings_category_navigation, settings_focus_containment; checks.json theme_survives_reload; Source; mobile-checks.json mobile_viewports_layout, mobile_theme_persistence, unauthenticated_composer_denied; screenshots/mobile-final-320.png
- Likely affected files: apps/desktop/src/renderer/src/components/SettingsModal.tsx:319,332,396,471,999; apps/desktop/src/renderer/src/App.tsx:60,321; apps/web/src/App.tsx:9; apps/web/src/components/remote/MobileRemote.tsx:15,26,38; apps/web/src/hooks/useRelayClient.ts
- Requirements: F-05.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Important workflow, accuracy, accessibility or verification gap prevents full acceptance.

## R18 — P2 — Mobile completion

- Problem: Knowledge is a citation list, not authorized search or preview; bottom tabs require pairing; mobile connected flows blocked.
- Expected behavior / suggested repair: After authentication repair, test real authorized source browsing/search/previews and offline/reconnect/expiry/revocation on physical phone.
- Evidence: Source; mobile-checks.json mobile_viewports_layout, mobile_theme_persistence, unauthenticated_composer_denied; screenshots/mobile-final-320.png; Fresh Chrome 155 real socket handshake; mobile-checks.json browser_pairing_against_real_desktop FAIL
- Likely affected files: apps/web/src/App.tsx:9; apps/web/src/components/remote/MobileRemote.tsx:15,26,38; apps/web/src/hooks/useRelayClient.ts; apps/web/src/lib/relay-client.ts:28,185,213; apps/web/src/components/remote/MobileRemote.tsx:1
- Requirements: H-03, H-06, H-07, H-08, H-11, H-12, H-13, H-18.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Important workflow, accuracy, accessibility or verification gap prevents full acceptance.

## R19 — P2 — PWA/privacy verification

- Problem: Manifest exists but installation, physical keyboard and offline lifecycle not verified; browser private JWK stored in localStorage on marketing origin.
- Expected behavior / suggested repair: Review same-origin script/key exposure, narrow CSP and safe cache policy; validate install and offline/reconnect without sensitive caching.
- Evidence: Source; mobile-checks.json manifest_assets_and_no_sensitive_cache (zero service workers; installation not certified); Fresh Chrome 155 real socket handshake; mobile-checks.json browser_pairing_against_real_desktop FAIL
- Likely affected files: apps/web/public/manifest.webmanifest:1; apps/web/index.html:1; apps/web/src/lib/relay-client.ts; apps/web/src/lib/relay-client.ts:28,185,213; apps/web/src/components/remote/MobileRemote.tsx:1
- Requirements: G-16, H-09, H-16, H-17.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Important workflow, accuracy, accessibility or verification gap prevents full acceptance.

## R20 — P2 — Commercial destinations

- Problem: No verified installer/license portal/checkout configuration; multiple plan/contact buttons open pairing. Hardware planner has no benchmark support.
- Expected behavior / suggested repair: Connect approved release/provider destinations or label unavailable; validate estimator against supported catalog; test every commercial link.
- Evidence: Source and actual browser DOM; mobile-checks.json marketing_responsive_and_static_claims; screenshots/marketing-390.png; Source and actual license IPC on fresh DB; checks.json runtime_license_truthfulness FAIL
- Likely affected files: apps/web/src/components/landing/LandingPage.tsx:50,117,169,266,335,500,542,592,607; apps/web/src/App.tsx:1; apps/desktop/src/main/ipc.ts:495; docs/02-LICENSING-AND-BILLING.md
- Requirements: I-04, I-05, I-09, I-10, I-11, I-14.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Important workflow, accuracy, accessibility or verification gap prevents full acceptance.

## R21 — P2 — Accessible interaction

- Problem: Settings Shift+Tab escapes modal; stream announcements absent; small targets require WCAG spacing assessment; legacy focus/contrast incomplete.
- Expected behavior / suggested repair: Use consistent modal focus/inert behavior and meaningful live updates; audit accessible names, measured contrast and 24px target/spacing exceptions with assistive tech.
- Evidence: Source, DOM/contrast/keyboard checks; assistant-checks.json settings_focus_containment FAIL; no screen reader run; Source; assistant-checks.json settings_category_navigation, settings_focus_containment; checks.json theme_survives_reload
- Likely affected files: apps/web/src/ui/tokens.css:21,80; apps/web/src/ui/Overlays.tsx:1; apps/desktop/src/renderer/src/components/SettingsModal.tsx:332; MainSearchArea.tsx:466; apps/desktop/src/renderer/src/components/SettingsModal.tsx:319,332,396,471,999; apps/desktop/src/renderer/src/App.tsx:60,321
- Requirements: A-07, A-14, A-16, B-06, H-18, I-13, K-01, K-02, K-03, K-04, K-05, K-06, K-07, K-09, K-10.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Important workflow, accuracy, accessibility or verification gap prevents full acceptance.

## R23 — P2 — Performance verification

- Problem: Duplicate 3-second telemetry polling; no large-list/conversation or startup baseline comparison.
- Expected behavior / suggested repair: Measure consolidated polling and representative data sizes; record startup/CPU/memory on fixed hardware before claiming improvement.
- Evidence: Source; checks.json performance_measurements; logs/web-build.log; no Task 00 runtime performance sample
- Likely affected files: apps/desktop/src/renderer/src/App.tsx:44,195; components/MainSearchArea.tsx:93 (under renderer/src); apps/desktop/src/main/relay-client.ts
- Requirements: C-11, D-15, K-11, K-12, K-13, K-14, K-15, K-16, K-17.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Important workflow, accuracy, accessibility or verification gap prevents full acceptance.

## R25 — P2 — Electron security hardening

- Problem: Context isolation is on and Node integration off, but sandbox is false; sender/origin checks incomplete and external URL handling broad.
- Expected behavior / suggested repair: Review exact sender frames and URL schemes plus sandbox compatibility; execute narrow negative tests before changing architecture.
- Evidence: Source; checks.json renderer_bridge_and_isolation; production bootstrap not executed; Source; checks.json native_authorization_real_socket, expired_and_invalid_invitation_denied, replayed_invitation_denied, revocation_denies_native_reconnect
- Likely affected files: apps/desktop/src/main/index.ts:15,130,139,184,208; apps/desktop/src/preload/index.ts:16; apps/desktop/src/main/ipc.ts:553; apps/desktop/src/main/relay-client.ts:28,214,239; apps/web/src/lib/relay-client.ts:28
- Requirements: B-15, G-16, J-03.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Important workflow, accuracy, accessibility or verification gap prevents full acceptance.

## R26 — P2 — Audit/verification infrastructure

- Problem: Six named specification/acceptance files missing; no lint or package script; prior reports overstate acceptance.
- Expected behavior / suggested repair: Restore approved scope and executable acceptance evidence; establish lint/packaging gates and track unresolved matrices without claiming completion.
- Evidence: Baseline evidence reviewed against fresh logs/typecheck.log, tests.log, desktop-build.log, web-build.log; not an old-build A/B runtime comparison
- Likely affected files: docs/implementation/00-regression-baseline.md; docs/implementation/00-architecture-map.md; apps/desktop/package.json
- Requirements: J-20.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Important workflow, accuracy, accessibility or verification gap prevents full acceptance.

## R22 — P3 — Visual consistency

- Problem: Monospace dominates assistant/settings; legacy colors/radii and technical headings diverge from the reference; undefined --gb-surface-2.
- Expected behavior / suggested repair: Adopt shared tokens and UI typography within frontend boundaries; compare all real states dark/light without altering official images.
- Evidence: CSS inspection; mobile-checks.json semantic_contrast_both_themes; Source; checks.json search_only_stream_and_citations; assistant-checks.json keyboard_submit_real_query_and_citation_preview, empty_composer_disabled; Source; checks.json fresh_onboarding_resume, onboarding_keyboard_focus_contained, onboarding_completion_and_reload; screenshots/onboarding-system-dark.png
- Likely affected files: apps/web/src/ui/tokens.css:1; apps/desktop/src/renderer/src/index.css:1; apps/web/src/index.css:1; apps/desktop/src/renderer/src/components/MainSearchArea.tsx:80,202,215,466,595; apps/desktop/src/renderer/src/components/Onboarding.tsx:13,28,52,58,73
- Requirements: A-06, A-10, A-11, A-12, A-13, A-15, B-09, F-16, I-12.
- Acceptance test: execute the concrete real-I/O/interaction checks in the suggested repair; retain negative authorization cases and add regression evidence. Do not count a source-only review as a full workflow pass.
- Severity rationale: Presentation inconsistency affects polish/readability but is not independently a security boundary.

