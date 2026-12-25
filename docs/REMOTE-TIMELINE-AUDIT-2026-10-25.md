# Remote timeline audit — October 25, 2026

The requested behavior is one continuous desktop-authoritative chat timeline mirrored live to paired browsers. The internal project hub's “Sub-Agent 4 (Live Web Relay Pairing & Bidirectional Timeline Sync)” entry specifies SQLite history hydration plus real telemetry through `SYNC_INIT`, with all new messages synchronized bidirectionally. Its deferred adaptive-viewport item concerns presentation/layout, not permission to show a different conversation. The core engine specification §8.2 / Phase 2 Chapter 2.2 requires a real authenticated encrypted desktop-to-browser tunnel and a dashboard reusing the desktop chat behavior.

Expected behavior:

1. Validate the current desktop pairing code and real cryptographic identity; show connected only after authenticated handshake.
2. Load the same active conversation's non-archived SQLite messages, preserving message IDs, ordering, content, thoughts, citations and timestamps.
3. Mirror new user messages, streamed assistant tokens, completed messages and clear/archive operations in both directions. Reconnect must restore the authoritative history without duplicates or loss.
4. Report actual desktop model/RAM/connection measurements. Keep document content and history encrypted across the relay.

Observed implementation gaps:

- `apps/web/src/components/landing/ConnectModal.tsx`: `handleAuthorize` uses timers to declare pairing success and writes a fabricated localStorage token. It does not verify the desktop code. Its input formatter strips/truncates a pasted `GB-XXXX-XXXX` code incorrectly. QR mode contains an explicit simulated scan.
- `apps/web/src/hooks/useRelayClient.ts`: HELLO uses random placeholder `eph_`, `sig_`, and `id_` strings instead of real signed keys. DATA payloads hex-encode JSON with fixed IV/tag values; incoming data is hex-decoded instead of AES-GCM decrypted. Desktop cryptography cannot interoperate with this.
- The browser marks connected on any HELLO_ACK without authenticating/pinning the desktop identity. A localStorage token is treated as paired state before a real desktop session exists.
- Desktop `sendSyncInit` reads real non-archived SQLite chat rows, and `chat:save-message`/`chat:clear-history` call peer broadcasts. However, initial history and duplicate MESSAGE_SYNC updates are sent as plaintext relay payloads despite the ciphertext-only design. The browser handles different plaintext and encrypted-shaped paths inconsistently.
- Browser-created `usr_`/`ast_` IDs differ from desktop-authoritative message IDs; completion appends a separate assistant entry instead of consistently upserting the same streamed message. Hydration/upserts are incomplete, enabling duplicates, divergent order, and stale content. Stream callbacks/reconnect effects also depend on mutable thought state.
- Desktop handshake accepts `session || cleanCode.length >= 8`: a matching, unexpired pairing session is not mandatory. Key pinning after restart also accepts zero-filled placeholder public keys. Pairing authentication must be repaired before private history is enabled remotely.
- The latest local source has a timeline hook, but the checked-in/generated web dist contains older static remote behavior. The screenshot's unrelated agreement response is found in that bundle. A source rebuild/deployment is required after functional repairs; rebuilding alone will not fix the underlying protocol.

This was a document/source/bundle audit. No successful remote connection or deployed-browser test is claimed. No application code or running service was changed. The earlier desktop-only verification did not cover this remote path and explicitly recorded the disconnected relay.

Repair order: real cryptographic pairing and exact OTP validation; ciphertext-only initial/live sync; shared authoritative message IDs/conversation scope and idempotent upserts; bidirectional streaming/clear/reconnect; real telemetry; rebuild and real two-client UI tests against the desktop SQLite database. Do not accept a green badge or localStorage token as proof.

Bundle evidence:

```json
[
  {
    "file": "index-CQl6G2a5.js",
    "matches": {
      "Based on your indexed desktop files": true,
      "indemnification": true,
      "Llama 3.2 3B": true,
      "18 ms (relay)": false,
      "SYNC_INIT": false,
      "MESSAGE_SYNC": false
    }
  }
]
```
