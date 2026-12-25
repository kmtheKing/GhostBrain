# GhostBrain 2.0 functional verification

Date: 2026-10-26 (Asia/Calcutta). Branch: `feat/ghostbrain-2-design-baseline`. Commit: `49c8f1eb22027bf4a7ba23389b2813e1632da29b` plus the recorded dirty working tree. This audit certifies only the inspected snapshot, not that commit alone.

## Isolation and reproducibility

Fresh output/profile root: `D:/GhostBrain-Independent-Audit-20261026`. Current source was rebuilt and bundled into isolated harness entry points. No application source, production user profile, live paired identity, database schema/configuration, model or original user file was modified. Temporary synthetic Markdown/TypeScript and an outside sentinel under the same disposable profile were the only indexed sources. Generated identities existed only in disposable profiles. Keys/invitations are excluded from exported logs/screenshots.

Test scripts under `scripts/` are copies of reviewed Task10 harnesses with a new output root/session, proper CDP Enter delivery, 320px mobile coverage and supplemental audit assertions. They import current real main services, production-built preload/renderer, actual worker, SQLite, filesystem and crypto. The local WebSocket courier forwards real frames; it is not deployed Cloudflare Durable Object or TLS proof. No mock backend was introduced. The existing 70-test suite contains inherited mocked transport/hardware; its pass is reported separately.

The production bootstrap forcibly selects `D:/GhostBrainData`; it was not launched. The harness does not reproduce native startup/tray/CSP headers exactly. Production startup, installer, LAN HTTPS, WSS deployment, physical phone, successful LLM inference and full restart remain unverified. Historical model load errors were inspected but not rerun; no large model download was attempted.

## Fresh commands and actual outcomes

Commands run from repository unless noted. Build environment: `NODE_OPTIONS=--max-old-space-size=192 --max-semi-space-size=4`; TEMP/TMP redirected to disposable D: temp. All builds completed sequentially.

| Command | Result | Evidence |
|---|---|---|
| `pnpm.cmd -r typecheck` | PASS all five packages | logs/typecheck.log |
| `pnpm.cmd exec vitest run --maxWorkers=1` | PASS 14 files, 70 tests; inherited mocks not real network evidence | logs/tests.log |
| `pnpm.cmd --filter @ghostbrain/desktop exec electron-vite build --outDir D:/GhostBrain-Independent-Audit-20261026/desktop-final` | PASS main, worker, CJS preload, renderer | logs/desktop-build.log |
| `pnpm.cmd --filter @ghostbrain/web build --outDir D:/GhostBrain-Independent-Audit-20261026/web-final` | PASS TypeScript and Vite | logs/web-build.log |
| `node work/final-audit/build-qa.mjs` from Codex workspace | PASS bundle actual services/current source | logs/harness-build.log |
| Electron `work/final-audit/verify-final.cjs`, QA_DESKTOP_ONLY=1, QA_SKIP_MODEL_RETRY=1 | 24 PASS, 4 FAIL, 1 model SKIP, 1 metrics INFO; exit 1 | logs/checks.json, desktop-io-retry.log |
| Electron `work/final-audit/verify-assistant.cjs` | 8 PASS, 1 FAIL (Settings focus escape), 1 contrast INFO; exit 1 | logs/assistant-checks.json |
| Electron `work/final-audit/verify-mobile.cjs`, Chrome155 | 7 PASS, 1 FAIL (real browser pairing), 1 browser INFO; exit 1 | logs/mobile-checks.json |
| Lint / packaging | No configured lint/package script; no false pass. Prior package attempt failure inspected; not rerun as if implementation existed. | manifests; Task10 package log |

The marketing observation harness uses a PASS to mean DOM/measurement capture succeeded; it records `staticLatency:true`. That is evidence for requirement I-05/I-07 FAIL, not a marketing acceptance pass. Similarly manifest asset success is not PWA installation.

First Electron invocation via shell `&` returned prematurely and lost its stdout pipe. User supplied screenshot showed `EPIPE` at the isolated native-api worker log. No test result file was produced. This attempt is INVALID/NOT VERIFIED, not PASS and not an established product regression. Only its verified audit process and children were stopped. Retry used `Start-Process -WindowStyle Hidden -RedirectStandardOutput <log> -RedirectStandardError <errlog> -PassThru`, followed by `WaitForExit()`. Durable rerun completed. Existing unrelated Electron process was preserved.

## Journey results

| Journey | Preconditions / actions actually executed | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|
| 1 New User | Fresh isolated profile; welcome/system/AI/knowledge skip/ready/reload; separately add folder and search/citation | Install, configure AI, Add File, ask, citation | Setup persistence and folder search work; installer/Add File absent and actual LLM not verified | PARTIAL | checks.json onboarding*, secure_preload_folder_indexing; assistant-checks.json |
| 2 Existing User | Isolated persisted history + real indexed fixture; reload/search/citation | Existing knowledge, follow-up, sources | History and source lookup pass; production existing data and LLM follow-up not tested | PARTIAL | chat_sqlite_persistence_reload; assistant-checks.json |
| 3 Developer | Physical example.ts created; real worker re-index; identifier query | Index code, search identifier, open referenced code file | Identifier returns code hit; actual click/open of that code result not executed (Markdown open separately passes) | PARTIAL | assistant-checks.json developer_source_identifier |
| 4 Mobile Pairing | Fresh desktop session and Chrome identity over real loopback sockets | Scan QR, authenticate, ask and answer | No QR implementation; valid browser proof rejected before authenticated chat | FAIL | mobile-checks.json browser_pairing_against_real_desktop |
| 5 Revocation | Isolated native identity paired, revoked via actual IPC, then reconnect | Access denied | Native reconnect denied with revoked DB row; phone/browser flow not available | PARTIAL | checks.json revocation_denies_native_reconnect |
| 6 Settings | Change theme, reload renderer; close/reopen fixture SQLite | Preferences survive full app restart | Theme reload and DB persistence pass; full process restart and another supported preference not exercised | PARTIAL | theme_survives_reload; database_integrity_and_restart_reopen |
| 7 Failure recovery | Empty model directory; setup action inspected; prior model error logs reviewed | Restore model and resume inference | No model restoration or successful inference executed | NOT VERIFIED | worker_boot_real_empty_models; historical model log only |
| 8 Remote disconnect | Native reconnect exercised separately; browser cannot pair | Connected phone offline state then session restoration | Entire connected-browser journey blocked; native reconnect is narrower evidence | NOT VERIFIED | paired_native_reconnect; mobile handshake failure |

## Detailed behavior limits

Search-only streamed output is actual indexed source text, not a generated model response. Real citation preview and missing source alert pass. Missing model and empty composer behave truthfully. Cancellation is not exposed by current inference bridge; no cancellation success claimed. Add Folder tests use the real named IPC with a path, not a physical picker gesture. OS drag-and-drop was not run. UI uses removed File.path and lacks secure mapping, so it is not certified by existence of a dropzone.

Empty authorized device list is truthful. Invitation screenshot is deliberately excluded to avoid exposing temporary credentials. Settings focus violation is newly reproduced: focus first button, Shift+Tab, activeElement leaves role=dialog. Onboarding focus containment passes.

Exact viewport requests: desktop 1280x720,1366x768,1920x1080,800x600; native Windows 125% scaling rounds some measured content widths (see JSON). Mobile Chrome emulation 320,360,390,430,768 at height844. Physical keyboard, portrait rotation, screen reader, full PWA install, large-list load and long-conversation rendering remain NOT VERIFIED.
