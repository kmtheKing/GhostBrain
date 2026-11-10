# UI/UX completion — Phase 3: desktop shell and assistant

Checkpoint: 2026-10-28 (Asia/Calcutta). Implementation began 2026-10-26 and resumed after a tool approval-review usage-limit interruption. Branch: `feat/ghostbrain-2-design-baseline`. This is completion Phase 3, separate from the historical Task 03 report.

## Outcome

Desktop shell/assistant presentation implemented using existing shared controls and services. Phase 2's foundation checkpoint was verified before proceeding. Existing backend release blockers remain; this report does not certify production release or successful LLM generation. Phase 4 not started.

The assistant now has a single compact header, official G mark, three supported welcome actions, actual searchable-section counts, readable conversation text, an 840px content limit, and a multiline composer. Enter submits, Shift+Enter inserts a newline, composition events are respected, and empty/busy submissions are disabled. The existing inference request and stream APIs are reused. No attachment, cancellation or Add File control is presented as supported.

The model notice uses a short heading, short setup action and accessible dismissal. It wraps without squeezing text word by word or overlapping the composer. Model readiness comes from existing system telemetry; relay state remains separate. Recognized backend search-only responses are labelled “Retrieved excerpts · not an AI-generated answer.” Unknown/general desktop responses are not labelled as verified AI generation. Technical timing/scores are behind Retrieval details; thought traces are no longer displayed in the everyday response.

Citation buttons use actual returned metadata and preserve source numbering, including multiple hits in the same file. Known search-result FILE wrappers and absolute citation paths are replaced in presentation, without rewriting stored history. Returned text is never interpreted as HTML or executable links. Fenced code is rendered as text in a scrollable code block; full Markdown rendering is not added.

Source preview uses existing authorized `readRagFile` IPC only. It displays a filename instead of an absolute path, sanitizes errors, receives keyboard focus, closes on Escape, and restores focus to its trigger. Changing route/opening Settings clears selection and invalidates in-flight reads. Late responses cannot repopulate a closed preview. The optional panel remains 360px on wide windows and overlays the workspace on narrow ones.

The 240/64px sidebar and native window-management bridge are retained. Narrowing the window collapses the sidebar; Ctrl+B ignores text inputs. Original minimize/maximize/restore/close-to-hide behavior was exercised. Clear Conversation now requires confirmation, checks the existing API's success result, and accurately describes archiving rather than database deletion. Copy success is shown only after clipboard completion.

## Changed files

All application changes are under `apps/desktop/src/renderer/src/`:

| File | Change |
|---|---|
| App.tsx | Source request lifecycle, focus return, responsive sidebar, context toggle/header integration, existing Add Folder action and chunk count passed to assistant |
| shell.css | Semantic structural borders and title-bar typography/controls; preserved native controls and panel geometry |
| components/MainSearchArea.tsx | Welcome/chat presentation, actual counts, retry original question, clear confirmation, clipboard result handling, stream subscription cleanup |
| components/ContextPanel.tsx | Filename-only heading, safe missing-source state, focus and Escape behavior |
| components/Composer.tsx (new) | Multiline keyboard/IME-safe composer using existing submission callback |
| components/ModelSetupBanner.tsx (new) | Responsive setup notice and dismissal |
| components/MessageContent.tsx (new) | Safe text/code rendering and known search-result presentation cleanup |
| components/assistant.css (new) | Shared semantic tokens, responsive conversation/composer/welcome/message styles |

Reused: shared Brand/Button/Badge/Dialog/IconButton, existing preload, main IPC handlers, WorkerManager/RAG worker, SQLite history, real folder indexing/search, source authorization, model telemetry and native window handlers. No new dependencies, schema/migration changes, encryption settings, network protocols or engine replacements. Official assets unchanged. Existing unrelated dirty work preserved. Of 125 pre-phase application/asset fingerprints, only the four existing renderer files above changed; four renderer files were added.

## Commands and actual results

Build environment: `NODE_OPTIONS=--max-old-space-size=192 --max-semi-space-size=4`.

| Command/check | Result |
|---|---|
| `pnpm.cmd --dir "D:\My Projects\GhostBrain" -r typecheck` | PASS, all five packages on final source |
| `pnpm.cmd --dir "D:\My Projects\GhostBrain" --filter @ghostbrain/desktop exec electron-vite build --outDir C:/Users/kamal/Documents/Codex/2026-10-25/c-users-kamal-gemini-config-skills/work/ux-v2-phase03/desktop-out` | PASS, main/worker/preload/renderer production build |
| `pnpm.cmd --dir "D:\My Projects\GhostBrain" exec vitest run --maxWorkers=1` | PASS, 14 files/70 tests on 2026-10-26 before the final presentation refinements. Inherited hardware/transport mocks are not real-I/O evidence. |
| `node work/ux-v2-phase03/build-qa.mjs` | PASS, bundles actual main services/worker with native dependencies external |
| Installed Electron running `work/ux-v2-phase03/verify-assistant.cjs` | PASS, 21 checks on final production-built renderer, exit 0 |

