# Relay & security agent — fresh rerun, 2026-11-05

Branch: `codex/relay-security-qa`. Stage: test-only reassessment of the subsequent relay/QR hardening changes. Existing application changes were inspected, not implemented or modified by this audit. Previous evidence was archived under `tests/e2e-relay/runs/20261105-145852/` before execution.

## Summary and acceptance

**The live companion is reachable (HTTP 200) and the bounded browser/relay journeys passed. Full security/release acceptance remains NOT MET:** relay-package typechecking fails, independent QR decoding is blocked, actual desktop UI visibility/revocation clicks remain untested, and storage-failure/admission-cap scenarios were not exercised.

| Objective | Fresh result | Evidence scope |
| --- | --- | --- |
| Manual code handshake | PASS | Actual deployed Chrome companion with isolated source-level desktop host |
| QR fragment/deep-link handshake | PASS | Actual extracted invitation IPC handler, generated matrix and live fragment navigation/scrubbing |
| Independent QR scan/decode | BLOCKED | BarcodeDetector unavailable; no physical camera or independent decoder |
| Revocation | PASS | Connected/enabled browser precondition; native revoke produced explicit revoked state, removed pin and disabled input |
| Revoked identity reconnect | PASS | Separate live protocol test restored original pin/identity and received server denial |
| Local-model Q&A | PASS | Actual local Qwen 0.5B CPU answer observed in assistant message on deployed page |
| Desktop device visibility | PARTIAL | Real authorization record passed; actual Connected Devices list rendering not exercised |
| Browser key-storage happy path | PASS | IndexedDB private CryptoKey extractable=false; no private material flags in localStorage |

The browser runner uses real deployed UI and Cloudflare transport, real SQLite/crypto and real local inference. Electron entrypoints and WorkerManager transport remain explicit test adapters; this is not a fully launched packaged Electron host or OS-keychain test.

## Latency measurements

Authoritative corrected UI evidence: `tests/e2e-relay/qr-result.json`. Values are single-run monotonic observations, not percentiles. Render observation uses polling and an assistant-only selector; it is not exact compositor paint timing.

| Boundary | ms |
| --- | ---: |
| Desktop relay socket connected | 860.0879 |
| Deep-link pairing ready | 2313.6634 |
| Authorization record observed | 2319.4098 |
| Query sent to native acceptance event | 164.5796 |
| Query sent to first host token | 717.4940 |
| Query sent to host completion | 723.2641 |
| Query sent to assistant DOM answer observed | 888.1980 |
| Host completion to DOM answer observation | 164.9351 |
| Revoke to explicit browser lockout | 172.1393 |

Separate source-client protocol sample (`live-protocol-result.json`): ping RTT 145.4237 ms, pairing 1172.6679 ms, client answer observed 994.4862 ms, revoke to unpaired 166.6070 ms. These are different runs and must not be combined into a single latency timeline.

## Security findings and test corrections

Final UI capture observed 37 application-frame observations, including 31 DATA envelopes. Decrypted synthetic history rendered; the synthetic history marker and top-level plaintext SYNC_INIT were absent from captured wire frames. DATA envelopes contained IV/tag/ciphertext. Explicit receiver replay rejection passed. Separate protocol checks passed modified-envelope/nonce rejection and original revoked-identity denial. This is bounded evidence, not universal confidentiality or isolated authentication-tag validation.

The real invitation handler produced a fragment-only link, a square 45-module QR matrix was generated, and the live page scrubbed the fragment after parsing. Independent readability of that matrix remains BLOCKED; link navigation is not an optical scan.

The actual Chrome IndexedDB happy path stored a non-extractable private CryptoKey. Source review still finds legacy private-key loading and extractable-key fallback when IndexedDB save fails (`apps/web/src/lib/relay-client.ts`, approximately lines 498–533). Therefore the broader claim that all browser identities are always non-extractable is not established. No storage failure or key extraction attack was performed.

The relay closes existing sockets on a matching client-claimed fingerprint (`apps/relay/src/index.ts:90`) before endpoint cryptographic authentication. This is an availability-risk observation, not a reproduced attack in this run. Source admission validation/caps do not independently authenticate socket ownership. No load attack or cross-user probe was performed.

Review corrected two false-positive risks in the new QR runner: matching the user's question containing the target word could prematurely pass Q&A, and an already-disabled input could prematurely pass revocation. The final runner matches assistant content and requires connected/enabled state before revocation, then explicit revoked state and pin removal. The earlier development QR output is archived and superseded. The original manual runner's replay count-only assertion and reload-after-pin-removal do not establish explicit security rejection; the final QR/protocol results provide those narrower proofs. Do not use earlier manual render/revoke timing as the authoritative causal measurement.

## Feature gaps

Compared with the previous audit, `/remote`, deep-link pairing, IndexedDB happy-path storage and citation excerpts are now present. Mobile full-file access/folder management, remote cancellation and direct LAN remain unavailable or unverified. Citations can expose supplied metadata/excerpts; this does not establish full document preview. Real desktop device-list update latency, desktop revoke button operation, physical-phone/camera behavior, storage-failure fallback and admission-cap enforcement need separate checks.

## Files, services and dependencies

Reused and exercised `tests/e2e-relay/run.mjs`, `local.mjs --live`; added stricter `qr-run.mjs` and `qr-result.json`, timestamped evidence/report under `tests/e2e-relay/runs/20261105-145852/`. Final runner/report paths are documented there. Reused current application relay/browser/crypto/QR/invitation-handler code, existing Chrome, esbuild, SQLite, WebSocket packages, prior QA source adapter and read-only local GGUF weights. No new package, plugin, core source, dependency/lockfile or production-data changes were made by the agent. Project hub and HTML view were updated with this QA result.

## Executed verification

```powershell
pnpm.cmd -r typecheck
pnpm.cmd exec vitest run packages/core/src/crypto.test.ts
node --experimental-vm-modules tests/e2e-relay/run.mjs
node --experimental-vm-modules tests/e2e-relay/local.mjs --live
node --experimental-vm-modules tests/e2e-relay/qr-run.mjs
```

Fresh workspace typecheck **FAIL** in `apps/relay/src/relay.test.ts`: line 320 TS6059 imports web source outside relay rootDir; line 321 TS6142 imports QrCode.tsx without JSX configuration. Other four packages completed typechecking. Crypto regression **13 PASS**. These failures were reported, not repaired in this read-only-source task.

Original manual runner: 9 PASS within its asserted scope, with review limits above. Corrected QR runner: **11 PASS, 1 BLOCKED**. Protocol runner: **10 PASS**. These overlapping runs are not additive independent product coverage. Source hashes: **105 unchanged** in configured roots; temporary data deleted. No whole-repository invariance claim, deployment, push, merge or continuous monitor was made. Prior and superseded evidence remain distinguishable.

Manual review covered current hub/architecture policy, fresh source changes, test predicates, sanitized captures, native-client versus UI boundaries and actual emitted results. Required follow-up: fix relay test configuration separately, independently decode the generated QR, exercise actual desktop UI, and validate storage fallback and relay admission behavior. This report does not authorize or implement those fixes.
