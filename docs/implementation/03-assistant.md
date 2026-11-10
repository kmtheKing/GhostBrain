# Task 03 — Assistant workspace

Date: 2026-10-26. Branch: `feat/ghostbrain-2-design-baseline`.

## Completed

The Assistant workspace now derives readiness from the real `system:telemetry` bridge instead of assuming a model is ready. Its empty state distinguishes a ready local model from setup-required state, exposes the existing Settings → Local LLM action, and reports the real indexed-file count from `index:status`. Suggestions remain visible as truthful UI affordances but are disabled until a local model is ready. The composer changes its action label to Search when the model is unavailable, while preserving the existing local retrieval/worker path.

Conversation history still hydrates through `chat:get-history`, user and assistant messages persist through `chat:save-message`, retrieval uses the existing `ragSearch`/`search` bridge, stream tokens use `onChatToken`, completion uses `onChatDone`, thought steps use `onThoughtStep`, and source citations call the existing authorized source-preview callback. Error responses no longer invent an engine answer; they display the real error and offer retry. Existing whitespace-preserving rendering handles long responses and code blocks.

## Files changed

Updated `apps/desktop/src/renderer/src/components/MainSearchArea.tsx`. No inference, retrieval, worker, database, preload, IPC contract, relay or filesystem code was changed.

## Real verification

The isolated Electron run used the built CJS preload, the existing IPC registration, a temporary SQLite database and a separate user-data profile. It passed 9/9 checks:

- real preload bridge available;
- no-model setup state shown from actual unavailable worker telemetry;
- empty-index state shown from actual index status;
- suggestions disabled when no model is ready;
- empty composer submission produces no message;
- real chat message persisted through preload IPC and reappeared after renderer reload;
- composer has labelled keyboard-submit semantics;
- temporary SQLite `integrity_check` returned `ok`.

The desktop typecheck passed and the isolated production build passed (1,950 modules; main, worker, CJS preload and renderer). The worker-unavailable telemetry errors in the isolated stderr are expected because this UI-focused harness deliberately registers IPC without starting the inference worker; they are recorded and not treated as an inference success.

## Manual review and limits

The Assistant empty-state screenshot is in `docs/implementation/screenshots/03-assistant-empty-state.png`; raw checks and stderr are in `docs/implementation/logs/`. A full model-ready streamed response, cancellation, retrieval success/failure, citation file read and missing-source error still require a live app run with the real worker/model and indexed files. The current preload exposes no cancellation method, so no cancel button was invented. Existing backend pairing/encrypted-sync and other Task 00 release blockers remain unchanged.

## Acceptance

The implemented Assistant UI acceptance is met for truthful readiness, empty state, composer, persisted history, error handling, retrieval wiring and safe citation callback. Full streaming/cancellation and live citation acceptance remain pending the required real-worker environment; they are not claimed as passed.
