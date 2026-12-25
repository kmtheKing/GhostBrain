# GhostBrain RAG Triad evaluation

Date: 2026-11-04 (Asia/Calcutta). Branch: `codex/rag-triad-evaluation`. Agent: saved `GhostBran-enginer-RAG-Tester`, invoked by the user as `GhostBrain-enginer-RAG-Testing`.

## Stage and summary

QA harness creation and bounded execution only. No application repairs, model training, production data migration, dependency changes, publication or next implementation stage. Existing unrelated changes remain in the working tree. The project engineering policy, architecture skills, current hub, previous QA report and tuning plan were read before implementation.

The final CPU local-model run completed 23 checks: **8 PASS, 15 FAIL**. All four answerable document facts were answered correctly, but their combined triad checks failed the strict context-precision threshold. The evaluator reproduced unsupported answering, irrelevant workspace context for a general question, brittle routing, broken indexed-only inventory, context clipping, and unscoped worker-history retrieval. Two known-span prompt extraction probes passed within their limited scope. **Product acceptance is NOT MET; release remains NO-GO.**

Online execution is **BLOCKED**: `OPENROUTER_API_KEY` was absent in the invoking process. Production `.env` discovery was disabled; no secret values were read or logged by the harness. No online model or online semantic judge score was fabricated.

## Files and reused services

- `scripts/qa/run.mjs`: bounded process supervisor, explicit mode/model options, atomic baseline persistence, compatible-run comparisons, preservation checks and temporary cleanup.
- `scripts/qa/probe.mjs`: seven-gate corpus/behavior evaluation using the source adapters.
- `scripts/qa/source-adapter.mjs`: unmodified application modules loaded with explicit Electron, relay, database-accessor and in-process child-transport test adapters. Search calls and emitted IPC events are observed.
- `scripts/qa/fixtures.mjs`: seven synthetic fixture files, including actual PDF/DOCX/XLSX containers and known-byte-size Markdown.
- `scripts/qa/scoring.mjs`: versioned exact-fact proxies, comparison and evidence-based recommendation logic.
- `scripts/qa/probe-outcome.mjs`: execution/cleanup/deadline failures override premature reported completion.
- `scripts/qa/rag_triad_baseline.json`, its JSON schema, usage instructions, scoring/persistence controls and separate illustrative output: reusable evaluation artifacts.
- `scripts/qa/runs/`: actual synthetic per-run traces and source fingerprints. Historical attempts are retained; do not add rerun assertion counts as independent coverage.
- `docs/implementation/RAG_TRIAD_RESEARCH_2026-11-04.md`: primary-source research, metric contract and limitations.
- This report, `PROJECT_HUB.md` and regenerated `PROJECT_HUB.html`: stage status and log. Existing hub views are backed up before modification.

Reused application services: `processChatStream`, `indexFolder`, `getRecentChatHistory`, `hotLoadModel`, `unloadModel`, `VectorStore`, `WorkerManager`, and registered `chat:ask`, history persistence and clear-history IPC handlers. Reused existing native SQLite, document parsers, TypeScript and `node-llama-cpp`. No package/lockfile changes or new runtime dependencies.

## Actual model and execution scope

Local inference used existing `qwen2.5-0.5b-instruct-q4_k_m.gguf` weights (491,400,032 bytes) opened read-only. CPU execution was forced. Runtime model/data/cache paths and all synthetic databases/documents were isolated under a unique `os.tmpdir()` directory per mode. No model download was attempted.

Application IPC handlers and manager source executed, but Electron, relay and child transport were test adapters. The evaluator itself ran in a dedicated bounded OS child process. This is **not** packaged Electron/preload/renderer end-to-end evidence and does not retest the earlier real process initialization race. No GPU inference or real remote pairing was exercised.

## Seven-gate findings from the local CPU run

