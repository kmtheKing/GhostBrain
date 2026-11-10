# Task 09 — Marketing website

Date: 2026-10-26. Branch: `feat/ghostbrain-2-design-baseline`.

## Stage completed

The authorized marketing source is `apps/web`. Its existing premium landing page and product demo were retained and made more truthful: official GhostBrain branding remains in use, the page stays separate from the authenticated mobile remote, and unsupported pricing, download, benchmark, compliance, and absolute privacy claims were removed or marked unavailable.

## Files modified

- `apps/web/src/components/landing/LandingPage.tsx`

## Changes

- Preserved Hero, demo, product rationale, architecture/how-it-works, hardware planning estimator, comparison, security/relay explanation, pricing, download, and footer sections.
- Reworded local-versus-cloud and relay claims to distinguish local inference, optional encrypted relay transport, and desktop-hosted data.
- Removed fabricated benchmark numbers and model-size/performance promises; hardware slider is explicitly planning-only and directs users to the real desktop catalog.
- Replaced hardcoded prices and purchase actions with entitlement/availability language because no approved pricing or checkout destination is configured.
- Disabled fake installer alerts and unavailable platform download buttons.
- Removed unsupported regulatory certification and “zero telemetry/zero cloud storage” claims.
- Kept the remote chat entry as an explicit authenticated-client flow, not a public chat portal.

## Verification

- `pnpm.cmd --filter @ghostbrain/web typecheck` — passed.
- `pnpm.cmd --filter @ghostbrain/web build` — passed (1,949 modules).

## Remaining gaps

No verified public installer URL, license portal, approved pricing/entitlement configuration, benchmark dataset, or regulatory validation is present in the authorized repository. Those destinations are intentionally not fabricated. Lighthouse and live purchase/download checks require the release environment.

## Acceptance

Marketing source exists and remains separate from the remote companion. Branding and responsive existing sections are preserved, while unverified commercial, benchmark, and security claims are now explicit limitations. No Electron backend changes were made.
