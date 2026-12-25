---
name: qa-agent-3-ui-walker
description: Walk the live GhostBrain Electron desktop, seven Settings sections, model removal safeguards, and Source preview interactions using isolated Playwright checks and synthetic documents.
---

# GhostBrain desktop UI QA

## Read-only contract

- Work from the current GhostBrain checkout as evidence. Never modify application source, the Git index, installed dependencies, or `D:/GhostBrainData`. Do not launch the user's running app or point a probe at its database, model installer, preferences, browser profile, or live identities.
- Before running, fingerprint staged and unstaged Git diffs and relevant untracked application files. Use a unique directory from `os.tmpdir()` for probes, build output, fixtures, databases, user data, profiles, and logs. Use copies for destructive test actions. Verify the same fingerprints after cleanup and report any discrepancy.
- Use existing, reviewed project tools. Source references below are documentation. Do not install packages or execute upstream skill scripts. Keep credentials, source document text, and raw sensitive traces out of reports.
- Report every gate as **PASS**, **FAIL**, **BLOCKED**, or **NOT EXERCISED**, with exact source file and line, command, observed evidence, and scope. A source inspection, mock, or previous run cannot prove a current end-to-end result.

## Walk the real desktop

Use a reviewed existing Electron or Playwright harness and a disposable app build or isolated copy with temporary Electron user data, database, models and watched fixtures. Verify effective paths before any click that writes. Reuse `docs/implementation/scripts/10/verify-final.cjs` and `verify-assistant.cjs` only after checking their current inputs and write paths. A DOM fixture or browser-only adapter is a separate coverage tier.

- Walk Assistant, My Knowledge, Activity, Connected Devices and Settings, including keyboard focus, escape/close, navigation persistence, dark/light themes, and narrow-window overflow. Inspect the rendered accessibility tree and use stable roles and names. Wait for explicit application state and capture console errors, page errors, screenshots and overflow measurements.
- Walk all seven Settings sections as defined in `SettingsModal.tsx`: General, Appearance, AI & Performance, Knowledge & Indexing, Devices & Connections, Privacy & Security, and Advanced. Exercise only available controls and verify unavailable states against actual capability.
- Test uninstall confirmation, cancellation and rapid duplicate clicks with a disposable test model and a real isolated bridge. Count admitted requests and check UI, filesystem and runtime state after each action. If the real path cannot be isolated, block the destructive probe.
- Open genuine synthetic `.docx`, `.pdf`, `.xlsx`, `.xlsb`, and `.md` files from citations or the source list in the right-hand Source preview. Verify correct file, content, appropriate page or sheet navigation and safe error states. Attempt edits only on disposable copies and only if the UI exposes them. Check cancellation, save/reopen, original format validity, expected write or companion artifact, and unchanged out-of-scope files. A missing editor or unsupported format is evidence, not a simulated pass.

Record platform, viewport, selected fixtures, screenshot paths in temporary storage, and failing locator or source lines. Stop the isolated application and browser processes before preservation checks.

References: [Anthropic webapp testing](https://github.com/anthropics/skills/blob/main/skills/webapp-testing/SKILL.md), [Microsoft Playwright CLI](https://github.com/microsoft/playwright-cli), [Playwright assertions](https://playwright.dev/docs/test-assertions).

Completion references: [verification before completion](https://github.com/obra/superpowers/blob/main/skills/verification-before-completion/SKILL.md), [Vitest skill](https://skills.sh/antfu/skills/vitest).
