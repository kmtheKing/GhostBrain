# Phase 4 — Knowledge, Activity and Devices

Date: 2026-10-28. Scoped presentation checkpoint complete. Release remains **NO-GO**; Phase 5 is not started.

## Summary and boundaries

Read the root engineering rules and prior Phase 3 checkpoint. Its scoped checks passed; its unresolved release blockers remain. The requested `docs/GHOSTBRAIN_UI_UX_SPEC.md` is absent, as previously recorded. Supplied references guide the layout, while existing services determine available actions. Work remains on `feat/ghostbrain-2-design-baseline`; unrelated dirty files are preserved.

My Knowledge now presents actual folder and searchable-section counts, real watcher state, compact source cards, recoverable re-index errors and confirmed index removal. Initial monitoring status is unknown until loaded. Source paths are collapsed behind details. Unsupported drag-and-drop is explicitly rejected rather than advertised as functional.

Recent Activity shows up to 20 real saved user questions with compact excerpts and timestamps. Opening a question returns to and focuses its existing assistant message. No file/device activity feed is fabricated.

Connected Devices now distinguishes authorization records from a verified live connection. It uses real invitations and confirmed revocation, without decorative QR codes, invented permissions, platform labels or LAN endpoints. An explicit warning identifies the existing browser pairing and encrypted-sync blockers. Closing an invitation hides its code; it does not cancel the server-side invitation before expiration.

## Files changed

All application paths below are under `apps/desktop/src/renderer/src/`:

- `App.tsx`: route integration, real add/remove/re-index result handling, saved-question focus, accurate authorization-update notification.
- `components/KnowledgeManagement.tsx`: real source states, summaries, watcher control and removal confirmation.
- `components/RecentActivity.tsx`: compact persisted-question navigation.
- `components/ConnectedDevices.tsx` (new): authorization overview, invitation and revoke dialogs.
- `components/management.css` (new): shared semantic-token cards and responsive management layouts.

Documentation: this report, `UX_V2_GAP_REPORT.md`, root `PROJECT_HUB.md` and `PROJECT_HUB.html`; evidence under `logs/ux-v2-phase04/` and `screenshots/ux-v2-phase04/`. No dependencies added. Official logo assets unchanged.

The 125-file before/after fingerprint check found only App, KnowledgeManagement and RecentActivity changed among tracked baseline entries. The two new renderer files are listed above. Existing main/preload, inference, worker, database, protocol and official-asset fingerprints remained identical. This comparison is scoped to the inventoried files, not a repository-wide security audit.

## Existing services reused

The existing preload/IPC calls provide `getIndexStatus`, index progress events, pause/resume, directory listing/add/remove/re-index, persisted chat history, pairing sessions, paired-device listing and revocation. FolderWatcherManager, WorkerManager, vector storage, SQLite, native identity signing and RelayClient execute unchanged. Existing shared Button, Alert, Dialog, Progress and branding/theme controls are reused. No new backend interfaces, migrations, encryption settings or networking implementations were introduced into the app.

## Executed validation

Commands were run from `C:/Users/kamal/Documents/Codex/2026-10-25/c-users-kamal-gemini-config-skills`:

```powershell
pnpm.cmd --dir 'D:\My Projects\GhostBrain' -r typecheck
$env:NODE_OPTIONS='--max-old-space-size=192 --max-semi-space-size=4'
pnpm.cmd --dir 'D:\My Projects\GhostBrain' --filter @ghostbrain/desktop exec electron-vite build --outDir 'C:/Users/kamal/Documents/Codex/2026-10-25/c-users-kamal-gemini-config-skills/work/ux-v2-phase04/desktop-out'
node work/ux-v2-phase04/build-qa.mjs
$p = Start-Process -FilePath 'D:\My Projects\GhostBrain\apps\desktop\node_modules\electron\dist\electron.exe' -ArgumentList 'work/ux-v2-phase04/verify-management.cjs' -WindowStyle Hidden -RedirectStandardOutput 'outputs/ux-v2-phase04/logs/runtime-stdout.txt' -RedirectStandardError 'outputs/ux-v2-phase04/logs/runtime-stderr.txt' -PassThru
$p.WaitForExit()
```

