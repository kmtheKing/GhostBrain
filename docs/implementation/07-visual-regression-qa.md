# Phase 7 — Visual regression and QA

Date: 2026-10-28. Branch: `feat/ghostbrain-2-design-baseline`. Scope: final bounded visual/functional regression and handover; no application feature changes.

## Outcome

**QA execution complete; product release NO-GO.** Final fresh checks: **168 PASS, 2 BLOCKED, 1 NOT EXERCISED, 1 INFO, 0 FAIL**. These are individual harness assertions, not 168 independent end-to-end product journeys. Prior Phase 6 presentation acceptance was met, but full mobile functional acceptance was blocked. This phase explicitly carries that failed gate forward; it does not approve release by advancing documentation.

Root AGENTS.md, the current phased assignment, Phase 6 report, permanent policy, gap report and security review were read. The requested master spec path remains absent. Official assets and supplied references remain the visual authority; illustrative data was not converted into working features.

## Fresh commands and results

`$project` was `D:/My Projects/GhostBrain`; `$qa` was `C:/Users/kamal/Documents/Codex/2026-10-25/c-users-kamal-gemini-config-skills/work/ux-v2-phase07`. The build process used `NODE_OPTIONS=--max-old-space-size=192 --max-semi-space-size=4`.

```powershell
pnpm.cmd --dir $project -r typecheck
pnpm.cmd --dir $project --filter '@ghostbrain/web' exec vite build --outDir "$qa/web-out"
pnpm.cmd --dir $project --filter '@ghostbrain/desktop' exec electron-vite build --outDir "$qa/desktop-out"
node "$qa/build-qa.mjs"
# Each test launched via Start-Process -WindowStyle Hidden, redirected durable
# stdout/stderr, -PassThru, then WaitForExit(). Electron executable:
# D:/My Projects/GhostBrain/apps/desktop/node_modules/electron/dist/electron.exe
# Script arguments:
#   verify-assistant.cjs
#   verify-management.cjs
#   verify-settings.cjs with GB_QA_STAGE=seed, then resume, then complete
#   verify-web.cjs
```

All four build/typecheck commands exited 0. Final test-process exits were 0. Original runner output retains the two initial harness failures; `commands-final.json` reconciles final reruns without overwriting history. Reproducible scripts are stored beside logs; their paths are environment-specific and must be adjusted when run on another machine.

| Fresh suite | Result | Actual coverage |
| --- | --- | --- |
| Assistant and visual extension | 35 PASS | Real search-only streamed result, persistence, citation read, missing source, denied outside direct read, source lifecycle, multiline keyboard, sidebar navigation, native minimize/maximize/close-hide, exact content widths, both-theme settings at 125%. |
| Knowledge/activity/devices | 21 PASS | Physical sources, counts, watcher pause/resume, reindex retrieval, source removal with originals intact, real saved question, actual native authorization and revoke/reconnect denial, responsive views. |
| Setup seed | 1 PASS | Actual first-run step persistence. |
| Settings/setup resume | 39 PASS + 1 NOT EXERCISED | Real process resume, model-file/catalog/error states, theme/System persistence, focus, seven settings sections and source state. Failed-save rollback not induced. |
| Setup completion/relaunch | 9 PASS | Actual completion and theme survive next process, no-model truthfulness, narrow setup steps and source revalidation. |
| Web/Chrome | 63 PASS + 2 BLOCKED + 1 INFO | Marketing/companion separation, disabled anonymous chat, real invitation rejection, safe error/focus handling, persistent theme, responsive tabs, token contrast, no native bridge, no service worker/content cache. Chrome version is INFO. |

Machine-readable [summary](logs/ux-v2-phase07/summary.json), [assistant](logs/ux-v2-phase07/assistant-checks.json), [management](logs/ux-v2-phase07/management-checks.json), [settings](logs/ux-v2-phase07/resume-checks.json) and [web](logs/ux-v2-phase07/web-checks.json) results are preserved. No mocked-service test suite was rerun as real-I/O evidence. Older 70-test unit results remain historical and include mocks.

## Test corrections and blocked cases

Initial assistant and management scripts timed out because they expected adding a source to dismiss onboarding. Phase 5 deliberately keeps resumable setup open. The test scripts were corrected to click the actual five-step flow; no application state or backend response was mocked. Original failures remain under `attempt-1/`. An intermediate assistant pass remains under `attempt-2/` before extending coverage to exact CSS content widths and all seven settings sections at 125% zoom.

Blocked cases are positive authenticated mobile chat/citation/streaming workflows. Electron browser reports unsupported WebCrypto key generation; Chrome 155.0.8059.85 reaches native desktop authorization and rejects a newly generated invitation. Safe failure handling passes, successful pairing does not. The loopback WebSocket courier transports actual messages but is not the deployed Cloud+ relay or TLS proof.

Failed theme-save rollback remains NOT EXERCISED: the file-origin storage accepted a bounded 32 Mi-character probe, so no actual storage exception occurred. No mock storage failure was injected.

