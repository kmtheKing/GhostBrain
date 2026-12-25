# Phase 6 — Mobile companion and marketing

Date: 2026-10-28. Branch: `feat/ghostbrain-2-design-baseline`.

## Checkpoint and outcome

Phase 5's scoped report was reviewed: 49 checks passed, failed-save rollback remained unexercised, and release readiness remained NO-GO. The phased completion assignment authorizes Phase 6 mobile/marketing only. Root AGENTS.md and permanent engineering rules apply. `docs/GHOSTBRAIN_UI_UX_SPEC.md` remains missing; supplied references, the phased assignment and existing architecture were used without assuming unsupported services exist.

Phase 6 presentation work is complete. **Full mobile functional acceptance is blocked; release recommendation remains NO-GO.** Real browser pairing fails against the desktop authorization service. No successful chat, streaming, remote citation read or encrypted synchronization is claimed. Phase 7 has not begun.

## Changes and exact files

| File | Change |
| --- | --- |
| `apps/web/src/App.tsx` | Separate public product view from explicitly selected companion; lazy remote bundle; accessible navigation, theme persistence and skip link. |
| `apps/web/src/components/landing/LandingPage.tsx` | Reference-aligned public product page, actual desktop screenshot, factual hardware/security/pricing/download limitations; removed routed simulated demos. |
| `apps/web/src/components/landing/ConnectModal.tsx` | Existing real invitation service with shared dialog, focus containment, cleared codes and sanitized recovery messages. |
| `apps/web/src/components/remote/MobileRemote.tsx` | Chat/Knowledge/Devices/More, responsive composer, real timeline/citation metadata, explicit unavailable states, local unpair and shared-history confirmations. |
| `apps/web/src/components/remote/RemoteExperience.tsx` (new) | Companion entry and pairing-dialog ownership. |
| `apps/web/src/components/remote/remote-presentation.ts` (new) | Safe connection messages, filename-only citation labels and search-result presentation. |
| `apps/web/src/web-shell.css` (new) | Shared-token styling, responsive layout, touch targets and safe-area navigation. |
| `apps/web/index.html` | Accurate metadata and mobile viewport; removed external font requests and default companion manifest. |
| `apps/web/public/manifest.webmanifest` | Shared colors, companion launch URL, unchanged official icon with non-cropping purpose. |
| `apps/web/public/assets/desktop-workspace.png` (new) | Exact Phase 3 isolated desktop screenshot, labeled as build evidence rather than interactive demo. |
| `docs/implementation/06-mobile-and-marketing.md` | This report. |
| `docs/implementation/UX_V2_GAP_REPORT.md`, `PROJECT_HUB.md`, `PROJECT_HUB.html` | Checkpoint and remaining blockers. |
| `docs/implementation/logs/ux-v2-phase06/`, `docs/implementation/screenshots/ux-v2-phase06/` | Commands' output, test harness, earlier failures and visual evidence. |

Existing shared controls/tokens, official logo and lockup, useRelayClient, BrowserRelayClient, real desktop invitation IPC, native RelayClient, worker and SQLite services were reused. No dependencies added. No backend, preload, protocol, schema, encryption, inference, entitlement or indexing implementation changed. Before/after hashes of 125 existing files identify only six existing web files changed; four additional application files are new as listed above. Official asset hashes remain unchanged. Existing unrelated dirty main/worker/renderer and other files were preserved; Git status is not a phase-only diff.

## Verification actually executed

Commands ran from the workspace, with project `D:/My Projects/GhostBrain` and QA folder `work/ux-v2-phase06`:

```powershell
pnpm.cmd --dir 'D:/My Projects/GhostBrain' -r typecheck
pnpm.cmd --dir 'D:/My Projects/GhostBrain' --filter @ghostbrain/web exec vite build --outDir 'C:/Users/kamal/Documents/Codex/2026-10-25/c-users-kamal-gemini-config-skills/work/ux-v2-phase06/web-out'
pnpm.cmd --dir 'D:/My Projects/GhostBrain' --filter @ghostbrain/desktop exec electron-vite build --outDir 'C:/Users/kamal/Documents/Codex/2026-10-25/c-users-kamal-gemini-config-skills/work/ux-v2-phase06/desktop-out'
node work/ux-v2-phase06/build-qa.mjs
# Electron run through hidden Start-Process, durable stdout/stderr and WaitForExit:
& 'D:/My Projects/GhostBrain/apps/desktop/node_modules/electron/dist/electron.exe' work/ux-v2-phase06/verify-web.cjs
```

Workspace typecheck, web production build, desktop production bundle and harness bundling passed. Final browser suite: **63 PASS, 2 BLOCKED, 1 INFO, 0 FAIL**. Machine-readable results: [web-checks.json](logs/ux-v2-phase06/web-checks.json). No separate lint, installer packaging, Lighthouse, screen-reader certification or full backend regression suite was executed in this phase.