| Check | Actual result |
|---|---|
| Final five-package typecheck | PASS |
| Desktop production bundle | PASS; this is not an installer/package test |
| Real isolated management runner | **21/21 PASS**, exit 0 |
| Source counts / initially paused watcher | PASS; two real indexed sections |
| Resume / pause | PASS against actual watcher state |
| Modified file re-index / retrieval | PASS; new physical file content found |
| Missing directory / recovery | PASS; real rename caused visible failure, restored source re-indexed |
| Unsupported drop guidance | PASS; DOM drop event, no mocked backend |
| Saved question / navigation / focus | PASS; persisted SQLite question, compact excerpt, focus on existing message |
| Real invitation / native authorization | PASS; real DB invitation and signed native handshake |
| Revocation / reconnect denial | PASS; cancel retained access, confirmation revoked identity, real reconnect rejected |
| Confirmed index removal | PASS; original file content remained intact and vector rows were removed |
| Both themes at 800 and 1280 CSS px | 12/12 layout assertions PASS across three routes |

The native transport test uses an isolated loopback WebSocket forwarding server, real client cryptography and a temporary identity. It does **not** verify deployed Cloud+ infrastructure, the production relay server or browser pairing. No production database/profile was used. No backend response or persisted device record was mocked. Empty model storage avoids claiming LLM inference success.

Expected stderr contains the deliberately missing directory error and denied revoked-device handshake. These are successful negative tests, not hidden failures. No failed assertions in this Phase 4 run. The full unit suite, LLM generation, mobile build and packaging were not rerun for this renderer scope. Earlier results retain their original dates and limitations.

## Visual evidence

Reviewed screenshots show legible dark/light summaries, compact activity and truthful device states. Narrow device content scrolls vertically; no document-level horizontal overflow was detected. Screenshots are device-scaled captures of the stated CSS widths. The official logo remains unchanged. Captures contain only isolated test data, no pairing code.

![Knowledge dark, narrow](screenshots/ux-v2-phase04/dark-800-knowledge.png)
![Knowledge light, narrow](screenshots/ux-v2-phase04/light-800-knowledge.png)
![Activity dark](screenshots/ux-v2-phase04/dark-1280-activity.png)
![Activity light, narrow](screenshots/ux-v2-phase04/light-800-activity.png)
![Devices dark, narrow](screenshots/ux-v2-phase04/dark-800-devices.png)
![Devices light, narrow](screenshots/ux-v2-phase04/light-800-devices.png)

## Gaps, manual verification and risks

- Individual file import/browsing, secure Electron 35 drop-path mapping, exclusions, Explorer integration and per-source watcher controls are unavailable through the current bridge. Omitted rather than simulated. Monitoring is global and does not cancel current indexing.
- Source status does not prove exhaustive indexing or file availability; cards deliberately say Searchable / No indexed sections, with actual active/error states. No invented per-file totals.
- Activity is persisted questions only, not a general audit log. Large production histories/source lists were not performance-tested here.
- Device activity is last reported metadata, not proof of current reachability. LAN HTTPS setup, trusted browser QR endpoint, fresh phone pairing, expiry UX timing, invitation replay and external relay outages need separate verification. Native authorization success does not resolve the browser proof mismatch.
- Existing plaintext initial sync, hardlink ingestion authorization gap, unkeyed database, fabricated entitlement/runtime fields, model-load verification and missing packaging remain release blockers. This phase neither repairs nor certifies those boundaries.
- Shared dialog behavior is reused; saved-message focus was checked. Full keyboard traversal, screen-reader review, native folder-picker interaction and physical phone testing were not performed in this run.
- No production restart, user-data migration, commit, publish or release occurred.

## Acceptance

**Phase 4 renderer scope met:** reference-aligned management screens use existing real data/actions, unsupported controls are truthful, both themes and narrow layouts are checked, destructive authorization/index actions require confirmation, real I/O checks and production compilation pass, backend boundaries are unchanged. **Complete product/release acceptance is not met.** Stop here; Settings/Onboarding Phase 5 requires a new continuation.
