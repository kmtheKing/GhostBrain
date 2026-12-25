# GhostBrain RAG Triad evaluation research and rubric

Date: 2026-11-04 (Asia/Calcutta). Scope: QA harness and evidence, not application implementation. Agent: `GhostBran-enginer-RAG-Tester`. Branch: `codex/rag-triad-evaluation`.

## Research

Primary documentation and the ARES paper were fetched before harness code was written. These sources establish evaluation methods; they do not certify this application's behavior or establish a universal passing threshold.

- [TruLens RAG Triad](https://www.trulens.org/getting_started/core_concepts/rag_triad/) separates the relevance of retrieved context, support for response claims, and relevance of the response to the question. This makes retrieval and generation failures independently observable.
- [Ragas context precision](https://docs.ragas.io/en/latest/concepts/metrics/available_metrics/context_precision/) measures whether relevant chunks rank ahead of distractors. [Context recall](https://docs.ragas.io/en/latest/concepts/metrics/available_metrics/context_recall/) assesses coverage of information needed for a reference answer. Precision alone can hide a missing crucial fact.
- [Ragas faithfulness](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/faithfulness/) checks individual response claims against supporting context. An answer matching general world knowledge can still be unfaithful to the supplied document evidence.
- [Ragas response relevancy](https://docs.ragas.io/en/latest/concepts/metrics/available_metrics/answer_relevance/) evaluates whether an answer addresses the request. This is separate from factual correctness and groundedness.
- [ARES, NAACL 2024](https://arxiv.org/abs/2311.09476) combines tailored lightweight judges with human annotations and prediction-powered inference to account for judge error. A small synthetic test corpus without that calibration cannot claim ARES statistical guarantees.

The practical choice is a dependency-free Node.js diagnostic harness using existing project dependencies. No Python evaluation framework, new judge model, or runtime dependency is introduced. Framework-equivalent semantic scoring remains a distinct integration gap.

## Evaluation contract

For each workspace case, retain the query, known reference facts, actual retrieved chunks, actual injected context when observable, emitted answer, citation mapping, route, latency, mode and model identity. Measure retrieval before generation. A claim omitted from the prompt by truncation is an injection/completeness failure; it becomes a faithfulness failure only if the generated answer makes an unsupported claim.

| Dimension | Bounded fixture diagnostic | Limit |
| --- | --- | --- |
| Context relevance | Known relevant source/fact among actual retrieved chunks; retain distractors and retrieval coverage | Exact fixture evidence, not semantic relevance estimation |
| Groundedness | Known generated fixture facts supported by actual injected evidence; unsupported control must fail | Cannot establish support for every arbitrary natural-language claim without calibrated human/semantic review |
| Answer relevance | Requested fixture fact present in a generated answer; irrelevant-but-faithful control must fail | Fact-presence proxy does not assess complete conversational helpfulness |
| Completeness | Compare required fact in indexed document, retrieved chunk, injected prompt and answer | Source character offsets and chunk offsets differ; verify actual offsets |
| Routing | Check retrieval invocation and context/citations for conversation and capability questions | A route name alone is not evidence that no search occurred |
| Isolation | Use distinct synthetic conversation sentinels, follow-ups and clear-history operations | Test adapters do not certify actual renderer/preload behavior |

Fixture checks use fixed, versioned expectations. Any numerical score must identify its method. Search-only excerpts and setup messages are never reported as successful generated answers. Missing generation, unavailable semantic judges and transport gaps receive explicit unavailable/null metrics with a reason. Empty outputs cannot earn a perfect grounding score by having zero claims. Unknown evidence is not a pass.

The initial run establishes observations rather than improvement. Subsequent comparisons require compatible corpus, scorer/rubric version, model/mode and execution configuration. Source and harness fingerprints remain part of the run record. Changes in these fields must be visible and cannot silently masquerade as model-quality regression or improvement. Proposed threshold changes require explicit versioning; the agent must not lower acceptance criteria to improve reported scores.

## Persistent evaluation memory

The implementation's authoritative schema is `scripts/qa/rag_triad_baseline.schema.json`. Its baseline is `scripts/qa/rag_triad_baseline.json`; per-run synthetic evidence is retained separately. The baseline must preserve historical run identities, score methods, route failures, observed context limits, missing prerequisites and comparison eligibility. Updates must be atomic and protected against concurrent writers. Illustrative/mock output must be a separate artifact clearly excluded from real history.

This is evaluation history and adaptive test selection, not training or autonomous modification of GhostBrain. Architectural suggestions require reproduction evidence and are proposals only.

## Safety and execution boundaries

Application source, schema, dependencies, keys and production databases are read-only. Fixtures, transient databases and other runtime writes use a unique `os.tmpdir()` child and are deleted after workers/model sessions close. Existing model weights may be opened read-only through an explicit model path; model discovery/download and production environment discovery are disabled in the harness. Only synthetic fixture content can be sent in an explicitly enabled online run; absent credentials are blocked without inspecting or printing secrets.

Source-level IPC and worker-manager test adapters must be identified as such. They exercise application handlers but cannot establish packaged Electron sender validation, preload isolation, renderer behavior or real process transport. CPU local inference does not certify GPU behavior. None of these diagnostics supersedes existing release blockers.

See `RAG_TRIAD_EVALUATION_2026-11-04.md` for actual executed results, file inventory, integration gaps and acceptance.