The harness used actual production web assets over local HTTP, real localStorage, isolated disk profiles, real desktop IPC/SQLite invitation issuance and native relay authorization. A local WebSocket forwarding fixture carried actual service messages; this is not a deployed Cloud+ test. No fake history, paired devices, responses or authorization success was injected. The unchanged Phase 5 desktop renderer/preload was used by the hidden host; current native source was bundled for the integration test. Current desktop code also received a fresh production build.

Verified public marketing has no chat/pair controls and does not load the remote module; anonymous composer stays disabled; theme survives reload; pairing dialog traps focus and clears codes; manifest is scoped to companion presentation; web has no Node/preload access; no service worker or CacheStorage introduced. Marketing dark/light widths: 320, 360, 390, 430, 768 and 1280 CSS px. Companion dark/light widths: 320, 360, 390, 430 and 768 CSS px across all four tabs. Tested pages had no horizontal overflow and checked header/tab targets met 44px height. Actual Chrome repeated mobile layout checks.

Chrome version: 155.0.8059.85. Ten measured text/action/warning token combinations across both themes exceeded 4.5:1; minimum 5.59:1. This is targeted contrast evidence, not a complete accessibility audit. Screenshot review covered compact marketing, companion knowledge and the light pairing dialog, including visible keyboard focus and preserved logo aspect ratio.

Earlier failures remain in `attempt-1/` and `attempt-2/`. Attempt 1 had 12 marketing layout failures because the brand link target was 40px; fixed to at least 44px without changing artwork. Attempt 2's contrast test failed because of a test-script regex escaping error; corrected and rerun. Earlier false assumptions about Electron reaching the pairing server were corrected by inspecting actual errors.

## Actual pairing blockers

1. Electron's browser test rejected WebCrypto key generation: `Algorithm: Unrecognized name`, before a pairing socket opened. The UI now explains unavailable browser cryptography.
2. Current Chrome reached the real native authorization handler with a newly issued invitation and was rejected: `Pairing code is invalid, expired, or already consumed`. The documented browser/native proof mismatch remains. The rejection is not evidence that the fresh invitation actually expired.
3. Consequently authenticated chat, streaming, live history, received citations, successful reconnect/offline recovery and browser revocation journeys remain blocked. Their positive states were not simulated.
4. Previously documented readable initial history synchronization is unresolved. Zero plaintext history frames in this unsuccessful pairing run does not clear that defect.

## Visual evidence

![Marketing, dark, narrow](screenshots/ux-v2-phase06/marketing-dark-320.png)
![Marketing, light, desktop](screenshots/ux-v2-phase06/marketing-light-1280.png)
![Actual Chrome companion knowledge](screenshots/ux-v2-phase06/chrome-390-knowledge.png)
![Pairing dialog, light](screenshots/ux-v2-phase06/pairing-empty-light.png)

Additional dark/light route screenshots are in the evidence directory. The original references contain illustrative content; production displays only actual history/metadata or explicit empty/unavailable states.

## Unsupported integrations, risks and manual checks

- No remote full-source browsing/search or authorized file-content endpoint exists. Knowledge filters received citation metadata only; citation details do not pretend to preview file contents. Positive populated behavior needs retesting after pairing repair.
- QR camera pairing, direct LAN setup/certificate trust, PWA installation, physical-phone keyboard behavior and deployed relay outages require additional implementation or manual verification. No service worker caches sensitive content; deployment HTTP cache policies remain unverified.
- Marketing and companion have separate views/entry conditions inside one Vite package. This is not deployment-origin isolation. `remote.ghostbrain.dev` selection does not provision a hostname or certify its deployment.
- Hardware estimator/benchmarks, approved pricing, checkout, valid installer URL and license portal are unavailable. No invented estimates, competitor claims or purchase links were introduced. The page explicitly shows these limitations.
- Existing unkeyed SQLite, hardlink ingestion authorization, initial history privacy, fabricated backend runtime/entitlement state, valid model inference and packaging concerns remain unresolved. Fabricated runtime telemetry is not displayed by the companion.
- Web build measurements: shared JS 224.74 kB (69.93 kB gzip), main 17.28 kB (5.98 kB gzip), lazy companion 29.03 kB (9.77 kB gzip). Official logo/lockup remain approximately 531/549 kB each. These are emitted artifact sizes, not measured network/startup improvements. No startup, memory or large authenticated-history benchmark was run.

Scoped visual and safe-state checks passed. End-to-end mobile acceptance and product release readiness did not. No production profile was reset, no production app was restarted, no publication/release occurred, and no subsequent phase was started.
