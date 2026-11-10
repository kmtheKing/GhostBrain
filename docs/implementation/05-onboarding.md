# Task 05 — First-run onboarding

Date: 2026-10-26. Branch: `feat/ghostbrain-2-design-baseline`.

## Stage completed

Implemented a resumable renderer-level onboarding state machine: Welcome → System check → AI setup → Add knowledge → Ready. It persists the current step and completion marker in the existing desktop profile, skips configured installations (active/installed model or watched folder), and does not alter the local inference engine, database schema, or IPC security boundary.

## Files changed

- Created `apps/desktop/src/renderer/src/components/Onboarding.tsx`.
- Updated `apps/desktop/src/renderer/src/App.tsx` to gate onboarding from real folder/telemetry state.
- Updated `apps/desktop/src/renderer/src/shell.css` with responsive onboarding styles.
- Added isolated real-I/O harness `work/task05/verify-onboarding.cjs` and outputs under `outputs/`.

## Existing services reused

The UI calls the existing `getSystemTelemetry`, `getModelCatalog`, `installModel`/`installRecommendedModel`, `onDownloadProgress`, `addFolder`, and folder/database services through preload. No inference, model, watcher, retrieval, or schema code was changed. Model installation progress is rendered only from the existing download event.

## Verification

- `pnpm.cmd --filter @ghostbrain/desktop typecheck` — passed.
- Isolated Electron production build — passed (1,951 modules).
- Real Electron harness — 9/9 checks passed: official lockup, persisted step, truthful hardware/backend distinction, real catalog state, knowledge skip, Ready transition, completion persistence, and SQLite integrity. Harness used the built preload, existing IPC handlers, and a temporary SQLite profile; no mocks or fake model data.

## Truthful integration gaps

The current telemetry bridge exposes CPU/RAM and active backend, but not GPU or disk capacity; onboarding labels those values unavailable rather than inventing them. The secure preload contract currently has no Add File method, so that action is explicitly unavailable. Custom GGUF installation and detailed storage/error recovery remain in the existing Settings workflow. Worker-backed model download, interrupted-download recovery, disk-space failure, and indexing-failure paths require a live model/worker profile and are not claimed as tested here.

## Manual verification / risks

Review the onboarding at narrow window sizes and exercise a real model installation/download interruption. Existing users with a model, installed catalog entry, or watched folder are intentionally not forced through onboarding. No regressions were observed in typecheck/build or SQLite integrity.

## Acceptance

Renderer state, persistence, revalidation inputs, truthful unavailable states, and secure service reuse are complete. Live worker/model edge-case coverage remains an explicit integration gap.
