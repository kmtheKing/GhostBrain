# Task 02 — Desktop shell and navigation

Date: 2026-10-26. Branch: `feat/ghostbrain-2-design-baseline`.

## Completed

The Electron renderer now has a 240px expanded / 64px collapsed workspace sidebar with Assistant, My Knowledge, Recent Activity, Connected Devices and Settings destinations. Assistant stays mounted while destinations switch, so the active chat state is preserved. My Knowledge reuses the existing folder/index controls; Connected Devices reads the existing paired-device state; Settings opens the existing settings dialog; Recent Activity reads saved chat rows through the existing preload IPC and truthfully states that file-activity history is unavailable.

The shell adds a compact workspace toolbar, optional 360px source context panel, and a minimal status footer. Ctrl+B toggles the sidebar except while typing in an input, textarea or contenteditable. Sidebar navigation supports arrow, Home and End keys; collapsed items expose tooltips. The context panel returns focus to its trigger when dismissed. Existing native minimize, maximize, restore and close-to-tray IPC handlers remain in use.

## Files changed

Created: `apps/desktop/src/renderer/src/components/NavigationSidebar.tsx`, `ContextPanel.tsx`, `RecentActivity.tsx`, and `shell.css`.

Updated: `apps/desktop/src/renderer/src/App.tsx`, `components/LeftSidebar.tsx`, `components/StatusBar.tsx`, and `components/TitleBar.tsx`. No main, preload, worker, database, relay, inference, or IPC contract was changed.

## Verification

The isolated native Electron run used the real built CJS preload, real unmodified IPC registration, a temporary SQLite database under a test profile, and the actual Electron window APIs. It persisted a message through `window.ghostbrain.saveChatMessage`, read it back from SQLite, and displayed it in Recent Activity. The temporary database passed SQLite `integrity_check`.

All 34 checks in `outputs/02-shell-checks.json` passed:

- preload bridge available; context isolation and Node integration settings preserved exactly as current source (`sandbox:false`, `contextIsolation:true`, `nodeIntegration:false`);
- Assistant, Knowledge, Activity, Devices and Settings navigation;
- real database-backed activity display;
- sidebar expanded/collapsed widths, arrow navigation and collapsed tooltip;
- Ctrl+B toggle and input-field guard;
- context panel open/dismiss/focus return;
- no horizontal overflow at 1280×720, 1366×768, 1920×1080, 800×600, 125% zoom and 150% zoom;
- context panel fit at narrow width;
- native minimize, maximize, restore and close/hide behavior;
- no CPU/RAM diagnostics in primary sidebar/status footer.

The desktop typecheck passed and the isolated Electron production build passed (1,950 modules; CJS preload, main, worker and renderer). Screenshots are in `docs/implementation/screenshots/` and raw logs/checks are in `docs/implementation/logs/`.

## Manual review and remaining limits

Screenshots cover all requested desktop sizes, zoom levels, collapsed navigation and the context panel. Screen-reader announcements and OS-specific title-bar behavior still need manual review on macOS/Linux. The current Electron source already had `sandbox:false`; this task preserved it as required and did not broaden renderer access. Relay pairing, plaintext sync, SQLCipher, licensing, learned embeddings and other Task 00 backend gaps remain unchanged. No production app restart, user database migration, commit, push, release or deployment was performed.

## Acceptance

Task 02 acceptance criteria are met for the implemented shell and tested paths. The existing backend security gaps recorded in Task 00 remain release blockers and are not represented as fixed by this shell work.
