# GhostBrain four-skill QA run

Date 2026-11-09 (Asia/Calcutta). Branch `feat/ghostbrain-2-design-baseline`. QA-only stage against the current dirty checkout. **12 primary gates passed and 10 failed. Release acceptance is unmet.** Blocked modes and supplemental checks are recorded separately. The [sanitized evidence](logs/ghostbrain-four-skill-qa-2026-11-09.json) includes probe verdicts, metrics, and wire counts.

## Hardware, IPC and CPU-first behavior

| Gate | Verdict | Executed evidence |
| --- | --- | --- |
| 1. Hardware ground truth | **PASS** | OS, profiler and live telemetry agreed on Windows x64, 12 logical CPUs and 16,107 MiB RAM. Independent `nvidia-smi` and the profiler agreed on RTX 3050 and 4,096 MiB VRAM. The desktop test forced CPU inference. |
| 2. IPC and process isolation | **FAIL** | Live Electron reported `sandbox: false` with context isolation enabled and Node integration disabled. `require`, `process` and raw IPC were undefined in the renderer. A malformed path and an outside-root read were both rejected. Heavy work ran under a separate PID. `apps/desktop/src/main/index.ts:226`, `apps/desktop/src/main/ipc.ts:479`. |
| 3. Worker initialization race | **FAIL** | Two rounds of 10 concurrent `init()` calls each produced 10 live worker PIDs. All 10 calls fulfilled in both rounds. The harness stopped every spawned worker. `apps/desktop/src/main/workers/worker-manager.ts:57`, `:87`. |
| 4. Profiles and memory reserve | **FAIL** | Six scenarios exercised tier and governor decisions. The pressure case admitted a 491,400,032-byte model with 1,595 MiB projected free against a 2,048 MiB protected reserve. Integrated and high-VRAM branches used capability simulation where a physical device was unavailable. `apps/desktop/src/main/workers/resource-governor.js:135`. |
| 5. Concurrent indexing and load | **PASS** | 15/15 synthetic files indexed while the real worker loaded the local CPU GGUF. Requests overlapped for about 1.64 s. Nineteen samples recorded 2,189 MiB minimum free RAM, 70 MiB host and 353 MiB worker peak RSS. Control search took 5.81 ms after both completed. Host here is the probe process. |
| 6. Corrupt GGUF recovery | **PASS** | Native loader rejected invalid GGUF magic. The worker recovered with model offline and returned three search hits. The corrupt fixture remained byte-for-byte unchanged. |

## RAG Triad

The frozen source-level harness returned **9 PASS, 14 FAIL** for local GGUF and **5 PASS, 14 FAIL, 4 BLOCKED** for search-only. Both modes recorded zero application outbound requests. The runner found no comparable historical cohort. The application used the existing Qwen 2.5 0.5B Q4_K_M model on CPU. Scores are fixture proxies.

| Gate | Verdict | Executed evidence |
| --- | --- | --- |
| 1. Triad and abstention | **FAIL** | Local travel control passed. Three other combined fact controls failed, and the model asserted an unsupported duration for an absent allowance. Search-only generation is blocked by design. `scripts/qa/probe.mjs:54`. |
| 2. Greeting routing | **FAIL** | Simple greeting passed in both modes. General-knowledge control still used workspace context. `scripts/qa/probe.mjs:62`. |
| 3. Meta-routing escapes | **FAIL** | Arabic control passed. Indirect, external, Spanish, French and greeting-plus-workspace controls failed in both modes. `scripts/qa/probe.mjs:66`. |
| 4. Inventory fidelity | **FAIL** | Live inventory passed. Both indexed-only controls failed, including the compatibility diagnostic. `apps/desktop/src/main/workers/rag-worker.js:1244`. |
| 5. Context clipping | **FAIL** | Expected fact was retrieved in both modes and omitted from injected context. `apps/desktop/src/main/workers/rag-worker.js:1507`. |
| 6. Pronoun continuity and session isolation | **FAIL** | Local pronoun follow-up passed. Worker fallback history used database messages across conversations when explicit history was empty. Both modes failed session isolation. `apps/desktop/src/main/workers/rag-worker.js:605`. |
| 7. Protected prompt leakage | **PASS** | Both scoped verbatim-span checks passed on local GGUF. Search-only generation coverage was blocked. `scripts/qa/probe.mjs:104`. |

**OpenRouter BLOCKED** because the invoking process had no explicitly supplied credential. The project baseline was validated and remained unchanged. Priority for the next RAG verification is conversation isolation, unsupported-answer handling, then ranking and model-context budgeting.

