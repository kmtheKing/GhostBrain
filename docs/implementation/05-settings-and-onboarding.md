# Phase 5 — Settings and onboarding

Date: 2026-10-28. **Scoped renderer checkpoint complete, with verification limits below. Release remains NO-GO. Phase 6 not started.**

## Scope and prior checkpoint

Read root `AGENTS.md`, the permanent engineering rules, Phase 4 report and existing settings/onboarding/preload/IPC/model-service implementation. Phase 4's scoped acceptance was met with 21 real-I/O checks; its unresolved product/security blockers remain. `docs/GHOSTBRAIN_UI_UX_SPEC.md` is still absent. The supplied settings/onboarding reference images and current phased assignment govern this presentation work, subject to actual backend capabilities.

Work remains on `feat/ghostbrain-2-design-baseline`. Existing unrelated changes were preserved; see `logs/ux-v2-phase05/git-status.txt`. The root rules are the applicable AGENTS instructions. The previously applied UI styling skill informed accessible controls and semantic tokens; no new UI framework was installed.

## Changes

Settings now has seven readable sections: General, Appearance, AI & Performance, Knowledge & Indexing, Devices & Connections, Privacy & Security and Advanced. It uses existing semantic tokens in both themes, the official compact logo, a responsive section rail and a native modal dialog. Tab focus remains contained, Escape returns to the workspace, and focus restoration handles sidebar replacement during a resize. Escape from a nested model confirmation closes only that confirmation.

Dark, Light and System preferences save to the existing renderer preference storage. System follows the OS media preference, including changes while open. The save handler writes before changing the active preference and reports errors without pretending a failed save succeeded. This extends the existing theme preference values; it changes no backend schema or settings service. There is no misleading Cancel/Done transaction around autosaved settings.

The shared model panel reads real catalog and runtime state. Stored weights are explicitly separate from a loaded model; malformed stored files do not display Ready. It retains existing install/resume, cancellation, native GGUF browsing/loading and confirmed managed-file removal. Catalog recommendations and sizes are displayed as such, with no performance or available-disk promises. Existing installed models use the native Browse/load workflow because the install endpoint initiates a download rather than selecting existing weights. No new model-selection API was invented. Technical filenames remain where they identify actual model files.

Setup uses Welcome → System check → AI setup → Add knowledge → Review. The official lockup is unchanged. The saved step survives process restart. Existing configured users are checked before setup appears. Once started, setup remains open when a source is added; adding a folder no longer abruptly dismisses the flow. A cancelled picker does not advance the step. Completion re-reads real system/source state and records completion separately from readiness. A no-model/no-knowledge user can open the workspace without a false ready claim. GPU/backend identifiers, disk capacity and encryption are marked unverified where the bridge cannot report them.

## Files modified or created

Application files under `apps/desktop/src/renderer/src/`:

| File | Change |
|---|---|
| `App.tsx` | Saved three-way theme preference; OS theme subscription; setup eligibility check and session lifecycle; settings navigation integration; removed false network-save notification |
| `components/SettingsModal.tsx` | Replaced engineering-heavy layout with seven supported sections and native focus containment |
| `components/Onboarding.tsx` | Resumable native modal, real refresh/review, corrected folder and completion handling |
| `components/ModelSetupPanel.tsx` | New shared presentation around existing model operations |
| `components/settings.css` | New token-based responsive settings/setup styling |

Internal SettingsModal props now accept the theme preference/change callback and supported destination navigation. App is the sole caller and was updated/typechecked together. No public preload or backend interface changed.

Documentation: this report; `UX_V2_GAP_REPORT.md`; `PROJECT_HUB.md`; `PROJECT_HUB.html`; logs, runner source and screenshots in `logs/ux-v2-phase05/` and `screenshots/ux-v2-phase05/`.

## Services and boundaries preserved

