# Task 07 — Device pairing and connection UX

Date: 2026-10-26. Branch: `feat/ghostbrain-2-design-baseline`.

## Stage completed

Updated the existing Devices & Connections settings surface to use real pairing-session data. The pairing view now presents the live short-lived invitation payload, OTP, expiry countdown, desktop identity fingerprint, actual authorized device records, connection type, permissions, last activity, and revoke action. The decorative QR-only presentation was removed; the UI does not claim a QR image exists when no QR renderer or endpoint metadata is exposed by the current bridge.

## Files modified

- `apps/desktop/src/renderer/src/components/SettingsModal.tsx`

## Existing services reused

`generatePairingSession`, `listPairedDevices`, `revokePairedDevice`, existing relay identity/fingerprint handling, pairing-session expiry, and the existing relay protocol were preserved. No cryptographic protocol, key exchange, authorization check, or database schema was changed.

## Verification

- Desktop typecheck passed.
- Isolated Electron production build passed (1,951 modules).
- Existing real relay protocol suite passed: `src/main/relay-pairing.test.ts` — 4/4 tests.

## Exact capability gaps

The backend currently returns a `ghostbrain://pair` payload containing the short-lived code and fingerprint, but does not expose an authorized LAN/Cloud+ endpoint, a QR bitmap/SVG renderer, certificate-trust state, or a renderer-visible pairing lifecycle event. Therefore the UI does not fabricate QR graphics, “pairing in progress,” success, or connection-health claims. Expiry is enforced by the existing backend session lookup and countdown; replay/revocation behavior remains in the relay implementation and tests. LAN reachability, relay outage, mobile scan, and reconnect require an approved live two-device setup and are not claimed as passed.

## Security posture

No credentials are logged or placed in analytics. The invitation is shown only while the real session is active, with explicit expiry. Revoke continues through the existing authenticated IPC path and relay revocation method. URL fragments are not treated as E2E security.

## Acceptance

Real-device overview, invitation, expiry, permissions, and revoke presentation are implemented without mock devices or protocol changes. Full QR scanning and LAN/Cloud+ connection-state acceptance is blocked by the documented backend contract gaps and requires backend support before it can be truthfully implemented.