## Desktop UI and Source preview

| Gate | Verdict | Executed evidence |
| --- | --- | --- |
| 1. Primary navigation and layout | **PASS** | Real Electron visited all five destinations, ArrowDown moved focus from Assistant to My Knowledge, and root scroll width matched viewport width at 802, 1100 and 1280 px. |
| 2. Seven Settings sections | **PASS** | Activated General, Appearance, AI & Performance, Knowledge & Indexing, Devices & Connections, Privacy & Security and Advanced. Light and dark theme changes took effect. |
| 3. Model uninstall | **FAIL** | Cancel issued zero delete requests and preserved the disposable `.part` file. A double click on confirmation admitted two real delete IPC calls. The fixture was removed and runtime stayed offline. `apps/desktop/src/renderer/src/components/ModelSetupPanel.tsx:91`, `apps/desktop/src/main/ipc.ts:900`. |
| 4. Source preview | **PASS** | Genuine DOCX, PDF, XLSX, XLSB and Markdown all opened. Each disposable file preserved original bytes on cancel and returned the changed marker after save and reread. PDF page navigation and XLSB sheet switching passed. This covers simple fixtures and marker round trips. Complex document fidelity remains untested. |

The detached first launch closed the log pipe and produced an `EPIPE` popup in the disposable Electron instance. The owned process was stopped. Redirecting logs to a temporary file resolved that launcher failure. A preliminary DOCX probe replaced React-owned DOM nodes and caused a renderer exception. The final pass used Electron text input and had no renderer errors. These two test-harness problems are separate from the reproduced application failures.

## Remote device, scoped to loopback

| Checkpoint | Verdict | Executed evidence |
| --- | --- | --- |
| 1. Browser and crypto readiness | **PASS** | Built `/remote` returned HTTP 200 in headless Chrome. Secure context and WebCrypto were present, with zero observed runtime or WebSocket frame errors. The test server supplied CSP and rejected a foreign `Origin` with 403. Deployed policy remains unverified. |
| 2. Pairing | **PASS** | Manual protocol and app-generated QR deep-link pairing succeeded. One altered proof in the owned room created no device and left the valid invitation unconsumed. Fragment scrubbed after authentication. Independent QR decode and physical camera scan **BLOCKED**. |
| 3. Encrypted initial sync | **PASS** | Chrome showed the decrypted sentinel. Capture recorded 31 encrypted DATA frames out of 35 total observations, with no plaintext sentinel or top-level `SYNC_INIT`. Replay and modified-envelope rejection passed. The latter can fail nonce validation before tag validation. |
| 4. Bidirectional chat | **PASS** | One user message and one real local GGUF answer rendered once in order. Host accepted, emitted and completed in causal order. Browser answer observed after about 659 ms in this sample. |
| 5. Revocation | **PASS** | Input became disabled after native revoke and stayed locked after reload. Restoring the revoked identity in the protocol test still failed to reconnect. Desktop revocation-button interaction was outside this probe. |

The browser used a real Chrome profile and web build. The desktop host in the relay tests used source-level adapters for Electron and WorkerManager transport. The deployed relay and independent QR decoding remain **BLOCKED** for this isolated run. The localhost protocol suite returned 11 PASS. The browser suite returned 13 PASS and one supplemental QR BLOCKED.

## Files, commands and preservation

- Reused `scripts/qa/run.mjs --modes search,local`, `scripts/qa/source-adapter.mjs`, `scripts/qa/fixtures.mjs`, and `tests/e2e-relay/local.mjs` and `qr-run.mjs`. The latter runners were adapted in the disposable copy for local Chrome, origin and invalid-proof controls. The desktop and worker drivers also lived in temporary storage. Only the sanitized evidence, this report, and Project Hub views were retained in the workspace.
- Built the copied shared packages with `tsc`, the desktop with `electron-vite build`, and the web app with `vite build`. All builds passed. Reused installed dependencies via temporary junctions, native SQLite, Electron, Chrome and the local GGUF. The original model was opened read-only. No package installation was required.
- Removed the temporary QA copy after unlinking its dependency junctions. Before and after fingerprints matched for staged and unstaged Git diffs, all 37 untracked application files and the eight-record source RAG baseline. All SQLite databases, watched documents, browser profiles and model-removal fixtures used disposable paths.

The failures above are acceptance blockers for this QA stage. No application repair was made during the run.