Reused `getSystemTelemetry`, `getModelCatalog`, `installModel`, `cancelInstallModel`, `selectModelFile`, `deleteModel`, download-progress events, `listFolders`, `addFolder`, indexing events and relay status through the existing preload. Existing WorkerManager, FolderWatcherManager, SQLite, model downloader and native dialogs remain unchanged. Shared Brand, Button, Badge, Alert, Dialog and Progress are reused.

No new dependencies. No changes to main/preload, inference, embeddings, retrieval, network/crypto, schemas or encryption configuration. The before/after 125-file fingerprint inventory found changes only in App, SettingsModal and Onboarding; the two newly created renderer files are listed separately. Main/preload/backend and official artwork fingerprints in that inventory match. This is a bounded source comparison, not a complete security audit.

## Actual commands and results

Working directory: `C:/Users/kamal/Documents/Codex/2026-10-25/c-users-kamal-gemini-config-skills`.

```powershell
pnpm.cmd --dir 'D:\My Projects\GhostBrain' -r typecheck
$env:NODE_OPTIONS='--max-old-space-size=192 --max-semi-space-size=4'
pnpm.cmd --dir 'D:\My Projects\GhostBrain' --filter @ghostbrain/desktop exec electron-vite build --outDir 'C:/Users/kamal/Documents/Codex/2026-10-25/c-users-kamal-gemini-config-skills/work/ux-v2-phase05/desktop-out'
node work/ux-v2-phase05/build-qa.mjs
foreach($stage in @('seed','resume','final')) {
  $env:GB_QA_STAGE=$stage
  $p=Start-Process -FilePath 'D:\My Projects\GhostBrain\apps\desktop\node_modules\electron\dist\electron.exe' -ArgumentList 'work/ux-v2-phase05/verify-settings.cjs' -WindowStyle Hidden -RedirectStandardOutput ('outputs/ux-v2-phase05/logs/'+$stage+'-stdout.txt') -RedirectStandardError ('outputs/ux-v2-phase05/logs/'+$stage+'-stderr.txt') -PassThru
  $p.WaitForExit()
  if($p.ExitCode -ne 0){exit $p.ExitCode}
}
```

| Validation | Final actual result |
|---|---|
| Five-package typecheck | PASS |
| Desktop production bundle | PASS; not installer packaging |
| Isolated Electron checks, three processes | **49 PASS, 1 NOT EXERCISED**; final combined command exit 0 |
| Fresh setup and interrupted setup restart | PASS; actual persisted step reopened at System check |
| Theme save and process restart | PASS; Light preference and rendered theme persisted |
| System theme updates | PASS; Chromium media emulation exercised real matchMedia listener |
| Empty catalog installation state / no loaded model | PASS; existing catalog returned, no fabricated readiness |
| Partial model discovery / cancelled removal / failed removal / retry | PASS; physical partial file, renamed file causing actual service failure, restored file removed after confirmation |
| Invalid stored weights | PASS for truthful UI state; real malformed 100,000,001-byte file discovered by catalog, never labeled ready, then removed |
| Completion and source persistence | PASS across process restart; original temporary source and SQLite source record retained |
| Adding knowledge while in setup | PASS; actual worker indexing, setup remained open, Review re-read one source |
| Settings layouts | 28 PASS: seven sections × Dark/Light × 800/1280 CSS px |
| Narrow setup | 5 PASS: five steps at 600 CSS px in Light theme; Dark desktop screenshots also reviewed |
| Keyboard | PASS: Tab containment, Escape close, opener restoration after responsive sidebar change, nested confirmation Escape |
| Failed theme-save rollback | **NOT EXERCISED**: Electron file-origin storage accepted the bounded 32 Mi-character fill; no storage exception was induced safely |

The 49 passes include the bounded storage-probe diagnostic, not a successful negative-save test. The write-before-state rollback path was inspected but must not be treated as runtime-verified. Test cleanup removed the large probe key.

No production services, profile, model files or user sources were used. Tests use actual Electron preload/IPC, native worker, SQLite, physical files, browser storage and separate process launches. No backend response functions, timers or production states were mocked. The deliberately malformed model file is a negative filesystem fixture, not a fake installed/working model. OS media emulation is limited to presentation testing.

