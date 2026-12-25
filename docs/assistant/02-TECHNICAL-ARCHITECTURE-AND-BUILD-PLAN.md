# GhostBrain Assistant — Technical Architecture & Build Plan

*Foundation document 2 of 3 · Project ID `P5-ASSISTANT` · Status: Draft v0.1 · Read after document 1 (Vision & Requirements)*

## 1. Starting point: what already exists

From PROJECT\_HUB.md and the P1 spec, the following is already built and should be reused, not rewritten:

- An Electron app with an isolated `rag-worker.js` child process running `node-llama-cpp`, a SQLite database with `sqlite-vec` and FTS5, folder watching and indexing, a model catalog with one-click activation, a Cloudflare relay and a web companion.
- Wave 5 proved a cited answer, an inventory answer and offline meta answers on one RTX 3050 laptop.

Known gaps that the assistant work must close:

| Gap | Why it matters |
| :-- | :-- |
| Context is capped at 3 chunks × 500 characters | Answers are cut off; no room scaling by hardware |
| Intent routing is a set of regular expressions | Rephrased or non-English questions slip through |
| Embeddings were once hash projections | If still true, "semantic" search is mostly keyword matching. Verify first |
| Optional OpenRouter path | Conflicts with the "100% local" promise unless labelled and off by default |
| Verified on one machine only | Needs CPU-only and AMD/Intel/Apple runs |
| No write path | The assistant cannot yet edit or create files |

**Decision D1:** keep the in-app worker running `node-llama-cpp` behind the `ModelProvider` interface from P1. Ollama and `llama-server` stay as optional adapters. Nothing in this plan changes call sites when a model or backend is swapped.

## 2. The assistant loop (one user message, start to finish)

1. **Session.** Load the conversation, the active workspace and its `SearchScope`.
2. **Route.** Classify the message into one of five intents: `CHAT`, `ASK_DOCS`, `INVENTORY`, `TASK`, `META` (questions about the assistant itself). Use cheap rules first, then similarity to a small set of example phrases per intent, then a one-token LLM classification constrained by a grammar for the remaining unclear cases. Log the decision so mistakes can be reviewed.
3. **Rewrite.** For follow-ups ("and the second one?"), turn the message plus the last turns into a standalone query before searching.
4. **Retrieve.** Hybrid search: vector and FTS5 results merged by reciprocal rank fusion, top 30 candidates, scoped to the workspace. Optionally re-rank with a small cross-encoder and apply diversity (MMR) so one document does not fill the context.
5. **Budget.** Compute the token budget from the loaded context size: `ctx − system prompt − history − output reserve (512)`. Fill it with chunks in rank order, counting tokens with the model's own tokenizer, and expand to neighbouring chunks when a hit is cut mid-section. This replaces the fixed 3 × 500-character rule.
6. **Generate.** Build the prompt from the contract in document 3 and stream tokens to the UI.
7. **Verify.** Parse `[S#]` tags. Remove tags that point at nothing. If an `ASK_DOCS` answer has no valid citation and is not the refusal sentence, retry once with a stricter instruction, then show it marked "unverified".
8. **Persist.** Save messages, citations, timings and the routing decision to the local database and the event log.

## 3. The task layer: skills first, agents later

Small local models (0.5B–4B) are unreliable at free-form tool use. The v1 design therefore uses **skills**: the application controls the steps, and the model only writes text inside a step.

| Skill | Level | Who does what |
| :-- | :-: | :-- |
| `search_docs`, `list_files`, `read_file` | L0 | App runs the query; model explains results |
| `summarize(target)` | L1 | App gathers the text (map-reduce for long files); model writes summaries |
| `compare(a, b)` | L1 | App aligns the two texts; model lists differences with citations |
| `extract(target, schema)` | L1 | Model fills a JSON schema enforced by a grammar; app validates |
| `create_note(path, content)` | L2 | Model drafts; app creates a **proposal** |
| `propose_edit(path, instruction)` | L2 | Model returns the new text; app computes a diff and creates a **proposal** |
| `rename_or_move(path, new_path)` | L2 | App validates the path; creates a proposal |
| `undo(change_id)` | L2 | App restores the backup |

The model chooses a skill by returning a small JSON object (`{"skill": "summarize", "args": {...}}`) constrained by a JSON-schema grammar, so malformed calls are impossible rather than merely unlikely. Verify the exact grammar and function-calling API in the installed `node-llama-cpp` version before building on it.

**Proposal lifecycle:** `proposed → approved | rejected → applied (backup written first) → undone`. Nothing reaches disk before `approved`. Paths are resolved to real paths and must sit inside a watched folder; symbolic links and `..` escapes are rejected.

L3 (saved workflows, exports, batch actions) reuses the same proposal and backup machinery with an allowlist of actions. L4 (free-form agents, shell access) is deliberately not designed yet.

