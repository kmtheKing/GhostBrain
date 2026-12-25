# GhostBrain relay and security QA — 2026-11-05

Branch: `codex/relay-security-qa`. Scope: reusable security tests and isolated synthetic execution; core application and production data unchanged. **Live website acceptance: NOT MET.** Protocol checks passed within the source-client scope below; this does not clear product release gates.

## Summary and verdicts

| Objective | Deployed web UI | Deployed relay with source clients |
| --- | --- | --- |
| Manual-code handshake | BLOCKED | PASS |
| Device revocation and reconnect lockout | BLOCKED | PASS |
| Local-model Q&A sync | BLOCKED | PASS |
| QR pairing URI | BLOCKED: not implemented in inspected desktop source | Not fabricated |
| Connected Devices visibility | BLOCKED: actual desktop UI not exercised | PASS for actual SQLite authorization record only |

The live URL `https://ghostbrain.kamalmoayed.workers.dev/remote` returned **HTTP 404** in the approved network probe (596.4879 ms). Chrome bootstrap also failed to produce its debugging endpoint within the harness deadline. Those are separate blockers; neither establishes a cryptographic handshake failure. Initial sandbox network failures are retained separately and are not evidence that the service is offline.

A fresh synthetic room on `wss://ghostbrain-relay.kamalmoayed.workers.dev` supported pairing, encrypted history hydration, real local GGUF answering, revocation, and explicit reauthentication rejection. `RelayClient` and `BrowserRelayClient` source bodies ran with real WebSockets, SQLite, PBKDF2/HMAC, X25519 and AES-GCM. Browser source ran in Node WebCrypto with memory-only storage; this is not the deployed browser bundle. Electron entrypoints and WorkerManager integration used explicit test adapters. A successful native authorization record does not prove that the desktop list rendered immediately.

## Final single-run latency samples

All intervals use the test host's monotonic clock; no cross-machine clock subtraction. Values below are individual observations, not statistical latency guarantees.

| Measurement | Milliseconds | Boundary |
| --- | ---: | --- |
| Host WebSocket connect | 5439.9364 | Start through observed connected state |
| WebSocket PING/PONG RTT | 145.1623 | Application keepalive round trip |
| Pairing | 1302.9058 | Code submission through client paired state |
| Query acceptance | 152.5969 | Submit through native message-received event; not model reasoning time |
| First host token | 732.3643 | Submit through host token event |
| Host completion | 738.1737 | Submit through host completion event |
| Client answer observed | 900.6391 | Submit through source-client state containing expected answer |
| Host completion to client observation | 162.4669 | Polling observation; not DOM or paint delay |
| Revocation to unpaired state | 154.7080 | Native revoke through source-client unpaired state |
| Browser rendering delay | Unmeasured/BLOCKED | No successfully running authenticated deployed UI |

## Security findings

The final capture observed **27 application-frame observations, including 18 DATA envelopes**. Recording both directions can observe the same transmission at more than one boundary; these counts are not unique network packet counts. The synthetic history sentinel was absent from captured plaintext frames, no outer plaintext `SYNC_INIT` was observed, and DATA frames contained ciphertext/IV/tag fields. Actual decrypted history hydration provides a positive control, preventing an empty-capture confidentiality pass. This is bounded application-frame observation, not a claim about every deployment, TLS intermediary or future payload.

The receiver explicitly rejected a replayed captured envelope. Modified counter/tag traffic was rejected, with nonce validation potentially preceding tag authentication; this is a tamper/nonce check, not an independently isolated AES-GCM tag test. Revocation delivered encrypted lockout, removed the client pairing and rejected reconnect using the original identity/pin. Persisted test output omits private keys and pairing codes; raw frame buffers remained in memory.

Source review confirms matching PBKDF2 (600,000 iterations, SHA-256) and transcript-bound HMAC in desktop/web pairing code (`apps/desktop/src/main/relay-client.ts:28`, `apps/web/src/lib/relay-client.ts:29`). Initial history is sent through `sendEncrypted` (`relay-client.ts:266`); receive counters and decryption checks protect application frames (`relay-client.ts:307`, web `relay-client.ts:511`). No plaintext history leak or replay bypass was reproduced in the final scoped run.

Remaining source-review concerns, not demonstrated exploits:

- Browser identity material is exported and saved in browser storage (`apps/web/src/lib/relay-client.ts:391`); same-origin script compromise could access it. No key exfiltration was attempted.
- Relay connection roles/fingerprints originate in URL parameters (`apps/relay/src/index.ts:58`). Endpoints authenticate application traffic, but connection-level admission, abuse limits and metadata exposure need a separate bounded assessment. No cross-user probing or load attack was performed.
- Desktop/browser warnings still describe old pairing-proof and initial-history defects. The passing current source-client protocol checks do not verify which application bundle is deployed at the failing `/remote` route.
- Native source tests supplied a synthetic identity and adapted Electron safeStorage; OS-keychain persistence and desktop process/IPC security were not tested.

## Feature gaps from inspected application source

| Capability | Desktop | Web companion |
| --- | --- | --- |
| Citation inspection | Source preview | Clickable metadata drawer; source contents unavailable |
| Knowledge management | Watched-folder management/index status | Received-citation filtering only; no folder browsing/full knowledge search/status |
| Device management | Authorization list and revoke | Own desktop connection, disconnect and forget pairing; no peer-device list |
| Response cancellation | Desktop capability requires its own validation | Explicitly unavailable remotely |
| QR/direct LAN pairing | No implemented trusted QR/LAN endpoint in inspected UI | Camera/QR and direct LAN unavailable |
| Model controls | Desktop model setup/catalog | Desktop-dependent; readiness not independently verified |

These are source-level parity findings, not observations of an authenticated live page. References: `ConnectedDevices.tsx:16`, `ConnectModal.tsx`, and `MobileRemote.tsx` under their desktop/web component directories.

## Files, reused services and dependencies

New scripts, sanitized results and runner documentation are under `tests/e2e-relay/`. `run.mjs` probes the live URL/browser bootstrap; `local.mjs --live` probes the deployed relay with source clients. The `local.mjs` name does not mean its `--live` run uses loopback transport. `result-sandbox-attempt.json`, `result.json`, `live-protocol-result.json` and local-attempt output distinguish attempts. The authoritative protocol result is `live-protocol-result.json`; earlier attempts are not additive product coverage.

Reused native RelayClient, BrowserRelayClient, project crypto, database schema, existing `scripts/qa/source-adapter.mjs`, real SQLite/WebSocket/native-model packages and installed Chrome/esbuild. Existing Qwen 0.5B GGUF weights were opened read-only; local inference produced the synthetic requested answer. No new packages/plugins, dependency/lockfile changes or downloads were needed. Core app source was not edited.

## Executed verification and manual checks

```powershell
pnpm.cmd -r typecheck
pnpm.cmd exec vitest run packages/core/src/crypto.test.ts
node tests/e2e-relay/run.mjs
node --experimental-vm-modules tests/e2e-relay/local.mjs --live
```

Typechecks passed all five packages; crypto regression passed 13 tests. The live website runner reports FAIL for HTTP and BLOCKED for UI journeys. The final source-client protocol run reports PASS for its ten checks. Network-restricted attempts were retried with approved network access. No successful Chrome/UI, QR or physical-phone test is claimed. Source-level review covered crypto contract, source adapters, parity and measurement boundaries; official [Playwright frame-observation documentation](https://playwright.dev/docs/api/class-websocket) and [Cloudflare WebSocket documentation](https://developers.cloudflare.com/durable-objects/best-practices/websockets/) were consulted.

Final protocol and website probes both reported **104 source-file hashes unchanged** across configured desktop/web/core/shared-type source roots, and temporary fixture directories deleted. This is not a whole-repository hash claim. Existing unrelated dirty changes remain preserved. No production identities/data, core source, release, deployment, push or merge was changed.

## Integration gaps, regressions/risks and acceptance

The failing live route, failed browser startup, absent QR implementation and lack of actual desktop/UI testing block full acceptance. Browser render delay and desktop-list display latency remain unmeasured. Native source-client/cloud-relay success cannot substitute for those checks. One sampled local-model request and limited synthetic frames do not establish reliability, general answer quality or a comprehensive security certification.

No application regression is attributed to this test-only change. Overall product acceptance remains **NOT MET / release NO-GO**. Required next work is to diagnose the live route/deployment and restore browser execution, then rerun actual manual pairing, visible device registration, authenticated DOM streaming and revoke/reconnect in the desktop/browser UI. This report does not implement those repairs or start continuous monitoring.