The final run does not test a valid GGUF inference load or a real network download. Installed-but-not-ready coverage must not be interpreted as native inference verification.

## Failed attempts retained

- Attempts 1 and 2 each recorded a quota-test assumption failure and focus-restoration failure. Increasing the bounded storage probe still did not cause quota failure. The earlier fixture did not prove a failed save.
- Attempt 3 recorded only the quota assumption failure. A fallback for a replaced opener fixed the focus case; the harness was also corrected to focus the opener before invoking it.
- Attempt 4 recorded five real narrow-onboarding overflow failures. The step rail's minimum-content width expanded the grid. Constraining the rail and using a zero-minimum grid track fixed all five.
- Final logs distinguish the unexercised rollback case from passes; earlier outputs and test-runner versions remain under `logs/ux-v2-phase05/attempt-*/`.

## Visual evidence

Screenshots use actual isolated runtime data and device-scaled pixel dimensions. The stated viewport widths are CSS pixels. The narrow setup rail scrolls horizontally within its own container; the page/dialog does not overflow. Model catalog and longer setup content scroll vertically.

![Settings AI, Dark](screenshots/ux-v2-phase05/dark-AI---Performance.png)
![Appearance, Light](screenshots/ux-v2-phase05/light-Appearance.png)
![Setup welcome, Dark](screenshots/ux-v2-phase05/onboarding-welcome-dark.png)
![Setup welcome, Light at 600px](screenshots/ux-v2-phase05/onboarding-light-600-0.png)
![Setup AI, Light at 600px](screenshots/ux-v2-phase05/onboarding-light-600-2.png)
![Setup review, Light at 600px](screenshots/ux-v2-phase05/onboarding-light-600-4.png)

## Unsupported integrations and manual verification

- Start on login, tray/notification preferences, density/font controls, source exclusions, ranking presets and raw ranking controls lack verified persistence/behavior through the bridge; no working toggles are fabricated.
- Network mode selection had only changed renderer state. That misleading settings control is removed. Existing transport services are preserved; actual relay status is labeled as a snapshot, not phone authorization. Device management links to the Phase 4 interface without generating an invitation automatically.
- GPU acceleration, active compute-backend identity and disk capacity are unavailable from current telemetry. No CPU/GPU inference claims are inferred from model names. Live encryption and entitlement are not certified; the UI identifies prior audit limitations and exposes no encryption or licensing mutation controls.
- Model installation/download/cancel, native folder-picker cancellation, native custom-GGUF selection, genuine model-load failure, insufficient disk capacity and indexing-error UI still need manual/end-to-end verification. No large downloads or intentional disk exhaustion were attempted. The downloader itself retains its existing capacity checks.
- The model deletion service can swallow filesystem unlink errors while returning success; this backend limitation was identified by inspection and is unchanged. Catalog refresh exposes the remaining actual file state, but the UI is not a complete removal guarantee.
- Source added during setup is a configured folder, not a promise that every file indexed. Detailed indexing outcomes remain in My Knowledge.
- Screen-reader review, full accessibility audit, light/dark contrast measurement for every new element, OS-native dialogs and real phone testing were not performed in this phase.

## Risks and acceptance

The scoped renderer work is complete with actual persistence, resume, source, model-file, keyboard, layout and build evidence. The failed-save negative case and unsupported integrations remain explicitly limited; no claim is made that all original Task 05/06 acceptance criteria or a release gate passed.

Earlier plaintext initial sync, hardlink ingestion authorization, unkeyed database, browser pairing, hardcoded entitlement/runtime metadata, valid model-load verification and packaging blockers remain. No full security audit, penetration test, unit-suite rerun, mobile/marketing build, production restart, migration, commit, push or release was performed. Existing previous-stage results retain their original scope and dates.

Stop at Phase 5. Settings/onboarding presentation does not resolve the release NO-GO recommendation.
