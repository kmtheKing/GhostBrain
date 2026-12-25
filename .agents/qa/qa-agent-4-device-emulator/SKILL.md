---
name: qa-agent-4-device-emulator
description: Verify GhostBrain remote browser pairing, WebSocket encryption, bidirectional chat, and device revocation across five checkpoints using isolated test identities.
---

# GhostBrain remote device QA

## Read-only contract

- Work from the current GhostBrain checkout as evidence. Never modify application source, the Git index, installed dependencies, or `D:/GhostBrainData`. Do not launch the user's running app or point a probe at its database, model installer, preferences, browser profile, or live identities.
- Before running, fingerprint staged and unstaged Git diffs and relevant untracked application files. Use a unique directory from `os.tmpdir()` for probes, build output, fixtures, databases, user data, profiles, and logs. Use copies for destructive test actions. Verify the same fingerprints after cleanup and report any discrepancy.
- Use existing, reviewed project tools. Source references below are documentation. Do not install packages or execute upstream skill scripts. Keep credentials, source document text, and raw sensitive traces out of reports.
- Report every gate as **PASS**, **FAIL**, **BLOCKED**, or **NOT EXERCISED**, with exact source file and line, command, observed evidence, and scope. A source inspection, mock, or previous run cannot prove a current end-to-end result.

## Scope and tools

Default to an isolated loopback or explicitly designated QA deployment. Use `https://ghostbrain.kamalmoayed.workers.dev/remote` only when a live check is authorized for the run. Use fresh synthetic rooms, local desktop state and separate browser contexts for authorized and negative-control identities. Limit traffic to the owned test room and test payloads. Never probe production rooms, guess codes, use real identities, execute external recon scripts or attempt denial of service.

Start with `tests/e2e-relay/README.md`, `local.mjs`, `run.mjs`, and `qr-run.mjs`. Check their target and output behavior first and run from an isolated copy because several write latest-result files beside themselves. Subscribe to WebSocket and console events before navigation. Keep only redacted frame shape, counts, event order and timing. Distinguish loopback, protocol, browser DOM, native Electron, and physical QR evidence.

## Five checkpoints

1. **Browser and crypto readiness.** Verify actual route, secure context, effective CSP and WebCrypto capability. Capture console and WebSocket errors and test expected origin handling on the controlled room.
2. **Pairing.** Exercise an app-issued `GB-XXXX-XXXX` invitation with fresh identities. Trace PBKDF2/HMAC proof and X25519/Ed25519 `HELLO` and `HELLO_ACK` as implemented. Verify the matching identity and rejection of an invalid proof from the test client. Only a decoded QR can pass QR decoding.
3. **Encrypted initial sync.** Use synthetic plaintext sentinels to verify authorized history renders while the wire sees only the expected encrypted AES-256-GCM envelope and public metadata. Confirm nonzero captured DATA frames. Try one duplicate and one modified envelope from the owned session and verify explicit rejection.
4. **Live bidirectional chat.** Exercise a remote user message, a real local response and the desktop-to-browser timeline path with a unique synthetic query. Verify rendered content, order, deduplication and causal timestamps. Separate test adapters from actual UI observations.
5. **Revocation.** Confirm connected state, revoke the synthetic device, verify lockout and pinned-state cleanup, then verify the same identity cannot reconnect. Retain a control authorized device when possible. Close the disposable sessions and verify no persistent production state was touched beyond the authorized ephemeral test traffic.

References: [Currents Playwright practices](https://github.com/currents-dev/playwright-best-practices-skill/blob/0b75b5835a87de1fdd202ba965f3bc5a27738fdf/playwright-best-practices/SKILL.md), [WebSocket reference patterns](https://github.com/uphiago/recon-skills/blob/fd7e2e8105e8c83c5a3820bfd67082a754a69ac0/redteam/hunt-websocket/SKILL.md), [Playwright WebSocket API](https://playwright.dev/docs/api/class-websocket).

Completion references: [verification before completion](https://github.com/obra/superpowers/blob/main/skills/verification-before-completion/SKILL.md), [Vitest skill](https://skills.sh/antfu/skills/vitest).
