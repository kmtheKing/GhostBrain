# Task 04 — Knowledge management

Date: 2026-10-26. Branch: `feat/ghostbrain-2-design-baseline`.

## Completed

Added `KnowledgeManagement.tsx` as the My Knowledge destination. It reads the existing folder list and chunk counts through the preload bridge, subscribes to real indexing progress and index-status events, supports secure folder picker intake, Electron drag-and-drop paths, re-index, pause/resume watching, and remove-index operations. The existing `folders:remove` backend deletes index rows and watcher registration while preserving original source files.

Source cards report truthful states derived from watcher/progress data: queued, scanning, indexing, indexed, paused and unavailable. The view shows folder count, total indexed chunks, progress, errors and the current secure-boundary limitation: file-level listing, Add File, Explorer opening, exclusions management and per-file status are unavailable through the current preload contract and are omitted.

## Files changed

Created `apps/desktop/src/renderer/src/components/KnowledgeManagement.tsx`.

Updated `apps/desktop/src/renderer/src/App.tsx` to use the destination, and `apps/desktop/src/renderer/src/shell.css` for dropzone/source-card/status styles. No new watcher, ingestion, retrieval, filesystem or IPC service was introduced.

## Verification

Desktop typecheck passed and the isolated production build passed (1,950 modules). A real Electron harness used the built preload, existing IPC handlers, a physical temporary Markdown source, and a temporary SQLite database. These checks passed: source path visibility, truthful supported/unavailable actions, drag-drop surface, real pause IPC, remove-index preserving the physical source, and SQLite integrity.

The first source-presence assertion was incorrect because the UI intentionally displays the folder basename rather than the database label; it was a test assertion failure, not an application failure. The screenshot after removal therefore shows the truthful empty state. This assertion is not claimed as a pass. A follow-up visual check should assert the displayed basename when rerun.

## Manual review and gaps

Screenshots/raw checks are in `docs/implementation/screenshots/` and `docs/implementation/logs/`. A real worker-backed add-folder/re-index progress run, unsupported-file rejection and large-source performance run still require a live worker/model profile. Drag-and-drop was verified by the rendered secure drop surface; a physical OS drag gesture remains a manual check. Exclusions and Add File remain unavailable because no corresponding secure preload methods exist. Original-file preservation was verified after index removal.

## Acceptance

Knowledge UI acceptance is met for existing folder data, counts, progress wiring, supported actions, truthful unavailable actions, secure boundary preservation and source-file protection. The one erroneous harness assertion and live worker-backed ingestion scenarios remain explicitly open.
