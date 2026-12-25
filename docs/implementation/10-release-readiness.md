# Task 10 — Release readiness

Date: 2026-10-26. Recommendation: **NO-GO. Do not publish or distribute as GhostBrain 2.0 production-ready.**

The final QA stage is complete as a report and scoped hardening pass. Release acceptance is not met. Five workspace typechecks, 70 existing tests, and final desktop/web production builds pass. Real worker/file/SQLite/socket checks also pass substantial paths. They do not outweigh the failures below.

## Release blockers

| ID | Severity | Evidence / required exit condition |
|---|---|---|
| SEC-01 | Critical | `apps/desktop/src/main/relay-client.ts`, `sendSyncInit`: real wire capture shows plaintext history is sent before encrypted history. Remove the plaintext application-data path in a reviewed protocol-preserving fix; verify all initial/reconnect history at the wire. Fabricated `cpuLoad:14`, model and `isModelOnline:true` must be replaced with actual runtime data. |
| SEC-02 | Critical | `apps/desktop/src/main/workers/rag-worker.js`, `indexFolder`: a hardlink to an outside source enters vectors/FTS despite safeReadFile rejection. Apply authorized-source policy at ingestion and retrieval, reconcile previously indexed unauthorized rows, and verify original files remain intact. No migration/data cleanup was attempted in QA. |
| AUTH-01 | High | Actual Chrome client cannot pair using a fresh valid session. Browser HMAC uses the OTP directly; desktop `pairingHmac` uses PBKDF2(600000) with transcript salt first. Align and test the existing contract with cross-runtime vectors, real browser pairing, replay rejection and reconnect. Do not bypass authentication to unblock UI. |
| DATA-01 | High | Current SQLite file is unencrypted, despite encryption dependencies and historical claims. `db/index.ts` uses multiple-ciphers without keying; worker `vector-store.js` uses ordinary better-sqlite3. A separately justified/tested at-rest encryption plan is required; never add a casual encryption checkbox or migrate user data during this QA. |
| LIC-01 | High | `ipc.ts` license:status returns active PERSONAL with dates one year from now, without verification. Implement/validate the approved entitlement service or return truthful unsupported states before commercial release. |
| AI-01 | Verification blocker | Installed 807,694,464-byte GGUF fails actual native load under available Windows commit memory (`bad_alloc`, CPU_REPACK allocation failure). Demonstrate successful loading, streamed inference, model error recovery, download interruption/storage handling and relaunch on a supported machine before signing off. This is not proven to be a UI regression. |
| PKG-01 | Release blocker | No desktop `package` script, packager configuration, signed installer, or clean-machine install/uninstall validation. Production main also hardcodes `D:/GhostBrainData`, enables DevTools, disables sandbox and opens DevTools at boot. Validate a portable packaged startup/storage strategy and native ABI inclusion before release. |
| CLAIM-01 | High | Stage 09 still contains simulated latency values, unsupported speed/comparison statements, camera-QR promises and pairing-backed commercial buttons. Previous report overstated removal. Remove or substantiate these, provide real approved download/pricing/license destinations, and verify them. |

## Gate summary

| Release gate | Outcome |
|---|---|
| Typecheck / desktop and web production bundles | PASS; final builds used bounded Node heap after an allocation failure |
| Existing regression suite | PASS 70/70; legacy mocks limit its meaning |
| Physical file/worker/SQLite, safe direct reads | PASS in isolated environment |
| All source authorization paths | FAIL: hardlink ingestion leak |
| Confidential authenticated browser sync | FAIL: plaintext sync and browser proof mismatch |
| Actual local LLM operation | Not certified; native load failed |
| SQLCipher at rest / licensing correctness | FAIL |
| Responsive / accessibility | Partial: sampled layouts and token contrast pass, several fixes retested; touch targets and full assistive-tech review remain open |
| Full journeys A–F | Partial; see final QA report |
| Desktop installer / PWA installation / production relay | Not certified |

## Completed hardening

Saved desktop/web theme selection, accessible settings name, onboarding focus containment, PWA launch routing and mobile header fit were implemented and verified. Backend, schemas, cryptographic settings, networking and existing user data were not changed. No new dependencies.

Suggested remediation order: contain the plaintext-sync and ingestion leaks; align browser/desktop authentication and retest C/D/F; establish truthful licensing/encryption/runtime reporting; complete actual model/download/relaunch tests; then finish packaging, mobile installation and commercial claims validation. These are follow-up recommendations, not automatically started stages.

This is a source/integration QA review, not a full security audit, regulatory validation, or penetration test. No release artifacts were published.
