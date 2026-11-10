# Task 06 — Settings redesign

Date: 2026-10-26. Branch: `feat/ghostbrain-2-design-baseline`.

## Stage completed

Reworked the settings navigation and copy into General, Appearance, AI & Performance, Knowledge & Indexing, Devices & Connections, Privacy & Security, and Advanced. Existing model catalog/install/delete, pairing, network-mode persistence, and telemetry rendering remain in place. No database, encryption, hardware, or IPC implementation was changed.

## Files modified

- `apps/desktop/src/renderer/src/components/SettingsModal.tsx`

## Existing services reused

The screen continues to use the existing model catalog and installation services, pairing APIs, network-mode save callback, and `TelemetryState`. The model/backend display now reports the actual backend string or search-only state; it no longer infers GPU capability from model names.

## Verification

- `pnpm.cmd --filter @ghostbrain/desktop typecheck` — passed.
- Isolated Electron production build — passed (1,951 modules).
- `git diff --check` could not be run because the repository is outside the sandbox Git safe-directory and ownership differs; no application test failure was inferred from that tooling restriction.

## Truthful limitations

The current secure preload contract does not expose verified startup/tray/notification preference persistence, system theme preference, GPU acceleration state, disk capacity, encryption status, exclusions, watcher tuning, or search-preset mapping. Those controls are described as unavailable rather than fabricated. SQLCipher/encryption behavior was not modified. Search-style cards intentionally do not claim that Balanced, Exact Words, or Meaning are wired to backend ranking until an explicit mapping exists.

## Manual verification / risks

Open each settings category in a running desktop build, exercise model selection and pairing, switch themes, and restart to verify existing persistence. A live worker/model profile is still required to validate model install failure and hardware reporting. The existing settings implementation retains technical model-management controls under AI & Performance for compatibility.

## Acceptance

Navigation and user-facing presentation are complete with preserved backend boundaries and no fabricated settings. Persistence and unsupported-service gaps remain explicitly documented for manual/live-service verification.
