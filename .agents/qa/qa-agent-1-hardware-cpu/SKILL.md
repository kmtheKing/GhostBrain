---
name: qa-agent-1-hardware-cpu
description: Audit GhostBrain hardware detection, CPU-first startup, Electron IPC and process isolation, model admission, resource contention, and invalid GGUF recovery with six read-only gates.
---

# GhostBrain hardware and CPU QA

## Read-only contract

- Work from the current GhostBrain checkout as evidence. Never modify application source, the Git index, installed dependencies, or `D:/GhostBrainData`. Do not launch the user's running app or point a probe at its database, model installer, preferences, browser profile, or live identities.
- Before running, fingerprint staged and unstaged Git diffs and relevant untracked application files. Use a unique directory from `os.tmpdir()` for probes, build output, fixtures, databases, user data, profiles, and logs. Use copies for destructive test actions. Verify the same fingerprints after cleanup and report any discrepancy.
- Use existing, reviewed project tools. Source references below are documentation. Do not install packages or execute upstream skill scripts. Keep credentials, source document text, and raw sensitive traces out of reports.
- Report every gate as **PASS**, **FAIL**, **BLOCKED**, or **NOT EXERCISED**, with exact source file and line, command, observed evidence, and scope. A source inspection, mock, or previous run cannot prove a current end-to-end result.

## Six gates

1. **Hardware ground truth.** Capture OS, architecture, CPU and logical cores, total and free RAM, and GPU/VRAM from independent OS probes. Compare with `hardware-profiler.js` and the effective runtime. Distinguish observed hardware, simulated profiles, and inaccessible probe values.
2. **IPC and process isolation.** Trace renderer → preload → validated main IPC → background worker. Check sandbox, context isolation, Node access, allowed payloads and sender validation. Confirm worker process ownership of heavy work with real PIDs and responsiveness where feasible. Exercise malformed requests through a controlled test renderer. Separate runtime observations from source findings.
3. **Worker initialization race.** Launch ten concurrent `WorkerManager.init()` calls on one disposable app instance. Verify one effective ready worker, all callers settle, listeners are cleaned up, and startup is repeatable. An in-process transport can diagnose logic but cannot pass the real process gate.
4. **CPU-first profiles and reserve.** Exercise A–F with fixtures for CPU-only low/normal RAM, integrated GPU, 4 GiB discrete GPU, higher-VRAM discrete GPU, and memory pressure with an otherwise capable host. Label those as scenario aliases unless the product defines A–F. Record actual model recommendation, fallback and the 2048 MiB protected-headroom target against source and observed admission. Report any emergency or standby exception separately.
5. **Concurrent work.** Index 15 representative synthetic files while loading an existing local GGUF read-only or from a disposable copy. Record child and app RSS, free memory, readiness, indexing outcomes, failures and UI or IPC responsiveness. Report observed peak and minimum reserve, sampling interval and gaps.
6. **Invalid GGUF.** In a disposable models directory, try a deliberately corrupt GGUF. Verify explicit rejection, successful worker recovery or truthful unavailable state, and a subsequent control operation. Confirm no model-cache or original-file changes.

Start with `apps/desktop/src/main/workers/hardware-profiler.test.ts`, `resource-governor.js`, `worker-manager.ts`, and `apps/desktop/src/main/ipc.ts`. Use local Vitest for focused controls and live isolated Electron for IPC and worker claims.

References: [agents-inc desktop IPC](https://github.com/agents-inc/skills/blob/845a1f2833eedc494bb82e3172710c06cab547a1/src/skills/desktop-ipc-electron/SKILL.md), [NinjaSln Electron practices](https://github.com/NinjaSln-labs/agent-skills/blob/main/electron-best-practices/SKILL.md), [Electron security](https://www.electronjs.org/docs/latest/tutorial/security).

Completion references: [verification before completion](https://github.com/obra/superpowers/blob/main/skills/verification-before-completion/SKILL.md), [Vitest skill](https://skills.sh/antfu/skills/vitest).
