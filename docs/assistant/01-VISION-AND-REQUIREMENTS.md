# GhostBrain Assistant — Vision & Requirements

*Foundation document 1 of 3 · Project ID `P5-ASSISTANT` · Status: Draft v0.1 · Builds on P1-CORE, P2-LICENSE, P3-CLINIC, P4-TUNING*

## 1. What we are building

GhostBrain Assistant is a private AI assistant that runs entirely on the user's own laptop, using their own hardware. It reads the folders the user chooses to "watch", understands what is in them, and works with the user in a chat window: answering questions with citations, summarizing, drafting and editing, and carrying out small tasks on those files.

One sentence: **"Your documents, your laptop, your assistant — nothing leaves the machine unless you say so."**

The same engine serves two modes:

- **Personal / Work mode (build now).** An assistant for one person's work, shaped by whichever folders they watch (a developer's repos and notes, a student's coursework, a freelancer's contracts).
- **Clinic mode (design for, build later).** A shared, air-gapped edition for doctors and nurses, specified in P3-CLINIC. In this document it only appears as constraints that keep today's design compatible.

## 2. Who it is for

| Persona | Situation | What they need |
| :-- | :-- | :-- |
| **Solo professional** (primary) | Hundreds to tens of thousands of files across a few folders | Find things fast, get cited answers, draft from their own material |
| **Business laptop user** | Managed Windows machine, 8–16 GB RAM, often no dedicated GPU, strict IT rules | Works offline, installs without admin rights, never phones home |
| **Clinic staff** (later) | Shared office host, sensitive records | Role-limited access, audit trail, zero egress |

## 3. Product principles

1. **Local-first.** Indexing, retrieval and generation run on the device. Any network feature is opt-in, labelled, and off by default.
2. **Grounded or silent.** Answers come from the user's documents and carry `[S#]` citations. If the documents do not contain the answer, the assistant says so instead of guessing.
3. **Ask before acting.** Reading is free. Anything that changes a file is shown as a proposal and applied only after the user approves.
4. **Everything is reversible.** Every change is backed up and can be undone from the chat.
5. **Honest about limits.** It states when the model is small, a document failed to parse, or an answer is uncertain.
6. **Works on modest hardware.** CPU-only on an 8 GB laptop is a supported experience, not a failure mode.

## 4. Capability levels

The assistant grows in power one level at a time. Each level has its own safety rules (see document 3).

| Level | Name | Examples | v1 scope |
| :-: | :-- | :-- | :-: |
| **L0** | Ask | "What did the Q3 contract say about renewal?" Inventory: "list my documents" | ✅ |
| **L1** | Transform | Summarize a file or folder, compare two documents, extract action items, translate, explain | ✅ |
| **L2** | Draft & edit | Write a new note/report into the workspace, propose a diff to an existing file, rename or tag files | ✅ (with approval + undo) |
| **L3** | Execute | Run a saved workflow ("weekly summary of changed files"), batch rename, export to PDF/DOCX, open a file or folder | ⏳ v1.1, allowlisted actions only |
| **L4** | Autonomous | Multi-step plans, shell or app control, scheduled agents | ❌ not planned until the safety model has real-world mileage |

## 5. Functional requirements

**Knowledge base**

- FR-1: Watch multiple folders; index new, changed, renamed and deleted files incrementally.
- FR-2: Support `.md .txt .pdf .docx .pptx .xlsx .html` at minimum; show per-file status (indexed, pending, failed + reason).
- FR-3: Let the user group watched folders into **workspaces** (for example "Work", "Personal") and scope a chat to one or more.

**Chat and retrieval**

- FR-4: Streamed answers with clickable `[S#]` citations that open the source file at the right place.
- FR-5: Hybrid retrieval (vector + keyword) over the user's chosen scope.
- FR-6: Multi-turn memory within a conversation; follow-ups such as "summarize the second one" must resolve correctly.
- FR-7: Conversations are saved locally, searchable, and deletable.
- FR-8: Route requests correctly: general chat, document question, inventory, task, or "about the assistant" — without retrieving irrelevant chunks.