Electron was launched with Start-Process -WindowStyle Hidden, durable redirected stdout/stderr and WaitForExit. The test window uses a disposable profile and empty models directory, physical Markdown files, real SQLite, current production preload, real IPC and worker indexing/search. No backend API mocks were substituted. Production bootstrap/profile was not launched; the user's running app was not restarted. No model download or live pairing attempted. Web source was not changed, so its build was not repeated. No lint or desktop installer script exists.

### Real-I/O coverage

- Preload available with no renderer Node globals; empty submit disabled.
- Shift+Enter does not send; Enter sends a real question, receives search-only streamed output, finds the physical file's “seventeen days” excerpt and persists both messages.
- Citation opens that physical source; Escape closes preview and restores trigger focus.
- Devices and Settings navigation clear the preview; returning to Assistant does not reopen it.
- Physically deleting the indexed file produces a friendly source-unavailable alert, without the raw Node/IPC exception/path. Direct reading of a separate file outside the authorized folder is denied; that original file remains unchanged.
- History survives renderer reload, retaining the search-only disclosure.
- Sidebar keyboard navigation and Ctrl+B input guard work.
- Dark/light requested window sizes 800×720, 1280×720, 1366×768 and 1920×1080 have no document horizontal overflow or conversation/composer overlap. Both themes also pass the 800px-window check at 125% Chromium zoom. Actual CSS widths are logged because native frame/scaling changes them.
- Empty-index/no-match result is displayed from the worker.
- Clearing requires confirmation; cancellation preserves history; confirmation archives it using the existing database service. Original files remain intact.
- Native minimize/maximize/restore/close-to-hide checks pass.

### Failed attempts and corrections

Attempt 1 had a test-driver newline escaping error, dependent citation failures and empty capturePage images. Corrected escaping and switched to Chromium screenshot capture. Attempt 2 exposed an incorrect test expectation that clear deletes database rows; the existing API archives them. It also failed focus restoration because a programmatic click did not focus the trigger; the driver now focuses the real trigger before activation. The UI now checks a false clear result and uses accurate archive wording. These attempt results remain in logs.

A final header refinement initially omitted a JSX closing tag; typecheck caught it and the build was not produced. Fixed and reran typecheck, build and real-I/O checks. One intervening test run used the prior successful build and is not the final-source certification. The final 21-check result is from the rebuilt corrected source.

Screenshot review led to removing initial welcome autoscroll, reducing the narrow model banner, combining duplicate Assistant headers and replacing the legacy zero-file counter with the existing actual chunk count. Known source numbers are no longer deduplicated away.

## Visual evidence

Reviewed final welcome, light narrow layout, real citation and missing-source screenshots. Baseline screenshots remain in `docs/audit/screenshots/`; these are new captures of the actual built renderer, not the reference prototype.

- [Welcome](screenshots/ux-v2-phase03/welcome-dark.png)
- [Dark narrow layout](screenshots/ux-v2-phase03/dark-800.png)
- [Light narrow layout](screenshots/ux-v2-phase03/light-800.png)
- [Real source preview](screenshots/ux-v2-phase03/citation-dark.png)
- [Missing source](screenshots/ux-v2-phase03/source-unavailable.png)

Additional captures cover the listed desktop sizes and both themes at 125% zoom. Conversation captures may be scrolled to the latest response; they are not full-page images.

## Limits, risks and acceptance

**Scoped renderer checkpoint met:** final typecheck/build and 21 real-I/O checks pass; official assets and backend boundaries preserved; both themes and narrow layouts reviewed. Full generated-chat acceptance remains blocked: no local model was loaded in the isolated run, so successful LLM generation, token behavior with a loaded model and cancellation are not claimed. Source-only streaming is real retrieval, not a fake response generator.

Cancellation and attachments lack supported bridge contracts and remain omitted. Page/line navigation is not implemented because the current source-read API returns whole-file content. The minimal fenced-code renderer has not received a dedicated very-long-response stress run. IME handling is implemented but physical IME/manual assistive-technology testing remains outstanding. Retry targets the original question, but an end-to-end loaded-model failure/retry scenario was not executed. Source request invalidation is implemented; a deterministic delayed-read race was not injected. These limitations are not silently marked passed.

Prior plaintext history sync, hardlink ingestion, unkeyed database, browser pairing, fabricated entitlement/runtime state and installer/model-validation blockers remain unchanged. Direct-read denial in this test does not resolve the separate ingestion hardlink defect. Legacy Settings accessibility remains for Phase 5. This is not a security audit or release approval.

Documentation updated: this report, UX_V2_GAP_REPORT.md, PROJECT_HUB.md and PROJECT_HUB.html. Logs/scripts and screenshots are preserved under the phase directories. No commit, push, publish or release. Stop after Phase 3.