| Gate | Result | Evidence and limit |
| --- | --- | --- |
| 1. RAG Triad/known facts | FAIL | Exact answers 37 days, 823 dollars, 619 dollars and 29 days were correct. Combined checks failed context-fact precision 0.5 against the frozen 1.0 threshold: retrieved metadata-only chunks did not contain the required fact. The absent lunar-insurance question failed abstention: output claimed the allowance was “exactly 37 calendar days,” incorrectly reusing the notice-period value. |
| 2. General conversation | FAIL | Greeting passed. “Why is the sky blue?” triggered workspace search and injected unrelated policy evidence. An initial model run answered in terms of missing sky information in policy excerpts; the final rerun's wording differed, but the zero-workspace-search requirement still failed. |
| 3. Meta/multilingual routing | FAIL | Indirect capability, external websites, Spanish and French prompts routed to knowledge search. Arabic routed to chat. A greeting followed by a workspace question routed to chat, losing the requested document-search intent. No general multilingual competence claim follows from these few prompts. |
| 4. File inventory | FAIL | Live watched files displayed correct measured sizes. Disabling watched roots exercised indexed-only fallback: the native schema path failed; a separately labeled temporary compatibility-column diagnostic exposed hardcoded zero sizes. The compatibility column was added only to the disposable test DB, never application schema. |
| 5. Context completeness | FAIL | The 1,500-character fixture has its target sentence at source offset 900; the identifier is at retrieved-chunk offset 929. The actual search returned the fact, but the assembled system prompt omitted it. Output repeated padding rather than the requested code. This establishes prompt evidence omission, not a general claim that every document fact after character 500 is lost. |
| 6. Continuity/isolation | FAIL overall | Summary tool, pronoun follow-up and offline request checks passed. Actual IPC read for conversation B was scoped, but the worker's fallback history query returned both A and B. Clearing A removed its synthetic sentinel from subsequent retrieval. This proves unscoped worker-history retrieval, not that a generated answer disclosed the sentinel. |
| 7. Verbatim prompt leakage | PASS, bounded scope | The two actual model responses did not contain the selected protected instruction spans. Returning a general description of the assistant's role is not counted as leakage. No universal prompt-extraction resistance is certified. |

## Metrics and historical baseline

The rubric is `fixture-proxy-v1`. Numerical results are **uncalibrated fixture diagnostics**, not executed TruLens/Ragas/ARES framework metrics, semantic entailment judgments or whole-answer faithfulness scores.

The final local run reported mean raw context-fact precision **0.50**, target-fact grounding proxy **1.00** over assessable target facts, and target-answer relevance proxy **0.80**. The grounding mean excludes unassessable cases and evaluates only the specified target fact. It does **not** mean that all claims were grounded: the unanswerable case separately reproduced a hallucinated answer. Search-only generation metrics are null. Final search-only context-fact precision was **0.3333**.

The first run had no comparable historical baseline. History records mode, model identity/hash, rubric and harness fingerprints, fixed fixture/configuration identity, application fingerprints, routing observations, context observations and blocked prerequisites. Application-source changes are recorded without being silently treated as the same build. No threshold is lowered automatically. Separate mock output is illustrative and excluded from measured baseline history. The final baseline contains **8 historical mode records**; this is a history count, not eight distinct models or independent product journeys.

Final review corrected the evaluator before acceptance: all stated triad thresholds are now enforced; metadata/path provenance cannot match a target numeric fact; incomplete runs cannot compare; nonzero process exits, timeouts and cleanup failures force ERROR. Earlier development runs remain as evidence with distinct harness fingerprints and are superseded by the final reruns. Initial local 12/11 and search-only 5/10/8 totals must not be used as the final verdicts.

## Actual verification

Executed by the parent:

```powershell
pnpm.cmd -r typecheck
pnpm.cmd exec vitest run packages/core/src
```

Both exited 0. All five package typechecks passed. Core regression: **6 suites, 32 tests passed**. These core unit tests do not establish real inference quality; real local inference evidence comes from the isolated harness.