**Tasks (L1–L2)**

- FR-9: Summarize, compare, extract and rewrite on a file, selection or search result set.
- FR-10: Every file-changing action produces a visible **proposal** (what, where, diff) that the user approves, edits or rejects with an Approve button shown directly in the chat.
- FR-11: Approved changes create a backup first and appear in an **Activity log** with one-click undo.
- FR-12: The assistant can only touch files inside watched folders unless the user explicitly picks another location.

**Models and hardware**

- FR-13: First-run hardware check chooses a model tier and backend automatically; the user can override.
- FR-14: Model download with progress, resume and checksum verification; fully usable offline afterwards.
- FR-15: Power modes (performance, balanced, low-power) per P1 Chapter 1.4.

**Trust**

- FR-16: A visible "Offline / Local only" indicator, and a plain-language privacy screen listing exactly what (if anything) leaves the device.
- FR-17: Delete-everything control that wipes the index, chats and caches.

## 6. Non-functional requirements

| Area | Target (reference laptop: 8 GB RAM, 4 cores, no GPU) |
| :-- | :-- |
| First token | ≤ 3 s CPU, ≤ 1.5 s on a supported GPU |
| Retrieval | p50 < 150 ms at 100k chunks |
| Idle footprint | < 400 MB RAM with no model loaded |
| Index of 10k unchanged files | < 30 s re-scan |
| Answer quality | ≥ 90% of document answers carry valid citations; ≥ 95% correct refusal when the answer is not in the documents (aligned with P4 gates) |
| Install | Per-user install without admin rights; silent MSI for IT teams |
| Platforms | Windows 10/11, macOS (Apple Silicon first), Linux (AppImage) |
| Network | Zero required. The assistant must work with the cable unplugged |

## 7. Clinic-mode compatibility (do now so we never rewrite later)

- Every search and every tool call takes a `SearchScope` / permission object, even though personal mode passes "everything".
- Every tool call and answer is written to an append-only event log so P3 can turn it into the audit trail.
- No feature may depend on a network call to function.
- The assistant never gives diagnoses or treatment advice; in clinic mode it is retrieval-only with mandatory citations.
- Chat history and caches must live inside the encrypted database so SQLCipher can cover them.

## 8. Out of scope for v1

Voice input, image or screenshot understanding, email and calendar access, running shell commands, web browsing, multi-user sharing, training on user data, any cloud inference by default.

## 9. Success metrics

- A new user reaches their first cited answer within 10 minutes of install, without reading docs.
- Weekly active use of the assistant after 30 days (indicator that it replaced manual searching).
- Zero data-loss incidents from L2 edits (every edit has a restorable backup).
- Support tickets about hardware crashes fall to near zero after the device-aware backend selection ships.

## 10. Decisions and open questions

1. **Approval.** Anything the assistant creates, edits or moves needs approval first, through an Approve / Reject button inside the chat. There is no "trusted folders" shortcut in v1.
2. **OpenRouter.** Kept as an optional booster so low-CPU machines still get correct answers. Conditions: off by default, switched on per workspace, a visible "Cloud-assisted" badge, the user can see which excerpts are sent, and it is never available in clinic mode. Because excerpts leave the device, public wording must say "local-first", not "100% local".
3. **Language.** English only at launch; Arabic in a later version (revisit the model and embedder then).
4. **Target customers.** Office workers and freelancers first; a special edition for small clinics later.

Still open:

- Does OpenRouter get excerpts only (never whole files), and should names and numbers be masked before sending?
- Who pays for OpenRouter use: the user's own key, or a quota included in the licence?
- Which low-CPU questions should trigger it: only when the local model fails the citation check, or always on weak hardware?

