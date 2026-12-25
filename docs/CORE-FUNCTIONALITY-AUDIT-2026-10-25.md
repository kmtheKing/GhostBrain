# Electron core functionality audit — 2026-10-25

## Verdict

The project builds and its existing tests pass, but several core behaviors do not meet the handover's promises. It is not ready to declare fully working or production ready. This audit made no application behavior changes.

## Verified

- `pnpm.cmd test`: 14 suites, 71 tests passed.
- `pnpm.cmd -r typecheck`: all workspace packages passed.
- `pnpm.cmd --filter @ghostbrain/desktop build`: main, worker, preload, renderer built successfully.
- `node apps/desktop/scripts/audit-core-runtime.mjs`: real built worker initialized with a temporary database in SEARCH_ONLY mode, indexed a real Markdown file, and returned search hits. No network or production data was used.
- Existing `electron-out.log` and `electron-err.log` were both empty, dated October 19. They cannot substantiate current runtime health.
- Electron window configuration enables sandboxing, context isolation, and disables Node integration.

PowerShell blocks the pnpm.ps1 shim on this machine; the installed pnpm.cmd works without changing execution policy.

## Findings, in priority order

### 1. High: automatic cloud fallback contradicts the privacy contract

`apps/desktop/src/main/workers/rag-worker.js:679` automatically uses OPENROUTER_API_KEY when local inference fails or is unavailable. The outgoing system prompt includes retrieved document excerpts and the workspace inventory. The request at line 151 sends this to OpenRouter. The handover promises entirely local processing and no plaintext cloud exposure. Tests suppress this path by default under VITEST. Require explicit cloud opt-in and accurate product disclosure, or disable it for the offline product.

### 2. High: active search uses hashing rather than learned semantic embeddings

`apps/desktop/src/main/db/vector-store.js:100` builds vectors using character positions, Math.sin, and word hashes. This is not Nomic/ONNX inference or Matryoshka projection. Search at line 348 only considers the first 200 vector rows. Documents beyond that cutoff remain available to keyword search but cannot participate in vector retrieval. The active path also uses a JavaScript cosine scan rather than sqlite-vec KNN.

Physical reproduction: inserted 201 vector records without FTS entries; document-200 was absent from results. Replace the synthetic projection with a real embedding pipeline and remove the corpus cutoff.

### 3. High: live watching and worker indexing maintain different representations

`apps/desktop/src/main/indexer/watcher.ts` invokes IngestionPipeline in Electron Main. That pipeline writes documents/chunks/index_jobs; worker search reads vector_embeddings/fts_chunks. The schema defines no synchronization triggers, despite pipeline comments assuming them, and no consumer of the queued embedding jobs was found in the active startup path. Live additions/edits therefore do not update the worker search representation reliably. Initial worker indexing can mask this problem.

Worker `indexFolder` only visits files present on disk and never reconciles removed paths. Physical reproduction: index note.md, delete it, reindex the now-empty folder; two vector rows for note.md remain. Route watcher events to one authoritative worker ingestion/deletion pipeline.

### 4. High: folder removal can leave searchable content behind

`apps/desktop/src/main/ipc.ts:310` deletes the watched_folders row before selecting documents to clean up. On the main connection, foreign_keys=ON causes related documents to cascade away first. The later document query can no longer discover their paths, while vector_embeddings and fts_chunks have no corresponding cascading foreign keys. Capture paths before deletion and remove all representations transactionally. Prefix matching also lacks a path-separator boundary and can match sibling names such as vault and vault-backup.

### 5. High: file IPC does not enforce the watched-workspace boundary

`apps/desktop/src/main/workers/worker-manager.ts` sends READ_FILE and WRITE_FILE with targetPath/content but without allowedRoots. The worker passes undefined roots to safeReadFile/safeWriteFile, where an empty root list disables containment checks. Renderer callers can request absolute paths outside watched folders. `assertSafePath` also compares lexical paths without resolving symlinks. Enforce canonical authorized roots in the privileged process, including for the no-watched-folder case.

### 6. High: UI revocation leaves relay authorization alive

