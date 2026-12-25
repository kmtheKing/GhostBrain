# Task 08 — Mobile web companion

Date: 2026-10-26. Branch: `feat/ghostbrain-2-design-baseline`.

## Stage completed

Refined the existing mobile remote into a responsive client shell with Chat, Knowledge, Devices, and More navigation. Chat remains backed by the authenticated desktop relay client, including shared timeline, streaming state, citations, reconnect, clear-history, and actionable errors. Knowledge only displays citations returned by the authorized desktop; it cannot browse arbitrary paths. Devices reports the real relay-client state, and More provides explicit disconnect/forget pairing.

Added a PWA manifest, mobile viewport metadata, theme color, and the official GhostBrain logo asset. No second inference backend, filesystem API, or alternate networking path was introduced.

## Files modified/created

- `apps/web/src/components/remote/MobileRemote.tsx`
- `apps/web/index.html`
- `apps/web/public/manifest.webmanifest`
- `apps/web/public/assets/logo.png` (official asset copy)

## Existing services reused

`BrowserRelayClient` and `useRelayClient` continue to own pairing, Ed25519/X25519/AES-GCM session establishment, authenticated requests, streaming timeline updates, reconnect, expiration, and forget-pairing behavior. Sensitive document contents are not added to cache or local storage.

## Verification

- `pnpm.cmd --filter @ghostbrain/web typecheck` — passed.
- `pnpm.cmd --filter @ghostbrain/web build` — passed (1,949 modules).

No live phone/relay test was claimed in this environment. Pairing, revoked-device denial, relay outage, reconnect, keyboard behavior, and PWA installation require an approved live desktop + phone/relay setup. Existing relay-client validation already requires secure `wss://` for HTTPS pages and rejects malformed or expired sessions.

## Acceptance / remaining gaps

Branding, responsive navigation, authenticated desktop inference path, real loading/error/disconnection states, citation-only knowledge view, and safe PWA shell are implemented. QR camera pairing, independent source search, and endpoint/certificate discovery remain unavailable through the current web/desktop contract and are intentionally not simulated.
