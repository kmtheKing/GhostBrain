# Task 01 — GhostBrain design system
Date: 2026-10-26. Branch: feat/ghostbrain-2-design-baseline. Task 00 reports are the baseline. User explicitly requested Task 02; no Task 02 source edits occurred before this checkpoint.

## Completed stage
Added a shared React/Tailwind-compatible visual foundation without backend changes or new dependencies. Semantic dark/light tokens cover background, surface, text, border, action/inverse, brand, success/warning/error, spacing, radii, typography and motion. Cyan indicates actions; the unchanged logo retains its red accent. System sans-serif and monospace stacks require no network font downloads.
The official square G appears in desktop/web headers. The original horizontal lockup appears in the web footer and component gallery. Image files are imported through Vite with no geometry, filter, recoloring or source-file changes. Their original black canvas is preserved in light mode instead of altering the artwork.

## Files
Created apps/web/src/ui/{tokens.css,Button.tsx,Fields.tsx,Feedback.tsx,Navigation.tsx,Overlays.tsx,Brand.tsx,index.ts}; apps/web/design-system.html and src/design-system.tsx.
Updated apps/web/src/App.tsx, index.css, components/{landing/LandingPage.tsx,landing/ConnectModal.tsx,demo/DemoSandbox.tsx,remote/MobileRemote.tsx}, vite.config.ts; apps/desktop/src/renderer/src/{App.tsx,index.css,components/TitleBar.tsx,components/MainSearchArea.tsx}; apps/desktop/tsconfig.web.json.
Documentation: this report and PROJECT_HUB.md/html; test logs/evidence accompany it. Existing user backend modifications remain untouched.

## Reused services and component contract
Reused React 19, Tailwind 4, Vite asset handling, existing app state/event handlers, desktop theme toggle and native IPC window controls. No shadcn/Radix or replacement framework installed.
The shared source lives in apps/web/src/ui and is imported by desktop rather than copied. Desktop TS include covers that source. A package extraction is deferred to avoid unnecessary dependency/lockfile changes.
- Button/IconButton: native button types, disabled/loading, inverse primary and destructive treatments, required icon label.
- Input/Textarea/Select: native controls, stable labels, descriptions/errors and invalid state.
- Switch: native checkbox with switch semantics and Space interaction.
- Tabs: roving focus, Arrow/Home/End and disabled-tab skipping.
- Badge/StatusIndicator: visible text as well as semantic color.
- Tooltip: keyboard/mouse disclosure, Escape dismissal, viewport-constrained positioning.
- DropdownMenu: native buttons, menu semantics, arrows/Home/End, Escape/outside dismissal and trigger focus return.
- Dialog/Drawer: native modal dialog, labelled title/description, Escape, native focus containment/restoration; drawer uses the same primitive.
- Toast/Alert: live-region semantics, explicit toast dismissal.
- Progress: labelled native determinate/indeterminate progress; EmptyState: explanatory text and optional real callback.

## Themes and usage
Import ui/tokens.css once via application index.css. Set document.documentElement.dataset.theme to dark/light; desktop keeps its existing .dark class behavior. Apply gb-ui to the UI root. Components consume semantic CSS variables rather than literal theme values. Existing web amber/dark-only text has been mapped to semantic tokens; desktop's model notice contrast was corrected. Legacy desktop screens retain most existing Tailwind classes; this stage establishes foundations, not a complete screen redesign.
The design-system.html entry is an explicit visual specimen page. It does not connect to devices or imply successful inference/downloads. Existing app handlers and unsupported backend controls were not rewritten.

## Executed checks and actual results
- Five package typechecks PASS on final sequential run. A concurrent run exhausted Node memory; a sandboxed retry could not write tsbuildinfo. Serial authorized execution passed. These failed attempts are not hidden.
- Web and desktop isolated production builds PASS. Production dist/out not replaced; app not restarted.
- 22 real Chromium component checks PASS in an isolated Electron window: desktop theme, no Node in test web content, logo aspect ratios, both-theme contrast, labels/error, disabled/loading, Space switch, arrow tabs, disabled tab skip, menu focus/Escape, tooltip focus/Escape, dialog modal/focus containment/Escape, drawer, toast dismissal, visible focus, 390px overflow.
- Native keyboard testing required a visible isolated window; hidden-window focus failures and the corrected key/three-digit-color test parsing are retained in work logs. Tooltip positioning was corrected after visual inspection.
- Normal text/action semantic contrast exceeds 4.5:1 in both themes; measured focus/control border pairs exceed 3:1. This is a token-pair check, not certification of every legacy screen.
- Official PNG SHA256 values match built asset bytes: G B2FCE52172A0E7B9C940722F0F702B49811C84FF77CC14AF803D1FBEFF877C3B; lockup CC68AA63AF9BA09FE9D945A60877D4783ED1ACE23CAFB7376B5FB7365D5ED1B9. Rendered ratios: 1:1 and 1024:409.
- Lint attempted: pnpm run lint fails ERR_PNPM_NO_SCRIPT. No lint configuration/dependency exists; no lint pass claimed.
- Task 00 existing 70/70 tests remain the recorded backend baseline; backend unchanged in this stage.

## Evidence and manual checks
Screenshots: 01-before-web.png, 01-after-web-dark.png, 01-after-web-light.png; desktop before/after dark/light; component gallery dark/light/mobile; drawer and keyboard focus. JSON: 01-component-checks.json. Renderer-only desktop previews truthfully show missing native bridge: they are not app startup/preload evidence. No mocked backend was supplied.
Manual follow-up: screen-reader announcement behavior, macOS/Linux native dialog differences, all legacy screen contrast and persisted/system-theme preference. Current themes are session-local; no persistence claim.

## Risks, gaps and acceptance
Foundation acceptance met: unchanged official assets, semantic tokens, both themes reviewed, accessible representative states, no backend interface changes, valid builds, documentation and visual evidence. Lint remains an explicit infrastructure gap. Gallery coverage is not whole-application accessibility certification.
Task 00 security/pairing/SQLCipher/licensing gaps remain unresolved. No new status fabrication, dependency, migration, commit, push or deployment. Do not treat the gallery as production readiness.

