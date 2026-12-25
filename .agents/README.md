# GhostBrain Agent Architecture & Directory Layout

This directory (`.agents/`) contains all agent configurations, domain skills, specialized QA agents, and Codex definitions for the GhostBrain project.

## Directory Structure

```
.agents/
├── README.md                           # Directory layout, conventions, and execution policies
├── skills/                             # General development, design, and engineering skills
│   ├── master-fact-checking/           # EGM drift report & zero-context fact-checking standard
│   ├── design-taste-frontend/          # Visual aesthetics and UI craft
│   ├── electron-local-rag-architect/   # Electron desktop RAG architecture & worker isolation
│   ├── frontend-design/                # Interface composition & layout patterns
│   ├── senior-pm-orchestrator/         # Milestone orchestration & boundary governance
│   ├── seo-audit/                      # Technical SEO, canonical URLs, and structured metadata
│   ├── tailwind-design-system/         # Tailwind CSS styling and theme primitives
│   ├── vercel-react-best-practices/    # Modern React & web optimization guidelines
│   └── web-design-guidelines/          # Responsive design & accessibility standards
├── qa/                                 # Isolated QA verification agents (never loaded as regular skills)
│   ├── qa-agent-1-hardware-cpu/        # Hardware ground truth, CPU-first profiles, and worker races
│   ├── qa-agent-2-rag-triad/           # RAG Triad (Context, Groundedness, Answer) & 7 evaluation gates
│   ├── qa-agent-3-ui-walker/           # Electron desktop UI walker & 7 Settings sections
│   └── qa-agent-4-device-emulator/     # Remote browser pairing, WebSocket encryption & revocation
└── codex/                              # Consolidated Codex agent specifications
    ├── GhostBran-enginer-RAG-Tester.toml # Adaptive RAG Triad evaluation agent
    └── relay-security-agent.toml         # End-to-end WebSocket relay & security audit agent
```

---

## Subdirectory Purposes & Policies

### 1. `skills/` (Domain Skills)
- Contains modular capabilities loaded on-demand by development and architectural agents.
- **Master Fact-Checking Skill (`skills/master-fact-checking/`)**:
  - Incorporates Google's Elephant-Goldfish-Model (`google/elephant-goldfish-model`) standards.
  - Provides `egm-drift-report` (divergence tracking between docs and code) and `egm-review` (adversarial verification).
  - Enforces tri-state claim classification: `VERIFIED`, `UNVERIFIED`, and `WRONG`.
  - Must remain strictly under `skills/` and **never** be moved into `qa/`.

### 2. `qa/` (Isolated QA Verification Agents)
- Dedicated quality assurance agents designed to run comprehensive verification gates against the live or built application.
- **Strict Isolation**: These agents are isolated from `skills/` to prevent IDE tools and automated skill loaders from treating QA test suites as general development skills.
- **Read-Only Safety Contract**:
  - QA agents operate under a strict read-only contract. They must NEVER mutate application source code in `apps/` or `packages/`.
  - All test probes, fixtures, databases, and logs must be provisioned in temporary directories (e.g. `os.tmpdir()`).
  - QA agents report truthful gate statuses (`PASS`, `FAIL`, `BLOCKED`, `NOT EXERCISED`) without softening or masking failures.

### 3. `codex/` (Codex Agent Definitions)
- Houses `.toml` specifications for Codex / IDE agents.
- Formerly located at `.codex/agents/`, now consolidated here to ensure a single, unified agent root at `.agents/`.

---

## Agent Conventions & Execution Invariants

1. **Root Unification**: All agent definitions and skills must live exclusively within `.agents/`. Do not create secondary `.codex/`, `.agent/`, or root-level agent directories.
2. **Code Freeze Enforcement**: Agents operating in audit, reorganization, or QA phases must not edit application code (`apps/` or `packages/`).
3. **Evidence-Based Reporting**: Claims of passes or failures must include exact file paths, line citations, and reproduction commands. Speculative or assumed passes are strictly prohibited.