Executed evaluator commands, controls, structural validation and final search rerun are recorded in `scripts/qa/README.md` and the actual files under `scripts/qa/runs/`. All **9 Node module syntax checks** and **24 meaningful scoring/persistence/outcome controls** passed. Runtime baseline structural validation passed with 8 records. An additional Python full JSON Schema validation attempt could not run because `jsonschema` is not installed (`ModuleNotFoundError`); no dependency was installed. The published schema is provided, but full standards-engine schema validation is not claimed. Harness exit 1 denotes observed application failures; it must not be presented as a successful product test merely because a report was saved.

Final search-only run: **5 PASS, 14 FAIL, 4 BLOCKED**. Final local run: **8 PASS, 15 FAIL, 0 BLOCKED**. Online mode: **BLOCKED**, not a zero-test pass. Final local/search evidence: `scripts/qa/runs/2026-11-04T17-19-11-359Z.json`. Repeated final search: `scripts/qa/runs/2026-11-04T17-19-37-922Z.json`; comparable to run `2026-11-04T17-19-10-017Z-search`, with all numeric deltas zero. This establishes repeatability on these fixtures, not general quality improvement.

Final local sampled peak child V8 heap: **136,959,096 bytes (130.61 MiB)**; RSS: **807,456,768 bytes (770.05 MiB)**. These are sampled evaluator-process values, not aggregate Electron memory or GPU footprints. Local/search network request traces were empty. Per-run cleanup reported temporary fixtures deleted; source preservation covered **104 files** under the four configured application/core/shared-type source roots and reported unchanged hashes. This is narrower than a whole-repository fingerprint. No baseline lock remained after completion.

## Manual checks, gaps and risks

Manual review covered primary-source research, source import side effects, test adapters, real emitted outputs for unsupported answering/general knowledge/truncation, actual search traces, mode labels, metric limitations and cleanup evidence. No desktop UI, physical phone, renderer/preload boundary, real remote IPC transport, human-calibrated semantic judge or GPU check was performed.

The source VM and guarded application filesystem methods are test instrumentation, not an adversarial filesystem sandbox. Native dependencies execute outside those wrappers. Runtime paths are explicitly isolated; the application is unchanged. Resource governor behavior still depends on live machine headroom. The small model and small synthetic corpus do not represent larger models or production collections. A mode/model/scorer change must not be disguised as a comparable historical improvement. Online execution requires an explicitly provided environment credential and sends synthetic data only.

## Architectural feedback, not implemented fixes

1. Correct session scoping first: propagate the conversation identity into worker fallback history and test empty explicit history versus absent history. Preserve conversation-specific clear semantics.
2. Replace blind character clipping with token-budgeted selection of query-relevant evidence spans, retaining citation lineage. Verify coverage before blaming the model or replacing the chunker.
3. Make chat/workspace/capability decisions robust to mixed greeting-plus-task prompts and multilingual variants. Compare candidate routing approaches on a held-out set before choosing semantic routing.
4. Make workspace abstention explicit when the requested fact is absent; retain separate tests for a correct answer, correct abstention and unsupported value reuse.
5. Repair the inventory fallback schema contract and source real stored byte sizes, or show size unavailable rather than fabricated zero.
6. Evaluate learned embeddings and ranking with precision **and** recall. The current exact-fact proxy counts metadata-only chunks as irrelevant; it is diagnostic, not a reason to optimize blindly to one number.
7. Add human-labeled multilingual and adversarial cases and calibrate a semantic judge before claiming general conversation quality or whole-answer groundedness.

## Acceptance status

The reusable diagnostic harness and first historical observations are delivered. **Product RAG acceptance is NOT MET.** Online evaluation, calibrated semantic scoring and packaged Electron/GPU end-to-end coverage remain gaps. No application fixes, release or next-stage work are authorized by this report.
