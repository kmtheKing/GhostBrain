# GhostBrain 2.0 visual consistency audit

Date: 2026-10-26 (Asia/Calcutta). Branch: `feat/ghostbrain-2-design-baseline`. Commit: `49c8f1eb22027bf4a7ba23389b2813e1632da29b` plus the recorded dirty working tree. This audit certifies only the inspected snapshot, not that commit alone.

## Method and reasoned score

Reviewed actual current Electron/Chrome captures against supplied `assets/e144534b-089e-484b-8e62-5cf340658caa.png`, plus official G/lockup. No mock connected state was injected. Numeric ratings below are explicitly subjective design assessment of available captures (0 absent,3 usable but inconsistent,5 cohesive). They are not release or functionality scores.

| Dimension | Score /5 | Rationale |
|---|---:|---|
| Branding | 5 | Correct original G/lockup, proportions and red accent |
| Layout | 3 | Clear new sidebar/context panel; settings dense, model banner consumes conversation space |
| Typography | 2 | New navigation readable sans; ordinary conversation/settings heavily monospace versus reference hierarchy |
| Spacing | 3 | Consistent new components; legacy cards/controls differ and narrow settings wrap awkwardly |
| Colors | 4 | Black/graphite/cyan tokens clear; residual legacy utilities and unverified contrast pairs |
| Responsiveness | 3 | Tested shell widths fit; authenticated mobile and full zoom coverage unavailable |
| Interaction feedback | 2 | Real loading/error paths, but faulty settings focus and untrustworthy readiness/progress labels |

Mean: **3.1/5** for inspected states only. Connected mobile, loaded-model chat and physical keyboard are NOT VERIFIED; do not extrapolate this score to them.

## Reference comparison

- Acceptable variation: five-destination sidebar replaces mockup Files/Code separation because distinct working workflows are absent; optional source drawer preserves narrow width.
- Intentional usability improvement: clear unavailable GPU/disk values and disabled model suggestions are preferable to invented demo readings. Preserved black logo canvas in light theme avoids altering official art.
- Visual inconsistency: ordinary Settings and chat content remain monospace; AI screen heading “Active Hardware Profile (Silent Auto-Switcher)” and RRF details retain engineering jargon. Empty-state sample differs materially from conversation-first reference.
- Accessibility defect: Settings Shift+Tab exits modal; live stream announcements missing. 44px touch target screen flags are advisory, not automatic WCAG2.2AA failure (AA allows24px or spacing exceptions).
- Functional defect rather than cosmetic difference: QR scan language without QR renderer; Ready without prerequisites; false initial telemetry; advertised folder drop without supported path API.
- Semantic token defect: onboarding rail references undefined `--gb-surface-2`; legacy literals remain. Shared typography/color foundations are not uniformly applied.

## Screen-state evidence

| State | Evidence / coverage |
|---|---|
| Empty workstation / no-model | Fresh isolated start inspected; onboarding obscures initial empty viewport; current source no-model state and focused runner verified |
| Conversation / source preview | screenshots/assistant-real-source-preview.png and assistant-final-citation.png; real synthetic fixture response |
| Streaming answer | Actual search-only token path executed; no stable mid-token screenshot or model-generated stream |
| My Knowledge / counts | screenshots/desktop-knowledge.png; real1folder/3chunks; source-list scroll shown |
| Indexing/loading/errors | Events and source error verified; complete transient screenshots not captured |
| Settings / AI setup | screenshots/settings-dark.png; SEARCH ONLY / No local model accurately displayed |
| Onboarding system | screenshots/onboarding-system-dark.png; real CPU/RAM, GPU/disk unavailable |
| Pairing | Real screen inspected through DOM; invitation screenshot deliberately excluded |
| Desktop Devices / Activity | screenshots/desktop-devices.png, desktop-activity.png; isolated empty/prepair data |
| Mobile unpaired/error | screenshots/mobile-final-320.png through768; no fake paired cards |
| Mobile chat/knowledge/devices connected | NOT VERIFIED; valid pairing fails before these states can be reached |
| Themes | desktop-theme-change.png, mobile-final-light.png; reload persistence checked |
| Marketing | marketing-320.png, marketing-390.png, marketing-1280.png; claims reviewed in actual DOM |

Fresh sizes: desktop requested1280x720,1366x768,1920x1080 plus800x600; Windows scaling causes slight content-size rounding. Mobile320/360/390/430/768. Zero root overflow in sampled states does not prove every nested panel, long path or unseen state fits. Physical zoom, software keyboard, full dark/light parity across each route and screen-reader behavior remain unverified.

## Contrast and assets

One early desktop light screenshot captured a theme transition with faint headings. A supplemental capture after300ms measured heading contrast9.12:1 against the computed light background; it is not recorded as a settled-state contrast failure. Evidence: assistant-checks.json desktop_light_heading_contrast and screenshots/desktop-light-heading.png.

Measured primary/muted contrast: dark18.37/9.81:1, light15.84/6.54:1. These semantic pair checks are not WCAG certification. Mobile header has4 controls below44px at320,6 at360/390/430,7 at768. Settings sample has15 small buttons. Require24px/spacing and touch usability checks before reporting AA compliance.

Built official asset byte equality is in asset-hashes.json. Source layout uses object-fit:contain, original width/height attributes and ratios. Original images were not cropped/recolored. External Google font CSS exists in app HTML despite prior report describing no network fonts; test browsing blocks HTTPS and therefore exercises local fallbacks, not fetched font parity.

Representative evidence:

![Actual desktop source preview](screenshots/assistant-final-citation.png)

![Actual mobile unpaired 320px](screenshots/mobile-final-320.png)

![Actual onboarding system check](screenshots/onboarding-system-dark.png)