## 4. Data model additions

All tables live in `brain.sqlite` so SQLCipher (P3) protects them with no extra work.

```sql
CREATE TABLE conversations (
  id TEXT PRIMARY KEY, title TEXT, workspace_id TEXT,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE TABLE messages (
  id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user','assistant','system')),
  content TEXT NOT NULL, intent TEXT, citations_json TEXT,
  model_id TEXT, tokens_in INTEGER, tokens_out INTEGER, latency_ms INTEGER,
  created_at INTEGER NOT NULL
);
CREATE TABLE proposals (
  id TEXT PRIMARY KEY, message_id TEXT REFERENCES messages(id),
  kind TEXT NOT NULL, target_path TEXT NOT NULL, diff TEXT, new_content TEXT,
  status TEXT NOT NULL CHECK (status IN ('proposed','approved','rejected','applied','undone','failed')),
  backup_path TEXT, before_hash TEXT, after_hash TEXT,
  created_at INTEGER NOT NULL, decided_at INTEGER, applied_at INTEGER
);
CREATE TABLE event_log (            -- append-only; becomes the clinic audit trail
  id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL,
  actor TEXT NOT NULL, action TEXT NOT NULL, detail_json TEXT
);
```

Before applying a proposal, compare `before_hash` with the file's current hash. If the file changed since the proposal was made, refuse and ask the user to regenerate it.

## 5. Models and hardware tiers

| Tier | Typical machine | Model class | Context |
| :-- | :-- | :-- | :-: |
| `tiny` | 8 GB RAM, CPU only | \~0.5B (smoke tests and weak machines only) | 1024 |
| `small` | 8–16 GB RAM or 4 GB GPU | 1.7B–4B, Q4\_K\_M | 2048–4096 |
| `medium` | 16 GB+ RAM or 8 GB GPU | \~7B, Q4\_K\_M | 4096+ |

Use the device-aware selector from `hardware-profiler.js` to pick the tier and backend. Check every model's licence for commercial use before shipping it (P4 prefers Apache-2.0 bases). Keep the embedder at 384 dimensions with all-MiniLM-L6-v2 for now. If Arabic or other languages matter, evaluate a multilingual 384-d embedder early, because changing it later forces a full re-index (P1 handles this through `embedding_model_id`).

## 6. Build plan: seven stages with exit tests

| Stage | Goal | Main work | Exit test |
| :-: | :-- | :-- | :-- |
| **A** | Measure before building | Golden set of 100–200 questions over a fixed sample corpus (answerable, unanswerable, inventory, follow-up, injection); script that runs them and prints metrics; freeze the prompt contract | Baseline numbers recorded for the current build |
| **B** | Retrieval you can trust | Confirm real embeddings, context budget manager, neighbour expansion, workspace scope, optional reranker | Recall@8 on the golden set beats baseline; no regressions |
| **C** | Conversation | Saved conversations, query rewriting, new router with logged decisions | Follow-up questions resolve in ≥ 90% of test cases |
| **D** | Citations and refusal | Citation validator, retry rule, exact refusal sentence, source chips | Citation validity ≥ 99%; refusal accuracy ≥ 95% |
| **E** | L1 skills | Summarize (map-reduce), compare, extract | Long-file summary tests pass on CPU without overflow |
| **F** | L2 write path | Proposals, diff view, backups, Activity log, undo | Crash-in-the-middle test leaves no half-written file; undo restores byte-for-byte |
| **G** | Hardware and packaging | Device-aware backend, model tier picker, first-run flow, clean-machine tests on Windows, macOS, Linux | Cited answer within 10 minutes on a fresh 8 GB CPU-only laptop |

Work in this order. Stages A and B decide whether everything after them is worth building, so do not skip them.

## 7. Testing approach

- **Unit:** chunking, token budgeting, citation parsing, path validation, diff and backup logic (pure functions, fast).
- **Integration:** real SQLite, real files in a temporary folder, a tiny real model; mock nothing that touches the disk (the existing project style).
- **Evaluation:** the golden set runs on every change that touches prompts, retrieval or models and publishes the P4 metrics.
- **Safety:** a fixed list of hostile documents (instructions hidden in text, path tricks, huge files) that must never cause a write or a leak.

## 8. Risks

| Risk | Mitigation |
| :-- | :-- |
| Small models ignore the prompt contract | Grammar-constrained outputs; verify and retry; tier upward on stronger hardware |
| Long documents overflow context | Map-reduce summaries, token-counted budget, never trust character counts |
| Silent file damage | Backup before write, hash check, atomic writes, undo |
| Scope creep into autonomous agents | L4 stays out of scope until stages A–G are green |
| Prompt injection from documents | Document text is always labelled as data, never instructions (see document 3) |

