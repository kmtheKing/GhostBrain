# GhostBrain 2.0 — Engineering rules

These repository rules record the user's permanent engineering policy. Read relevant AGENTS.md files, project documentation and the current stage report before editing. Inspect and reuse existing functionality; avoid unrelated refactors.

1. Preserve Electron main/preload/renderer separation, context isolation, IPC validation and security controls. Never expose Node, unrestricted filesystem access, local keys or sensitive paths to untrusted web content.
2. Do not rewrite inference, embeddings, retrieval, file watching, database encryption or networking for visual changes. Schema, migration and encryption changes require a separately justified, tested plan.
3. Never invent backend APIs, supported features, telemetry, paired devices, decorative QR codes or production readiness. If functionality is missing, document the blocker and show truthful safe states.
4. Preserve existing interfaces unless necessary changes are documented and tested. Follow existing organization; use dedicated component/responsibility files. Avoid unnecessary dependencies.
5. Use assets/logo.png and assets/ghostbrain-horizontal-lockup.png unchanged, preserving geometry, aspect ratio and red accent. The reference mockup is assets/e144534b-089e-484b-8e62-5cf340658caa.png. Share visual tokens and terminology across desktop/mobile where appropriate. Correct behavior/security takes precedence over mockups; document deviations.
6. Run relevant tests and report only executed results. Do not advance stages before acceptance criteria are met. Keep stage reports under docs/implementation/ and update PROJECT_HUB.md and its HTML view with changes and logs.
7. Every stage report must list stage/summary, files, reused services, dependencies, actual test results, manual checks, integration gaps, regressions/risks and acceptance status.
8. Work on a dedicated feature branch. Preserve unrelated uncommitted changes. No destructive Git operations without explicit authorization. Do not automatically push, merge, release or publish.
9. The approved master specification, existing architecture, official assets and this policy govern implementation. Do not infer that a specification describes an implemented feature.
10. Current task scope and stop checkpoints are binding. Task 00 is audit-only; Task 01 is frontend visual foundations only. Do not start later tasks automatically.