`apps/desktop/src/main/ipc.ts:706` marks the database row revoked but does not call RelayClient.revokePairedDevice. That method removes pairedPeers and activeSessions; encrypted DATA handling otherwise continues to trust an active session. A device revoked through the UI can retain its current session. Wire database revocation to immediate in-memory session removal.

### 7. High: power and pause controls do not control the engine

`apps/desktop/src/main/tray.ts` changes currentPowerMode and isIndexingPaused only. IPC power:set also only changes the mode variable. No worker unload command or model disposal implements the promised VRAM release, and the tray pause flag is not connected to FolderWatcherManager.setPaused. These controls can appear successful while indexing/inference continues.

### 8. High: worker errors can leave requests permanently pending

`apps/desktop/src/main/workers/worker-manager.ts:139` clears the worker pointer on exit without rejecting pending requests or chat callbacks. The dispatcher emits ERROR using msg.id, but chat requests carry streamId without id; the manager has no stream ERROR branch. Consequently a worker crash or failed chat operation can leave UI spinners pending indefinitely. Add request deadlines, stream error routing, crash cleanup, and bounded restart handling.

The six-second startup timeout also falls back to in-process execution, contrary to the strict worker isolation contract. Its READY listener uses once('message'), so a preceding unexpected message consumes the listener.

### 9. High: model status can report success after load failure

`apps/desktop/src/main/ipc.ts:844` and line 917 ignore hotLoadModel's boolean result and then mark the model enabled/report installation success. The telemetry status derives availability from files on disk rather than a loaded inference session. `rag-worker.js:64` omits the profile's gpuLayers setting; CPU_LITE does not enforce gpuLayers=0. Replacing sessions does not explicitly dispose prior context/model resources. Check load results and distinguish downloaded, loaded, and failed states.

The 15-second inference Promise.race at line 649 does not abort the underlying generation. Timed-out local generation can continue emitting tokens while fallback starts. Use cancellation and dispose resources deterministically.

### 10. Medium: active chunker does not enforce its size target

`apps/desktop/src/main/db/vector-store.js:150` splits oversized sections only at paragraph boundaries. Physical reproduction: a 20,000-character paragraph produces one 20,000-character chunk despite the default approximate 1,024-character target. The active chunker also bypasses the richer shared chunker tested independently. This risks oversized prompts and loss of retrieval precision.

### 11. Medium: runtime database driver differs from the documented contract

The main database uses better-sqlite3-multiple-ciphers, but VectorStore imports ordinary better-sqlite3. Sharing an unencrypted path works in the isolated worker proof, but enabling SQLCipher on the main connection will not automatically make worker reads compatible. Consolidate drivers before encrypted-at-rest functionality is claimed.

### 12. Documentation and incomplete features

- README still describes Ollama and earlier roadmap states; handover describes native GGUF inference.
- Handover says pnpm dev starts desktop and web, but the root script starts desktop only.
- Pairing QR payload hardcodes https://192.168.1.40:8443 in ipc.ts:669.
- license:status returns a fixed active PERSONAL license with a newly computed one-year expiry; this is a stub, not verified licensing.
- Database embedding metadata still declares all-MiniLM-L6-v2/384 while the active vectors are 256-dimensional hash projections.
- The integration proof script can accept in-process fallback, so its success alone does not prove WorkerManager stayed off the main thread. The new audit directly instantiates the built worker.

## Verification limits

No interactive Electron UI session, full GGUF download, actual local model generation, GPU memory release measurement, deployed relay pairing, cross-platform native ABI matrix, packaged installation, or auto-update was verified. Existing unit tests provide coverage of selected algorithms and fixtures, not proof of those complete workflows. The audit did not read credential contents or send private data to a cloud service.

## Recommended repair order

1. Enforce privacy, workspace boundaries, and immediate device revocation.
2. Unify worker ingestion, live changes, rename/deletion, and folder removal.
3. Implement real semantic embeddings and full-corpus scoped retrieval.
4. Fix worker failure handling and model loading/cancellation/disposal.
5. Connect pause and power controls; measure GPU release on real hardware.
6. Run interactive end-to-end workflows and update documentation to reflect verified behavior.
