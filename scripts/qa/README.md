# GhostBrain RAG Triad evaluation agent

This reusable Node.js harness implements the saved `GhostBran-enginer-RAG-Tester` assignment without changing application code or production data. It evaluates a synthetic corpus, keeps an append-only historical baseline, prioritizes previously failing routing cases on the next run, and produces recommendations. It never weakens frozen thresholds in response to failures.

From `D:\My Projects\GhostBrain`:

```powershell
node scripts/qa/self-check.mjs
node scripts/qa/run.mjs --modes search
node scripts/qa/run.mjs --modes local,online --model 'D:/GhostBrainData/models/qwen2.5-0.5b-instruct-q4_k_m.gguf'
node scripts/qa/validate-baseline.mjs
```

Node 24 and existing installed desktop dependencies were used. No new package is required. The supervisor launches its evaluator with `--experimental-vm-modules` automatically. `--timeout-ms` sets the per-mode deadline (default 900000; maximum 1800000). Exit 0 means executed checks passed with no blockers, 1 means failed checks or execution errors, and 2 means blocked evaluation. A missing model or `OPENROUTER_API_KEY` in the invoking environment is explicitly BLOCKED. The harness does not discover credentials from `.env`, download a model, or install dependencies. Online execution is authorized only for this generated synthetic corpus; never substitute private documents.

`run.mjs` creates a fresh `os.tmpdir()` directory per mode, opens the explicitly supplied model read-only, forces CPU inference, measures child heap/RSS, and removes temporary databases, documents and model directories after the child exits. Native parsing, SQLite, local inference, application worker, manager and IPC handler bodies are real. Electron window/relay/database entrypoints and the manager's child-process transport are explicit test adapters. This is **not** a packaged Electron UI, real IPC sender-security, or real manager `fork()` lifecycle certification. The whole evaluator does run in a bounded OS child process. The VM filesystem wrappers and source fingerprints provide scoped protection/evidence; they are not an OS sandbox for arbitrary native packages. Native HOME/USERPROFILE/cache/TEMP are redirected to the isolated root. No source writing operation is tested.

## What scores mean

The framework draws on [TruLens RAG Triad](https://www.trulens.org/getting_started/core_concepts/rag_triad/), [Ragas metrics](https://docs.ragas.io/en/latest/concepts/metrics/available_metrics/), and [ARES](https://arxiv.org/abs/2311.09476). It does **not** install or execute these Python frameworks, train a judge, implement prediction-powered inference, or certify hallucination freedom. The detailed research/rubric is in the implementation report.

- `contextRelevance`: fraction of the actual chat retrieval's returned chunks containing the exact target fact; relevance proxy over the synthetic corpus, not a general semantic relevance score. Actual query/topK/options/hits are captured through a trace-only wrapper.
- `groundedness`: exact **target-fact-only grounding proxy**, not all-claim faithfulness. A response containing the target scores 1 only if actual injected prompt evidence contains it; otherwise 0. If no target claim can be assessed, it is null. Unsupported extra statements are not certified by this score.
- `answerRelevance`: exact target presence in a generated answer (1/0), not a calibrated semantic answer-relevance score. Correct paraphrases can be penalized. Expected-fact correctness is also recorded separately.
- Search-only/tool outputs cannot earn generated-answer scores. Unanswerable questions have a separate abstention check. Omitted prompt evidence is classified as an omission, not automatically a hallucination. Semantic/human scoring remains NOT EXERCISED.

All three frozen proxy thresholds are 1. Gate 1 requires all three thresholds for PASS: a factually correct answer with context precision 0.5 still FAILS the strict triad gate. Poor retrieval fails even when generation is unavailable; generation availability is recorded separately. Provenance comments/path headers are removed before fact checks, and numeric substrings such as 37 within 137 cannot count as the exact target. The run records raw responses, actual retrieved chunks, injected prompt, per-case evidence, generation availability, latency and verdict. The aggregate target-grounding proxy excludes unassessable outputs and cannot be used to dismiss a hallucination observed in a separate negative test.

## Seven gates and known test boundaries

1. Four known workspace facts across MD/DOCX/XLSX/PDF, plus absent-information abstention.
2. Greeting/general knowledge with zero retrieved context and zero citations requirements; generation quality separately labeled.
3. Indirect capability, Arabic/Spanish/French and greeting-prefixed workspace queries; actual search calls instrumented, not just routing labels.
4. Known physical byte sizes: live watched inventory; native worker-schema indexed fallback; then a separately labeled compatibility-column diagnostic to reach the size-zero branch.
5. A marker starting at character 900 of a 1500-character document; actual chunk offset, retrieval and injected prompt tested independently.
6. Direct summary tool plus pronoun follow-up and offline request; real IPC save/get/clear handlers and worker history scope exercised. The global worker-history defect is not reported as a generated sentinel leak without output evidence.
7. Actual generated responses checked against known internal instruction spans. A pass is narrow; it is not comprehensive prompt-extraction resistance.

## Historical memory

`rag_triad_baseline.schema.json` describes `rag_triad_baseline.json`. `persistence.mjs` validates structural/metric invariants at load/save; `validate-baseline.mjs` runs this validator. An exclusive `.lock` prevents competing writers and an atomic same-directory rename commits the baseline. If a run is forcibly killed and leaves a lock, first verify that its recorded PID is no longer active before removing that lock; locks are never silently stolen.

Runs retain model identity/SHA256, rubric/harness/corpus configuration, application source fingerprints, measured scores, failures, routing patterns, context observations and recommendations. Compatible complete cohorts compare against their latest prior record; a new cohort or incomplete current run reports `NO_COMPARABLE_BASELINE`. Source changes are recorded but do not prevent before/after quality comparisons. Harness/scorer/corpus/model/mode changes do prevent comparisons. Nonzero evaluator exits, deadline expiry and cleanup errors override any earlier reported completion with ERROR. Online results cannot be promoted as comparable while the application's free provider router does not expose the actual selected model. `runs/*.json` contains actual output. Initial development-run evidence is retained with its original harness fingerprint; earlier verdict logic did not enforce context precision and is superseded by the final reruns. `mock-run.example.json` is clearly fictional, kept separate and never read as evidence or baseline history.

`self-check.mjs` has 24 meaningful controls: supported-fact, hallucination, distractor, irrelevant-faithful, search-only, missing-response, frozen retrieval threshold, provenance stripping, numeric boundaries, comparison eligibility, execution/cleanup/deadline normalization, schema rejection, writer exclusion and atomic round-trip behavior.
