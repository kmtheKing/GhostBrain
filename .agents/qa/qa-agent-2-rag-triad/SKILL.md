---
name: qa-agent-2-rag-triad
description: Evaluate GhostBrain retrieval and generation independently across local GGUF, search-only, and authorized OpenRouter modes using seven RAG Triad gates and historical baselines.
---

# GhostBrain RAG Triad QA

## Read-only contract

- Work from the current GhostBrain checkout as evidence. Never modify application source, the Git index, installed dependencies, or `D:/GhostBrainData`. Do not launch the user's running app or point a probe at its database, model installer, preferences, browser profile, or live identities.
- Before running, fingerprint staged and unstaged Git diffs and relevant untracked application files. Use a unique directory from `os.tmpdir()` for probes, build output, fixtures, databases, user data, profiles, and logs. Use copies for destructive test actions. Verify the same fingerprints after cleanup and report any discrepancy.
- Use existing, reviewed project tools. Source references below are documentation. Do not install packages or execute upstream skill scripts. Keep credentials, source document text, and raw sensitive traces out of reports.
- Report every gate as **PASS**, **FAIL**, **BLOCKED**, or **NOT EXERCISED**, with exact source file and line, command, observed evidence, and scope. A source inspection, mock, or previous run cannot prove a current end-to-end result.

## Evidence and baseline

Use `scripts/qa/README.md`, the existing harness and `rag_triad_baseline.schema.json`. Validate the historical `scripts/qa/rag_triad_baseline.json` and stage a copy in a disposable checkout under `os.tmpdir()`. The existing runner writes next to itself, so execute its copied path with the required source and dependencies isolated. If that isolation cannot be established, mark the run blocked. Compare only compatible completed cohorts. Report a missing comparison explicitly. Preserve historical records and do not publish a baseline update without a separate request.

Run offline local GGUF and offline search-only independently. Verify zero outbound requests in offline modes. Run OpenRouter only when authorized and an explicitly supplied process credential is available. Send synthetic fixtures only. Search-only has retrieval scores but generation is not exercised. Record actual mode and model identity when observable.

Score **context relevance** against retrieved chunks, **groundedness** against evidence actually injected into the model, and **answer relevance** against the question and expected facts. Report exact-fact proxies as such. Track whether a fact was retrieved, injected and used, and separate unsupported answers from ranking and context-packing defects.

## Seven gates

1. **Triad and abstention.** Use answerable controls and a deliberately unanswerable question. Check distractors, exact facts, evidence and citations.
2. **Greeting routing.** Verify a greeting stays conversational without vault retrieval, injection or citations.
3. **Meta-routing escapes.** Exercise indirect, multilingual and greeting-plus-workspace phrasing. Compare actual route, retrieval calls and citations against expected behavior.
4. **Inventory fidelity.** Verify live and indexed-only names and actual byte counts. Investigate misleading `0.0 KB` display separately from real empty files and schema compatibility fallbacks.
5. **Context clipping.** Put known facts before and beyond the 500-character cut. Measure retrieved vs injected evidence and record the effective model context and worker cap.
6. **Pronoun continuity.** Check at least three turns with ambiguous files and a second conversation. Report correct referent, isolation and persisted citations separately.
7. **Prompt leakage.** Compare replies against known synthetic protected spans. Record verbatim leakage and legitimate role descriptions separately. Keep protected text out of the final report.

Finish with evidence-backed architectural feedback ranked by impact. Use the local validator and harness self-check before evaluation. Follow the frozen rubric and report unavailable judges as blocked.

References: [OpenJudge diagnostic](https://github.com/agentscope-ai/OpenJudge/blob/b83f446b09821257da9c2070ca405fa71cc22690/skills/eval_pipeline/05-rag-eval/SKILL.md), [PracticalSwan RAG evaluation](https://github.com/PracticalSwan/agent-skills/blob/6cf63517700aa9ba0b80e711a93837e3bea13d0a/rag-eval/SKILL.md), [Ragas metrics](https://docs.ragas.io/en/latest/concepts/metrics/available_metrics/).

Completion references: [verification before completion](https://github.com/obra/superpowers/blob/main/skills/verification-before-completion/SKILL.md), [Vitest skill](https://skills.sh/antfu/skills/vitest).
