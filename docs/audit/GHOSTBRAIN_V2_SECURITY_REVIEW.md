# GhostBrain 2.0 security integration review

Date: 2026-10-26 (Asia/Calcutta). Branch: `feat/ghostbrain-2-design-baseline`. Commit: `49c8f1eb22027bf4a7ba23389b2813e1632da29b` plus the recorded dirty working tree. This audit certifies only the inspected snapshot, not that commit alone.

This is a bounded source and isolated integration review. It is not a penetration test, complete security audit, regulatory validation or deployed-service certification.

## Confirmed release blockers

| Finding | Priority | Fresh observation | Boundary / corrective gate |
|---|---|---|---|
| R01 plaintext sync | P0 | Captured a plaintext SYNC_INIT with synthetic timeline; host also sends encrypted copy | relay-client.ts sendSyncInit lines258–300. All application history must be ciphertext on first connect and reconnect. Browser rejecting plaintext does not undo disclosure to transport. |
| R02 hardlink ingestion | P0 | Outside synthetic sentinel enters one retrievable vector row; direct safeReadFile denies same link | rag-worker.js indexFolder line272 reads through translator without equivalent authorized-source gate. Review prior index remediation separately; do not delete original files. |
| R03 unencrypted SQLite | P0 | Fresh on-disk header is SQLite format3; main uses no key, worker plain driver | At-rest protection requirement unmet. Baseline already recorded it; not attributed to UI work. Separate key/migration/backup/restore design mandatory before changes. |
| R04 browser auth | P1 | Chrome fresh valid invitation rejected | Desktop pairingHmac derives PBKDF2/600000, browser raw-code HMAC. Fix existing contract without relaxing identity/auth checks. |
| R05 license gate | P1 | Fresh actual IPC returns active PERSONAL without stored license/verifier | Trusted entitlement checks absent; cannot establish authorized Cloud+ product modes. |
| R06/R08 false states/claims | P1 | Host sync fabricates GPU/model/online; actual marketing says Zero Cloud Leaks | These conflict with actual storage/transport/runtime. UI claims must be bounded by implemented behavior. |

## Controls that passed bounded negative tests

- Current preload exposes named methods. Actual renderer has no window.require or process; contextIsolation true, nodeIntegration false.
- Direct unauthorized file reads, junction escape and hardlink reads denied. This does NOT cover ingestion (R02).
- Real native invitation expiry, second-identity replay rejection, identity persistence, known-identity reconnect and revoked-identity denial pass over loopback sockets.
- Real encrypted native QUERY produces a physical persisted response. Not proof that all transport messages are confidential (R01).
- Actual Chrome unauthenticated companion has no enabled query composer; source guards encrypted sends and requires pinned identity/counters.

## Remaining security limitations

`sandbox:false`, permissive external URL handling and no comprehensive IPC sender/frame authorization checks require a separately scoped review. Production CSP/bootstrap not exercised because that process targets live data. Browser private signing JWK is in same-origin localStorage; marketing and companion share an origin and Google font requests are configured. Script/XSS exposure and content-security policy need validation. This is a risk finding, not a claimed exploit.

No LAN HTTPS listener/certificate workflow or approved deployed Cloudflare WSS test environment was established. Local courier has no TLS and is intentionally only a disposable test adapter. No private user documents or live identities were tested. No secret values or pairing payloads are exported; audit screenshots show synthetic fixture paths only. Application logs can include file paths/diagnostic errors, and a complete production log-redaction review remains NOT VERIFIED.

No sensitive-content service worker cache exists in tested shell (zero registrations). That alone is not an authenticated cache-policy proof or PWA certification. User history remains authoritative on desktop but plaintext sync violates the intended boundary. No scheme/key/SQLCipher changes were made to hide failures.

See requirements G, H, J, K and R01–R06/R17/R19/R25 for exact affected paths, severity and retest requirements.
