# GhostBrain 2.0 handover reconciliation

Date: 2026-10-26, Asia/Calcutta.
Branch: `feat/ghostbrain-2-design-baseline`.
HEAD: `49c8f1eb22027bf4a7ba23389b2813e1632da29b`, with existing uncommitted changes preserved.

## Result

**NO-GO remains unchanged.** The supplied handover establishes product requirements, not evidence that the implementation satisfies them. The completed independent audit remains the implementation evidence. No application repairs or redesign were performed during this reconciliation.

Re-read repository AGENTS.md, inspected branch/status and recent commits, reviewed the release decision and compared current source against the audit fingerprint inventory: **125 files checked, zero changed**. The immediately preceding typechecks, 70-test suite, production builds and isolated desktop/mobile real-I/O results are retained; they were not rerun or relabelled as new tests for this document-only task. Earlier runtime limitations remain applicable. Deployed domains and pricing providers were not accessed or certified.

## Actual implementation versus handover

| Handover scope | Evidence-backed current state | Status |
|---|---|---|
| Official identity and shared foundations | Original G/lockup, shared React components and semantic tokens exist and were rendered; legacy typography remains inconsistent | PARTIAL |
| Desktop shell | Five destinations, collapsible navigation, real preload, persisted fixture history and source preview verified; production bootstrap/native packaging not certified | PARTIAL |
| Assistant | Real source-based streaming search and citations work; general LLM inference remains unverified, multiline/attachments/modes incomplete | PARTIAL |
| Knowledge | Actual folder ingestion, watcher updates, retrieval and safe index removal verified; hardlink ingestion violates source authorization; Add File/exclusions/file listing missing | FAIL |
| Onboarding/settings | Step/theme persistence across renderer reload verified; readiness checks, ordinary preferences, hardware details and full restart incomplete; Settings focus trap fails | PARTIAL |
| Encrypted remote access | Native encrypted queries work, but initial timeline also sent plaintext; real browser pairing rejects valid fresh invitation | FAIL |
| SQLCipher and local privacy | Fresh database is unkeyed; cipher-capable dependency does not establish encryption | FAIL |
| Embeddings/retrieval | FTS/hybrid fixture retrieval works; actual vector generation is a 256-dimensional hash projection, not verified learned semantic embeddings | PARTIAL |
| Mobile companion | Unauthenticated shell, themes and 320–768px layouts verified; paired chat/source previews and phone journeys blocked or unsupported | PARTIAL |
| Marketing/licensing/release | Unsupported claims, fabricated active license, absent verified commerce destinations and installer workflow | FAIL |

The full 187-row audit matrix remains historical evidence for its original checklist. The handover-specific deltas below are additional requirements, not silent edits to that scorecard.

## New or clarified deltas

### H-DELTA-01 — Public marketing and companion separation

**FAIL, P2.** Handover sections 3, 10 and 12 require public marketing navigation to omit the mobile application and let users discover it through desktop pairing. Current `apps/web/src/App.tsx:75,87,114` exposes Mobile Remote and Pair Mobile in the public header and hosts the companion as another tab in the same application. `?remote=1` is an entry switch, not proof of separate origin deployment.

The earlier audit I-02 PASS concerned absence of a *public unauthenticated AI chat/login*, which is a narrower requirement. It does not establish compliance with the new explicit hidden-companion navigation requirement. Origin separation also intersects with the browser identity key stored in localStorage; review that security boundary before splitting deployment. No domain availability or ownership claim is made.

Acceptance: approved marketing navigation contains product links only; desktop invitation opens a configured authorized companion endpoint; pairing, origin/key handling and reconnect verified without weakening the protocol.

### H-DELTA-02 — Commercial requirements conflict

**NOT VERIFIED; commercial release blocker.** Handover section 12 proposes Personal **$49 one-time**, Clinic **$199**, Cloud+ **$4/month**, expressly subject to approval. `docs/02-LICENSING-AND-BILLING.md:24,26,278` instead specifies Personal and Clinic annual plans. The handover does not establish a live payment provider, approved billing interval or working license verifier.

Record both versions as conflicting proposals. Do not implement checkout, change entitlements, or publish either as settled pricing until the approved commercial configuration is established. That decision is not needed to identify or contain the current privacy defects.

### H-DELTA-03 — Specification availability

The handover is now available as a user-supplied product reference. A verbatim copy is preserved under `docs/audit/sources/GHOSTBRAIN_V2_HANDOVER.md` for provenance. It is not silently promoted to a backend implementation guarantee.

The six separately named specification/acceptance documents reported missing in the audit remain absent at their proposed repository paths. The supplied handover reduces the missing-context gap but does not create those documents or retroactively validate earlier stage acceptance.

### H-DELTA-04 — Additional intended integrations

Stop generation, sending supported files/clippings, RAM/GPU compatibility recommendations, hardware/backend distinction and safe installed-PWA behavior are requirements where supported—not capabilities proven by this handover. The current bridge has no inference cancellation operation, no Add File/attachment intake, and no verified mobile excerpt interface. Preserve truthful unavailable states until narrowly scoped backend contracts and tests exist. The illustrative LAN URL and optional URL fragment are not production endpoints or encryption proof.

## Recommended continuation order

1. **R01:** contain plaintext initial/reconnect timeline transmission and verify actual wire confidentiality using isolated identities.
2. **R02:** close hardlink ingestion/retrieval authorization gaps, with original-file preservation and a separately reviewed plan for existing indexed data.
3. **R04:** align browser/desktop authentication under the existing protocol; verify genuine browser pairing, replay/expiry/revocation and both-direction history.
4. **R03:** separately design and test encryption/key lifecycle/migration/restore across main and worker storage. No automatic database migration.
5. Make runtime/license/marketing states truthful, then verify real model loading, inference and supported user journeys on an adequate host.
6. Complete remaining frontend, accessibility, mobile-origin and packaging requirements against the approved scope.

These are proposed bounded repair stages, not changes executed by this handover review. Existing security deficiencies must not be preserved as if they were working safeguards, nor bypassed to make UI tests pass.

## Changes, validation and limits

- Created this reconciliation, a verbatim supplied handover copy and a source-fingerprint comparison log under docs/audit; matching user-facing copies accompany them.
- Reused the independent requirements matrix, current source, original product documents and actual test evidence. No new dependencies or services.
- Validation this turn: repository instructions/status/history, targeted source/document comparison, 125-file SHA-256 comparison. No new runtime tests claimed.
- No production source, settings, databases, protocols, keys, model files, commits or release state changed. Existing unrelated changes preserved.
- Acceptance: handover intake/current-state gap analysis completed; product/release acceptance remains unmet. Existing audit reports are not overwritten. Project hub remains unchanged under the current audit-only documentation scope.

Related evidence: [final audit](GHOSTBRAIN_V2_FINAL_AUDIT.md), [requirements matrix](GHOSTBRAIN_V2_REQUIREMENTS_MATRIX.md), [fix backlog](GHOSTBRAIN_V2_FIX_BACKLOG.md), [release decision](GHOSTBRAIN_V2_RELEASE_DECISION.md), [source comparison](logs/handover-source-check.json).