## Visual and accessibility review

89 fresh screenshots were captured. Assistant content widths 800/1280/1366/1920 pass no-page-overflow and composer/stream separation assertions in dark/light; 125% zoom also passes. Earlier outer-window widths were approximately 14 CSS px narrower because of window chrome; the final suite uses `setContentSize` and records exact 800/1280/1366/1920 inner widths.

Settings are covered at 800/1280 in both themes and all seven categories at 125% zoom. Management pages are covered at 800/1280. Onboarding is covered at 600px; its step strip deliberately scrolls horizontally without overflowing the application canvas. Web widths: companion 320/360/390/430/768, marketing additionally 1280, in both themes; current Chrome separately exercises the mobile viewport.

Reviewed representative screenshots across desktop sizes/zoom, settings, onboarding, management, source errors, Chrome mobile and marketing. No tested composer overlap or horizontal page spill was found. Visible focus and official logo proportions were preserved. Ten selected production text/action/warning color combinations across both themes passed 4.5:1; minimum 5.59:1. This is targeted testing, not a full accessibility audit. Screen readers, OS high-contrast and physical phone keyboard/touch remain manual.

| Evidence | Screenshot |
| --- | --- |
| Desktop 800 at 125% | [Dark assistant](screenshots/ux-v2-phase07/dark-800-zoom125.png) |
| Desktop 1366 | [Light assistant](screenshots/ux-v2-phase07/light-1366.png) |
| Desktop 1920 | [Dark assistant](screenshots/ux-v2-phase07/dark-1920.png) |
| Real citation | [Citation preview](screenshots/ux-v2-phase07/citation-dark.png) |
| Missing physical source | [Safe unavailable state](screenshots/ux-v2-phase07/source-unavailable.png) |
| Knowledge | [Actual indexed folder](screenshots/ux-v2-phase07/dark-1280-knowledge.png) |
| Devices | [Actual isolated authorized identity](screenshots/ux-v2-phase07/light-800-devices.png) |
| Activity | [Real persisted test question](screenshots/ux-v2-phase07/dark-1280-activity.png) |
| Settings at 125% | [Light AI setup](screenshots/ux-v2-phase07/Light-zoom125-AI---Performance.png) |
| Onboarding | [Light review](screenshots/ux-v2-phase07/onboarding-light-600-4.png) |
| Companion | [Chrome unpaired chat](screenshots/ux-v2-phase07/chrome-390-chat.png) |
| Pairing | [Light dialog](screenshots/ux-v2-phase07/pairing-empty-light.png) |
| Marketing | [Light desktop](screenshots/ux-v2-phase07/marketing-light-1280.png) |

Some assistant screenshots show saved search results after the test deletes its source; the zero current-index footer is correct for that test state. It is not an assertion that the old result still has an available source. Test identity/document names visible in screenshots identify isolated real-I/O fixtures, not production accounts.

## Security and release boundaries

Fresh negative tests confirm renderer Node access absent, direct outside-file reads rejected, actual native revocation denied and unauthenticated browser chat disabled. Current bootstrap still sets contextIsolation true, nodeIntegration false and sandbox false; those settings were not changed. Source review reconfirmed the existing readable SYNC_INIT path, incompatible pairing proof and fixed entitlement/runtime fields. Prior real hardlink-ingestion and unkeyed-database findings remain open; not re-exploited or repaired in this phase. There is no full penetration test or security certification.

Initial/reconnect history confidentiality, database encryption, real mobile live history, supported LLM load/generation, LAN certificate trust, deployed relay, packaging/installation and license enforcement are unresolved release gates. All are detailed with corrective tests in the [final handover](GHOSTBRAIN_V2_FINAL_HANDOVER.md). Physical phones, native pickers, real network model download/cancel, disk-full recovery, large lists, long generated conversations, startup/memory benchmarks and Lighthouse were not executed. No package/installer script exists; production bundle success does not validate distribution.

## Files, reuse and acceptance

Created this report, `GHOSTBRAIN_V2_FINAL_HANDOVER.md`, `logs/ux-v2-phase07/` (test scripts, outputs, attempt history and final summaries), and `screenshots/ux-v2-phase07/`. Updated `UX_V2_GAP_REPORT.md`, `PROJECT_HUB.md`, and `PROJECT_HUB.html`. Disposable builds/profiles remain in the Codex workspace; profiles and keys were not copied to the repository. No application code, official artwork, backend interfaces, schema or encryption settings were modified. No dependencies added. Existing shared controls, preload/IPC, native workers, watcher, SQLite, catalog and relay services were reused.

Unrelated uncommitted changes were preserved on the existing feature branch. No production profile reset, production restart, push, merge, deployment or release occurred. The production main entry uses `D:/GhostBrainData`; tests instead initialize isolated profiles and services. Durable test stdout/stderr avoids the previously observed lost-pipe harness failure without masking exceptions.

**Acceptance:** requested Phase 7 QA/reporting and final handover delivered. Overall product acceptance NOT MET; known critical issues prevent release. No further phase started.
