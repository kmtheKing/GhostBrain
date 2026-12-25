# Task 10 — Known limitations

Date: 2026-10-26. Current source, not earlier milestone claims, governs this list.

## Security and storage

- Plaintext `SYNC_INIT` sends timeline and telemetry over the relay before/alongside AES-GCM data. Encrypting a second copy does not protect the first.
- Safe direct file reads reject outside roots, junctions and hardlinks, but indexing ingests hardlinked outside content. No outside user file was read in QA; an isolated sentinel proved the leak.
- SQLite is currently unencrypted. The presence of a SQLCipher-capable dependency does not establish encrypted storage, and the worker uses a different SQLite driver.
- Electron has context isolation enabled and Node integration disabled, but `sandbox:false` remains. External URL opening and IPC sender validation require further review; this task did not broaden permissions.
- Browser identity material persists in browser storage. XSS/browser-storage threat review, session lifetime policy, certificate trust, deployed WSS, relay authorization and rate limiting were not fully validated.
- Exported logs omit invitation secrets and private identity material. Isolated QA profiles remain on D: and are not part of report exports. No assertion that all existing production logs are free of secrets is made.

## AI and knowledge

- The installed GGUF failed real load because of native allocation errors under low commit-memory headroom; successful live inference is not certified in Task 10.
- Retrieval currently uses a local hash-derived vector representation, not proven learned semantic embeddings. Database metadata and displayed embedding names/dimensions are inconsistent with the 256-dimension worker storage; do not advertise learned semantic capabilities based on those labels.
- Direct query streaming/citation reads and physical watcher modification/add/delete pass in isolated search-only mode. Full model-backed journeys, cancellation, long outputs, source page/line navigation and missing-source UI recovery need additional coverage.
- Knowledge Add File, secure Electron file-drop path handling, source exclusions and file-level browsing remain incomplete. `File.path` is used by the drop surface but secure `webUtils.getPathForFile` support was not established.
- Index progress can remain at 100%/“Indexing” because generic watcher rescans do not emit the same completion shape as the initial add-folder operation.
- Large source-list and long-conversation performance were not certified; collections are not virtualized.

## Settings and onboarding

- Dark/light selection now survives renderer reload; System theme and broader accessibility preferences are not implemented. No native process-relaunch claim was made for all settings.
- Startup, tray preferences, notifications, retrieval preset mappings, exclusions and watcher timing are not fully exposed as persisted UI settings. Search presets are not equivalent to arbitrary vector/keyword percentage weights.
- Onboarding progress/completion persists, but it skips based on configured folders or model catalog entries; a catalog entry does not prove a model can load. Installer success/error objects, insufficient space, interruption recovery and prerequisite readiness require further tests.
- Existing custom-model selection persists a path, but automatic restoration of custom GGUF selection on process restart is not certified.
- License IPC is hardcoded active. Settings text saying “not verified” does not correct the backend entitlement contract.
- Some connected-device cards describe persisted `active` authorization as “Syncing”; stored authorization is not proof of a current live session. Last activity/permissions need authoritative lifecycle updates and revoke confirmation remains missing.

## Mobile and pairing

- Current Chrome pairing with real desktop service fails because browser/desktop proofs differ. The older Chromium bundled with Electron also rejected the required WebCrypto algorithm. No authentication bypass was added.
- Native isolated peers demonstrate expiry, consumed-code rejection, encrypted query, reconnect and revocation; that does not prove phone interoperability or Cloudflare deployment behavior.
- Authenticated mobile Chat/Knowledge/Devices and desktop-offline/reconnect journeys remain uncertified. Knowledge view shows citation metadata only; there is no independent authorized source browse/search/preview contract.
- PWA manifest and official logo load and `/?remote=1` now opens the companion. There is no service worker, offline shell or actual installation test. No sensitive-document caching was introduced. Icons lack separately verified 192/512 install assets.
- Widths 360, 390, 430 and 768 pass measured overflow/control-clipping checks for the unpaired screen. Physical mobile keyboard, safe-area behavior, connected long messages and tablet authenticated layouts remain manual checks.
- Some mobile header controls remain smaller than 44×44 px. Screen-reader behavior, full legacy contrast, focus order and reduced-motion behavior require broader accessibility QA.

## Marketing and release

- Required master UI/UX specification is absent from the authorized repository.
- No approved checkout, public installer URL, license-management destination or verified entitlement configuration is available. Buttons opening pairing must not stand in for purchases or sales contact.
- Landing-page `SAMPLE_QUERIES.timeMs`, claims of under-3-ms retrieval, competitor price ranges, “every single assertion” citations and camera QR promises remain unsupported. The Task 09 acceptance statement was overstated.
- No desktop installer pipeline or cross-platform packaged validation exists. Production bootstrap hardcodes the Windows D: profile, so a successful Vite bundle is not evidence of portable packaging.
- Production relay WSS deployment, LAN HTTPS/certificate trust, clean-machine install/uninstall, updater/signing and PWA install were not tested. Lighthouse/axe tooling is not configured in this repository; focused DOM/keyboard/contrast checks were executed instead.
- Existing unrelated uncommitted changes remain preserved. Nothing was committed, pushed, merged, deployed or released.

## Evidence caveats

The full existing suite passes 70 tests but retains inherited mocked transport/hardware cases. Task 10 added real-I/O checks instead of treating those mocks as security evidence. Initial test-server path, Windows-path, encryption-helper and key-event driver mistakes were corrected and archived. A screenshot capture failure was recorded separately from DOM layout measurements. A combined UI run was stopped after stalling under resource pressure; final desktop and Chrome checks ran separately. Native model failures remain failures, not successful test coverage.
