# Latest rerun — 2026-11-05

The live companion now returns HTTP200. Fresh manual Chrome pairing, QR fragment auto-pairing, real CPU Q&A, explicit replay rejection and causal browser revocation passed in their scoped tests. See `REPORT_RERUN_2026-11-05_1507.md` and `qr-result.json`; this supersedes the historical HTTP404 descriptions below. Use `node --experimental-vm-modules tests/e2e-relay/qr-run.mjs` for the extended QR/IndexedDB/assistant-DOM/revocation checks. Independent QR matrix decoding/physical camera remains BLOCKED; a square matrix and working link are not a scan proof. Previous evidence and runner snapshots were archived before reruns under `runs/20261105-145852/`.

---
# Relay security QA

These tests leave application source and production data unchanged. Each run creates synthetic identities, a fresh relay room, temporary SQLite databases, and temporary browser/model paths. The small existing local GGUF is opened read-only. No dependencies were installed and no deployment was changed.

From the repository root, with existing desktop dependencies and Node 24:

```powershell
node --check tests/e2e-relay/run.mjs
node --check tests/e2e-relay/local.mjs
node --experimental-vm-modules tests/e2e-relay/run.mjs
node --experimental-vm-modules tests/e2e-relay/local.mjs --live
# Optional loopback transport; not live deployment evidence:
node --experimental-vm-modules tests/e2e-relay/local.mjs
```

Network-restricted environments need explicit authorized execution outside that restriction. The live protocol runner opens only its fresh synthetic room and sends one small local-LLM query, one duplicate captured encrypted frame, one modified own envelope, and a revoked-identity reconnect. It is not a load test or an unrestricted scanner.

`run.mjs` attempts the actual live `/remote` UI through an isolated headless Chrome/CDP profile and source-level desktop host. On this run the endpoint returned 404 and Chromium CDP bootstrap timed out. `result.json` preserves that blocked UI attempt; `result-sandbox-attempt.json` preserves the network-restricted attempt.

`local.mjs --live` tests the deployed Cloudflare WebSocket relay with the actual native RelayClient and browser client's source under Node WebCrypto, avoiding a claim that unavailable deployed UI works. Electron safeStorage and WorkerManager entrypoints are explicit test adapters. Existing `scripts/qa/source-adapter.mjs` supplies real CPU inference through an in-process transport adapter. This is not production Electron IPC, OS keychain, desktop device-list rendering or browser DOM certification.

`live-protocol-result.json` is the final authoritative protocol run. It contains aggregate frame metadata, timings, verdicts and preservation evidence; raw frames, OTPs and key material remain in memory and are discarded during cleanup. It overwrites this latest-result file on later runs; copy it to a dated evidence path first when retaining historical runs. `live-protocol-first-attempt.json` is superseded development evidence: its wire capture was empty and its apparent wire PASS was invalid. The final runner requires nonzero DATA coverage and records explicit receiver rejection for replay/tampering. `local-result.json` records a sandbox-blocked loopback attempt; it is not positive security evidence.

Latency measurements use one host monotonic clock. Client-state observation is polled every 10 ms and excludes browser rendering. `renderDelayMs` is null. These are single-run samples, not percentiles or exact cross-device render latency. `queryDecisionMs` measures client query send to native user-message event, not semantic model reasoning time. A nonce/counter mutation can fail nonce validation before GCM tag verification; the test is labeled accordingly.

The esbuild CommonJS bundle emits an `import.meta` warning for the browser default-config helper. Both relay URL and session are explicitly supplied, so this default helper is not used. This does not certify a production build.

Temporary fixture deletion and 104 source-file SHA256 comparisons are recorded. This is not a whole-repository Git fingerprint. The runners are functional QA tools, not a security sandbox for arbitrary native dependencies. Inspect report limitations before extending them.

