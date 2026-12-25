# Windows updater startup repair

**Date** 2026-11-09 (Asia/Calcutta)  
**Branch** `codex/windows-updater-startup`

## Stage and change

The installed and previously built Windows archives contained an ESM named import for `autoUpdater`. Electron 35.7.5 with Node 22.16.0 rejected that import before the app initialized. The same runtime loaded the CommonJS default export and found the updater getter.

- The two-line source change in `apps/desktop/src/main/index.ts` loads the default export and obtains `autoUpdater` from it. The rest of the main entry was preserved against a pre-edit backup.
- Reused `electron-updater` 6.8.11, the existing updater feed and IPC handlers, Electron Vite, the Windows NSIS build script, and the built-in `--smoke-test` mode. No new dependencies or public interfaces.
- This report and the Markdown and HTML Project Hub views record the checkpoint.

## Verification

| Check | Observed result |
| --- | --- |
| Desktop typecheck | Passed both TypeScript projects. |
| Existing Vitest suite | Passed 98/98 tests across 19 files with cached Electron and execution outside the sandbox for Windows junctions and loopback sockets. The initial run stopped three suites during import because the development Electron binary was absent. A cached-runtime retry within the sandbox passed 94/98 tests and hit four junction or loopback failures. |
| Windows packaging | `package:win` passed with cached Electron and NSIS tools and `--publish never`. The first attempt failed to reach GitHub for Electron. A retry built the app archive but the sandbox blocked `makensis.exe`. The final build ran outside the sandbox and emitted the unsigned NSIS installer, block map, and `latest.yml`. |
| Packaged import | The locally rebuilt `app.asar` contained the default import, property destructuring, and packaged `electron-updater` 6.8.11. |
| Installer integrity | The 526,113,448-byte installer matched the size and both SHA-512 fields in `latest.yml`. |
| Packaged window | The final unpacked build rendered the visible GhostBrain window with a functional preload bridge. The loopback server saw the updater request and relay upgrade. The updater read the generated manifest and reported that the running and feed versions matched at `0.0.1`. The window closed with exit code 0. |
| Packaged smoke mode | A second disposable profile logged `SMOKE TEST SUCCESS` after SQLite and worker startup and exited with code 0. |
| Project Hub | The sync helper emitted a literal `$escaped` placeholder in the HTML. Replaced it in the generated view with JSON-escaped Markdown and verified that the view's script receives the exact Markdown and includes all four report links. |

The automated Windows window check used DevTools Protocol against the packaged renderer. The launch and smoke checks each used their own profile, SQLite database, empty models directory, and loopback endpoints. The existing Windows installation and user data were outside the test.

The local artifact is `apps/desktop/dist/windows-updater-startup/GhostBrain Setup 0.0.1.exe`. The separate output directory distinguishes it from the previous installer with the same version. Its SHA-512 in Base64 is `hg/xIakhkf2nDxikQdRUONOcpnsQ1mb7wWs+SIvLTJ20VV1yGm1VWBNCy6acYbq8nIGMFDj4W5BEJqtmRLSOrw==`.

## Gaps and acceptance

- The packaged SQLite connection reported a native `sqlite-vec` load failure and entered its existing fallback. The packaged Windows vector DLL had the same SHA-256 as the previous local package. The renderer logged a CSP rejection for its external font stylesheet and Chromium logged GPU command-buffer errors during window shutdown. SQLite, the worker, and the renderer initialized and the application exited cleanly.
- Live OTA download and installation, a public release, and an in-place upgrade of the existing Windows install are outside this checkpoint.
- Local Windows startup and packaging acceptance passed. Release status is governed by the separate release gates.
