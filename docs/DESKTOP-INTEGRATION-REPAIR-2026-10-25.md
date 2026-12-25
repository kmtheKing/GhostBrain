# Desktop integration repair and verification log

## Verified desktop repair — 2026-10-25

Current branch: `feat/real-gguf-model-installer-catalog`; changes are uncommitted. This update supersedes older completion claims below. Historical milestones are retained as history, not proof that the product is production ready.

The restarted production build uses a sandbox-compatible CommonJS preload (`out/preload/index.cjs`). Its real renderer exposes 52 IPC methods with sandboxing and context isolation enabled, and Node integration disabled. RAG operations execute in the native worker; the manager no longer falls back to main-process computation and rejects failed/pending requests with actual errors.

Privacy and filesystem fixes: removed automatic cloud inference and desktop credential loading; file reads/writes fail closed without enabled watched roots, resolve actual filesystem ancestors, and validate backup/companion paths. Actual outside-file operations were rejected without changing the file. Native errors propagate to UI/logs; no simulated progress or fake chat answers were introduced.

Production ingestion repairs: populate legacy NOT NULL document metadata from real file stats/BLAKE3, reindex metadata-only legacy rows lacking vectors, and migrate obsolete `chunks_ai`/`chunks_ad` external-content FTS triggers. `SCHEMA_V3` records the worker-owned FTS migration. Watcher events and real OS event bursts reconcile through worker ingestion, including rapid rename/delete and pause/resume. Folder removal deletes vector/FTS/chunk representations before foreign-key cascade and preserves sibling boundaries and source files.

UI fixes: real add-directory completion/errors, native minimize/maximize/restore/close-to-tray, real telemetry and response latency, actual relay status, source-file citation previews, real pairing session persistence/expiry and immediate revocation dispatch. Removed invented OTPs, canned disconnected replies, fabricated RAM/latency, unsupported encryption/key/license claims, and cloud fallback badges. Unsupported search/security/network-policy/GPU controls are unavailable rather than claiming successful execution. Native custom-GGUF selection now awaits actual worker loading.

Storage incident and recovery: a user-initiated model download exhausted C:. With explicit user approval, stopped GhostBrain and moved the 974,664,188-byte partial file into `D:\GhostBrainData\models`. Persisted the selection in `%APPDATA%\@ghostbrain\desktop\model-storage.json`. The real download resumed and completed at 2,104,932,768 bytes with a GGUF header, and local inference loaded the Qwen weights. Catalog, installer, telemetry and worker all use the configured location. Downloads check physical free capacity, await actual writes, fsync, validate final byte count/header and report I/O errors. Removed the VITEST-only installed-size bypass. C: recovered about 1 GB when the partial download moved. The later final snapshot showed 605,147,136 bytes free on C: and 161,359,654,912 bytes free on D:. Model storage is on D:, while C: remains low on space; unrelated system files/caches were not removed.

Validation: 70/70 tests across 14 suites, all workspace typechecks, desktop production build and `git diff --check` passed. Live verification passed 17 checks using the actual Electron renderer/preload, registered IPC, built worker, physical files and the existing application SQLite database. A full copy of the clean production database (including sqlite-vec, legacy triggers, constraints and indexes) also passed ingestion/edit/rename/delete and `integrity_check`.

Real local answer persisted with citations: **“The QuartzNebula telescope is made of copper. [S4]”**. Native generation took approximately 36.5 seconds in the observed run. CUDA's prebuilt binary reported incompatibility on this machine; the local engine still loaded and generated through its available fallback. GPU acceleration and VRAM-release behavior are not claimed verified.

Raw live proof output:

```text
PASS sandboxed_cjs_preload {"preload":"D:\\My Projects\\GhostBrain\\apps\\desktop\\out\\preload\\index.cjs","bridgeMethods":52,"sandbox":true}
PASS real_telemetry {"cpuCores":12,"totalRamMB":16107,"usedRamMB":11519,"processRssMB":123,"modelLoaded":false}
PASS themes_and_layout [{"width":732,"scrollWidth":732}]
PASS maximize_restore {"maximizedAndRestored":true}
PASS minimize_and_close_to_tray {"minimized":true,"hiddenToTray":true,"restored":true}
PASS add_directory_ui_real_sqlite {"folderId":4,"chunkCount":3,"noteVectorRows":2,"sourceBytes":92}
PASS file_ipc_and_live_watcher_update {"writtenBytes":91,"backupBytes":92}
PASS outside_file_access_denied {"deniedOperations":2,"outsideUnchanged":true}
PASS live_add_rename_delete {"add":true,"rename":true,"delete":true}
PASS pause_resume_actual_watcher {"pausedRows":0,"resumedRows":1}
PASS reindex_ui {"finished":true}
PASS search_and_chat_ui_persisted {"searchHits":4,"persistedMessages":1,"localExcerpt":true}
PASS citation_reads_physical_source {"physicalSourceBytes":91,"contentMatchesDisk":true}
PASS pairing_ui_persists_real_session {"persisted":true,"ttlSeconds":300,"identityMatchesRelay":true,"relayConnected":false}
PASS models_ui_truthful_catalog {"catalogItems":3,"modelLoaded":true,"installedBytes":2104932768,"modelPath":"D:\\GhostBrainData\\models\\Qwen2.5-3B-Instruct-Q4_K_M.gguf","cloudFallbackClaims":false}
PASS remove_folder_ui_cleans_index {"vectors":0,"fts":0,"integrity":"ok","originalFilePreserved":true}
PASS final_local_answer_and_status {"persistedLocalAnswer":"The QuartzNebula telescope is made of copper. [S4]","citationsPersisted":true,"relayDisconnected":true}
PASS ALL LIVE UI / IPC / WORKER / DISK / SQLITE CHECKS
```

### Final build runtime and download checks

After the streaming-progress correction, rebuilt and restarted once more. Streaming progress is capped at 99% until the file has been fsynced, its byte count and GGUF header validated, and atomic rename completed. The same 70 tests, workspace typechecks, production build and diff checks passed again.

Two additional real-runtime checks passed: a Llama download wrote 1,954,772 physical bytes on D:, emitted six real progress events, canceled through the preload IPC, and removed its partial file through model management. No model bytes were written to C:. The final running build loaded Qwen from D: and generated the actual response `READY` in 10,242 ms. Combined verification is 17 full UI checks plus these two final runtime checks. No mock I/O was used.

```text
PASS real_d_drive_download_progress_cancel_cleanup {"physicalPartialBytes":1954772,"progressEvents":6,"maxPercent":0,"canceled":true,"cleanedPartial":true,"cDriveModelBytesWritten":0}
PASS final_native_local_inference {"answer":"READY","latencyMs":10242,"modelLoaded":true,"installedModel":"Qwen2.5-3B-Instruct-Q4_K_M.gguf"}
PASS FINAL DOWNLOAD AND NATIVE RUNTIME CHECKS
```

Remaining release blockers: active embeddings are deterministic hash projections, not learned ONNX/Nomic semantic embeddings; remote relay is disconnected (no service on localhost:8787), so no end-to-end mobile pairing is claimed; durable cross-restart device identity/pinning, encrypted-at-rest driver parity, licensing, packaging and cross-platform native ABI remain unverified. Runtime model switching/unloading requires a restart and deletion of currently loaded weights is blocked. Unsupported controls remain explicitly unavailable. No merge, commit, push or global policy injection was performed.

Preservation/rollback: clean pre-restart SQLite backup and timestamped source backups are retained in this Codex session's `work/` directory. Rollback must pair the matching application build with its pre-migration database backup; do not recreate external-content triggers on the current regular FTS table. Restoring an old database would discard later writes and must be planned explicitly. Original user source files were preserved. Test folders were removed from the watched index, while test files and the persisted verification chat remain as evidence.

See `docs/DESKTOP-INTEGRATION-REPAIR-2026-10-25.md` for the session log and `apps/desktop/scripts/verify-live-ui.mjs` for the reusable real-I/O test driver. The current app is left running with the downloaded model; the temporary inspector is closed after verification.
