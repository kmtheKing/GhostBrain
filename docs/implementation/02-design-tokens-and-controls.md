# UI/UX completion — Phase 2: design tokens and shared controls

Date: 2026-10-26. Branch: `feat/ghostbrain-2-design-baseline`.

**Phase 2 complete. Phase 3 not started. Product release remains NO-GO.** This is the second phase of the new completion assignment, not a replacement for the historical Task 02 desktop-shell report.

## Scope and implementation

Read root AGENTS.md, the Phase 1 UX_V2_GAP_REPORT, historical design-system report and the existing shared implementations. Phase 1 discovery acceptance was met; release acceptance was not. The separately named master specification is still absent. The supplied reference package and permanent engineering policy govern this bounded visual change. Applied the design-system skill's primitive → semantic → component token approach.

Reused the shared React controls in `apps/web/src/ui`, already imported by desktop. No duplicate component library, dependencies, backend services, mock APIs, schema changes, protocol changes or user-data writes were introduced.

Application files modified:

- `apps/web/src/ui/tokens.css`: reference dark palette (#090B10, #141820, #1C222C, #F2F5FA, #A8B3C3), restrained red identity and #11C5E8 action color. Compatible existing token names remain available. Added explicit primitive/semantic/component layers, subtle card separators separate from accessible control borders, light equivalents, 4px spacing scale, 8/12/16px radii, typography/line-height tokens, 160/220ms durations. Controls have 44px minimum heights, wrapped labels/tabs, resizable textareas, active/busy styling and forced-color switch fallback. Existing reduced-motion behavior remains supported.
- `apps/web/src/ui/Fields.tsx`: preserve caller-provided aria-describedby IDs alongside hint/error descriptions; Select preserves caller className. Native inputs, labels, validation and public props remain intact.
- `apps/web/src/ui/Navigation.tsx`: Tooltip preserves a child's existing accessible description while adding/removing tooltip description. Existing keyboard/menu/tab behavior retained.

Reused unchanged: Brand, Button/IconButton, Input/Textarea/Select/Switch implementations, Tabs/Tooltip/DropdownMenu, native Dialog/Drawer, Toast/Alert, Badge/StatusIndicator, Progress and EmptyState. System sans-serif and monospace font stacks remain offline; no font download added. Settings' separate legacy dialog is not replaced in this phase.

Official `assets/logo.png` and `assets/ghostbrain-horizontal-lockup.png` remain byte-identical to the audit baseline. Existing Brand imports use those originals. Their black canvas remains in light mode, preserving artwork instead of recoloring it. Natural/rendered aspect ratios passed browser checks.

## Verification actually executed

Build environment: `NODE_OPTIONS=--max-old-space-size=192 --max-semi-space-size=4`. Repository commands:

| Command/check | Actual result |
|---|---|
| `pnpm.cmd -r typecheck` | PASS, all five packages |
| `pnpm.cmd --filter @ghostbrain/web build --outDir C:/Users/kamal/Documents/Codex/2026-10-25/c-users-kamal-gemini-config-skills/work/ux-v2-phase02/web-dist` | PASS, TypeScript and Vite production bundle |
| `pnpm.cmd --filter @ghostbrain/desktop exec electron-vite build --outDir C:/Users/kamal/Documents/Codex/2026-10-25/c-users-kamal-gemini-config-skills/work/ux-v2-phase02/desktop-out` | PASS, main/worker/preload/renderer build |
| Isolated Electron `verify-controls.cjs` against production-built gallery | PASS, 42 assertions plus one diagnostic entry; exit 0 |
| 125 baseline application/asset SHA-256 comparisons | Only the three intended shared UI files differ; remaining 122 unchanged |
| Official asset SHA-256 and rendered aspect ratios | PASS |

The runner uses the installed Electron executable with `Start-Process -WindowStyle Hidden`, durable redirected stdout/stderr and WaitForExit. It serves the actual built gallery over loopback and sends native keyboard events. Disposable profile only; external requests blocked; no production preload/backend/identity/profile loaded. The preexisting gallery explicitly labels its controls and progress values as specimens. These are component tests, not simulated inference or device authorization tests.

Assertions cover both themes, visible keyboard focus, Space activation, forward/reverse dialog containment and focus restoration, disabled/loading states, labels/errors, switch keyboard interaction, tab navigation/disabled skipping, menu focus/Escape restoration, tooltip keyboard/Escape, Drawer modal semantics, toast dismissal, official logos and absence of Node globals. Gallery overflow checks pass at requested 320/390/800/1280 window widths in both themes, and at 125% Chromium zoom. Native Windows scaling means requested window width differs from CSS viewport width; this is not a claim of exact physical-phone viewport coverage. Reduced-motion emulation disables transitions.

Measured contrast against shared surface:

| Pair | Dark | Light |
|---|---:|---:|
| Primary text | 16.27:1 | 17.31:1 |
| Supporting text | 8.38:1 | 7.15:1 |
| Action text on action background | 8.08:1 | 6.11:1 |
| Focus color | 8.61:1 | 6.11:1 |
| Input/control boundary | 3.69:1 | 3.87:1 |

Success/warning/error text also passes 4.5:1. Decorative card separators intentionally use subtler colors; they are not input boundaries. This is targeted component contrast verification, not full WCAG certification or screen-reader testing.

### Failed attempts retained

The first sandboxed Electron launch exited -2147483645 without useful stderr; the isolated test ran outside that sandbox. Two focus assertions rejected a correctly visible solid ring because Windows pixel scaling returned 2.4px instead of the specified 3px. The final assertion checks focus-visible, solid outline and at least 2px computed width. A keyDown/keyUp Return event did not activate the button in the harness; native Space activation was used and passed. Earlier result files are retained as attempt1/2/3; no application workaround was made for these driver/assertion issues.

No lint script exists. Existing unit suite was not rerun for these visual/accessibility-description edits; Phase 1's 70-test result is historical, not a fresh Phase 2 claim. Backend real-I/O tests were not rerun because backend files and interfaces are unchanged. Their known failures remain open.

## Visual evidence

Before screenshots use the prior independently built unchanged gallery; after screenshots use this phase's new production bundle. Reviewed dark/light desktop specimens, visible keyboard focus and narrow light layout. These show component-level changes, not completed application-screen redesigns.

| Baseline | Updated |
|---|---|
| [Dark before](screenshots/ux-v2-phase02/before-dark.png) | [Dark after](screenshots/ux-v2-phase02/02-components-dark.png) |
| [Light before](screenshots/ux-v2-phase02/before-light.png) | [Light after](screenshots/ux-v2-phase02/02-components-light.png) |

Additional screenshots include focus/tooltip, drawer, narrow dark/light and 125% zoom. Some focus captures are scrolled to the focused control; they are not full-page captures. Workspace deliverable copies use `screenshots/` directly; repository copies use `screenshots/ux-v2-phase02/`.

## Documentation, limits and acceptance

Created this report, `logs/ux-v2-phase02/` and `screenshots/ux-v2-phase02/` under docs/implementation. Updated UX_V2_GAP_REPORT.md and PROJECT_HUB.md/PROJECT_HUB.html with a Phase 2 checkpoint. Test runner preserved under logs for reproducibility; build outputs remain isolated in the Codex workspace. No automatic commit, push or release.

Phase acceptance **met**: official assets preserved, shared themes/tokens refined, existing controls reused, targeted keyboard/contrast/responsive/reduced-motion checks pass, both frontend builds pass, backend source unchanged. No new application functionality claimed.

Remaining limitations: legacy per-screen styles and raw technical presentation require later phases; shared tokens can affect those screens but this phase does not certify every route. Screen-reader and physical touch/high-contrast OS checks remain manual. The forced-colors fallback is implemented but not runtime-tested. Three accessible-description preservation edits are typechecked; existing label/error and tooltip behavior was exercised, but a caller with multiple custom description IDs was not separately rendered.

Prior release blockers remain: plaintext sync, hardlink ingestion authorization, unkeyed database, browser pairing mismatch, fabricated licensing/runtime state, unsuccessful verified model loading and absent installer packaging. None was weakened, fixed or declared safe by this visual work. Shared primitives' focus results do not resolve the separate legacy Settings focus failure.

Stop here. Phase 3 desktop shell/assistant requires a separate continuation and its own runtime evidence.

