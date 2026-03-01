# Claude Replay Tool Orchestrator

Multi-agent project orchestrator using Claude Code sub-agents with Opus 4.6 code reviews and automated documentation generation.
Type one prompt, get a fully implemented, tested, reviewed, documented, and committed Claude Replay Tool.

## Prerequisites

- Claude Code CLI: `npm install -g @anthropic-ai/claude-code`
- Node.js 18+ and pnpm: `npm install -g pnpm`
- Git
- Authenticated: `claude` (browser login)

## Setup

1. Copy all files into the Claude Replay project root:

```bash
# From the orchestrator kit into your project
cp -r .claude/ /path/to/claude-replay-project/
cp CLAUDE-ORCHESTRATOR-APPEND.md /path/to/claude-replay-project/
```

This adds:
- `.claude/agents/` — 8 sub-agent definitions (planner, analyst, designer, developer, tester, reviewer, integrator, documenter)
- `.claude/commands/orchestrate.md` — the `/orchestrate` slash command
- `.claude/settings.json` — permissions (merge with existing if you have one)
- `CLAUDE-ORCHESTRATOR-APPEND.md` — append this to your CLAUDE.md

2. If you already have `.claude/settings.json`, merge the permissions manually.

3. Append orchestrator instructions to your CLAUDE.md:

```bash
cat CLAUDE-ORCHESTRATOR-APPEND.md >> CLAUDE.md
```

## Usage

```bash
cd claude-replay-project
claude
> /orchestrate Build the Claude Replay Tool per plan.md
```

---

## How It Works — Full Pipeline Flow

The `/orchestrate` command drives an 8-phase pipeline. All agent communication happens through
small markdown files in `comms/` (each under 500 tokens). No agent shares context with another —
every sub-agent runs in an isolated `context: fork` and reads only what it needs.

```
User: /orchestrate <prompt>
         │
         ▼
┌─────────────────────────────────────────────────────────────────────┐
│  PHASE 0 — Setup (orchestrator)                                     │
│  • Appends orchestrator protocol to CLAUDE.md                       │
│  • Creates comms/, docs/help/, docs/architecture/ directories       │
│  • Writes comms/00-prompt.md                                        │
│  commit: [orchestrator] chore: pipeline started                     │
└────────────────────────────┬────────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│  PHASE 1 — Plan  (planner agent · sonnet · context: fork)           │
│  • Reads comms/00-prompt.md + plan.md                               │
│  • Writes comms/01-plan.md                                          │
│    → summary, feature names, stack, risks  (<500 tokens)            │
└────────────────────────────┬────────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│  PHASE 2 — Analyze  (analyst agent · opus · context: fork)          │
│  • Reads comms/00-prompt.md + comms/01-plan.md + plan.md            │
│  • Writes comms/02-features.md                                      │
│    → ordered feature slugs, target packages, acceptance criteria    │
│  commit: [planner+analyst] chore: planning complete — N features    │
└────────────────────────────┬────────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│  PHASE 2.5 — UI Design  (designer agent · opus · context: fork)     │
│  • Reads plan.md, comms/00-prompt.md, 01-plan.md, 02-features.md   │
│  • Establishes bold, distinctive visual identity                    │
│  • Writes comms/03-design.md                                        │
│    → color palette, typography, component theming, motion patterns  │
│  commit: [designer] style: design system established                │
└────────────────────────────┬────────────────────────────────────────┘
                             │
                   ┌─────────▼──────────┐
                   │  extract slug list  │
                   │  from 02-features   │
                   └─────────┬──────────┘
                             │
         ╔═══════════════════▼═════════════════════════════════════╗
         ║  PHASE 3 — Feature Loop  (one slug at a time, max 3 iter)║
         ║                                                          ║
         ║  ┌──────────────────────────────────────────────────┐   ║
         ║  │  STEP 3a — Develop  (developer · sonnet)          │   ║
         ║  │  • Reads 02-features.md (own feature section)     │   ║
         ║  │  • Reads feedback.md if this is a retry           │   ║
         ║  │  • Reads CLAUDE.md + plan.md for conventions      │   ║
         ║  │  • Writes packages/ (TypeScript code + tests)     │   ║
         ║  │  • Writes comms/features/{slug}/dev.md            │   ║
         ║  │  GATE: verify dev.md exists before continuing     │   ║
         ║  └─────────────────────┬────────────────────────────┘   ║
         ║                        │                                 ║
         ║  ┌─────────────────────▼────────────────────────────┐   ║
         ║  │  STEP 3b — Test  (tester · sonnet)                │   ║
         ║  │  • Detects pnpm (preferred) or npm                │   ║
         ║  │  • Runs pnpm test + tsc --noEmit + lint           │   ║
         ║  │  • Checks each acceptance criterion               │   ║
         ║  │  • Verifies package boundaries                    │   ║
         ║  │  • Writes comms/features/{slug}/test.md           │   ║
         ║  │                                                   │   ║
         ║  │  test.md status: OK ──────────────────────────►   │   ║
         ║  │  test.md status: BLOCKED ──► PAUSE PIPELINE ⚠    │   ║
         ║  │    (human must fix environment, then re-run)      │   ║
         ║  └─────────────────────┬────────────────────────────┘   ║
         ║                        │ (only if status: OK)            ║
         ║  ┌─────────────────────▼────────────────────────────┐   ║
         ║  │  STEP 3c — Git Snapshot                           │   ║
         ║  │  commit: [developer] wip({slug}): iteration N     │   ║
         ║  │          written — done (X/Y tasks), pending      │   ║
         ║  │          review                                   │   ║
         ║  └─────────────────────┬────────────────────────────┘   ║
         ║                        │                                 ║
         ║  ┌─────────────────────▼────────────────────────────┐   ║
         ║  │  STEP 3d — Code Review  (reviewer · opus 4.6)     │   ║
         ║  │  • Reads dev.md + test.md + packages/             │   ║
         ║  │  • Reviews 6 dimensions: security, data safety,   │   ║
         ║  │    requirements, test coverage, code quality,     │   ║
         ║  │    architecture compliance                        │   ║
         ║  │  • Writes comms/features/{slug}/review.md         │   ║
         ║  │    → verdict, score 1-10, per-dimension results   │   ║
         ║  └─────────────────────┬────────────────────────────┘   ║
         ║                        │                                 ║
         ║  ┌─────────────────────▼────────────────────────────┐   ║
         ║  │  STEP 3e — Check Verdict                          │   ║
         ║  │                                                   │   ║
         ║  │  APPROVED ────────────────────────────────────►   │   ║
         ║  │    commit: [reviewer] feat({slug}): APPROVED      │   ║
         ║  │            at iteration N — score X/10            │   ║
         ║  │    → proceed to next slug                         │   ║
         ║  │                                                   │   ║
         ║  │  CHANGES_REQUESTED ───────────────────────────    │   ║
         ║  │    commit: [reviewer] fix({slug}):                │   ║
         ║  │            CHANGES_REQUESTED at iter N            │   ║
         ║  │    → write feedback.md, delete dev/test/review    │   ║
         ║  │    → loop back to Step 3a (iter += 1)             │   ║
         ║  │                                                   │   ║
         ║  │  iter == 3 AND NOT approved ──────────────────►   │   ║
         ║  │    commit: [orchestrator] feat({slug}): abandoned │   ║
         ║  │            after 3 iterations                     │   ║
         ║  │    → log warning, continue to next slug           │   ║
         ║  └──────────────────────────────────────────────────┘   ║
         ╚═══════════════════╤═════════════════════════════════════╝
                             │  (all slugs processed)
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│  PHASE 4 — Integration  (integrator · sonnet · context: fork)       │
│  • Runs pnpm build, pnpm test, tsc --noEmit                        │
│  • Tests server startup (Express + health check curl)               │
│  • Tests client build (Vite production)                             │
│  • Tests cross-feature scenarios                                    │
│  • Writes comms/07-integration.md                                   │
│  commit: [integrator] test: pnpm build + test complete              │
│          — verdict: PASS (N/N features integrated)                  │
└────────────────────────────┬────────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│  PHASE 5 — Documentation  (documenter · opus · context: fork)  NEW  │
│  • Reads plan.md, comms files, and actual source in packages/       │
│  • Writes docs/help/ — 11 user-facing help docs                    │
│  • Writes docs/architecture/ — 7 tech docs with Mermaid diagrams   │
│  • Writes comms/09-docs.md                                          │
│  commit: [documenter] docs: help and architecture docs generated    │
└────────────────────────────┬────────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│  PHASE 6 — Final Review  (reviewer · opus 4.6 · context: fork)     │
│  • Reviews full packages/ against original prompt + plan.md         │
│  • Writes comms/08-final.md (verdict, score, detailed findings)     │
│  commit: [orchestrator] chore: pipeline complete                    │
│          — N/N features approved, final score: X/10                 │
└────────────────────────────┬────────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│  PHASE 7 — Report  (orchestrator prints summary to user)            │
│  • Feature list with APPROVED/ABANDONED status + iterations used    │
│  • Integration verdict                                              │
│  • Documentation stats (help docs, architecture docs, diagrams)     │
│  • Final score                                                      │
│  • git log --oneline -25                                            │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Agents

| Agent | Model | Role | Writes |
|-------|-------|------|--------|
| **planner** | sonnet | Creates starter plan from prompt | `comms/01-plan.md` |
| **analyst** | opus | Orders features, assigns packages + acceptance criteria | `comms/02-features.md` |
| **designer** | opus | Establishes UI design system (palette, typography, theming, motion) | `comms/03-design.md` |
| **developer** | sonnet | Implements one feature per call, follows design system for UI | `packages/**`, `comms/features/{slug}/dev.md` |
| **tester** | sonnet | Detects pnpm, runs tests + typecheck, validates criteria | `comms/features/{slug}/test.md` |
| **reviewer** | opus | Independent code review — 6 dimensions, scores 1-10 | `comms/features/{slug}/review.md`, `comms/08-final.md` |
| **integrator** | sonnet | Full `pnpm build` + `pnpm test` + cross-feature tests | `comms/07-integration.md` |
| **documenter** | opus | Generates help docs + architecture docs with Mermaid | `docs/help/**`, `docs/architecture/**`, `comms/09-docs.md` |

All sub-agents run with `context: fork` — fully isolated, discarded after use.

---

## Reviewer: 6 Quality Dimensions

The Opus 4.6 reviewer evaluates code against these project-specific dimensions:

1. **Security** — Path traversal, XSS, SQL injection, WebSocket security, sensitive data exposure, dependency risks
2. **Data Safety** — No logging of JSONL secrets, export sanitization, terminal scope, no hardcoded paths
3. **Requirement Compliance** — Cross-check acceptance criteria, JSONL dedup logic, virtual scroll, cost calculation
4. **Test Coverage** — Test files for every module, critical path coverage (JSONL parsing, SQLite, cost calc)
5. **Code Quality** — Function/file length, complexity, nesting, duplication, zero TypeScript `any` (score ≥ 90/100)
6. **Architecture Compliance** — Package boundaries, shared types, state management, React/Express/SQLite patterns

---

## Tester: pnpm Detection & BLOCKED Status

The tester agent detects the package manager in order:

1. `pnpm` — preferred (project uses pnpm workspaces)
2. `npm` — fallback (workspace features may not work)

If neither is available, or if a fatal execution error occurs, the tester writes
`## status: BLOCKED` to `test.md`. The orchestrator detects this and **pauses the entire pipeline**:

```
⚠ ORCHESTRATOR PAUSED — Human action required
Feature : foundation (iteration 1)
Reason  : pnpm-not-found
Errors  : [first 5 lines of the error]
Action  : Fix the environment issue above, then re-run /orchestrate
File    : comms/features/foundation/test.md
```

---

## Communication Files

All agent I/O flows through `comms/`. Each file is under 500 tokens — no prose, bullets only.

```
comms/
├── 00-prompt.md              ← user request (written by orchestrator)
├── 01-plan.md                ← planner output
├── 02-features.md            ← analyst output (ordered slugs + criteria)
├── 07-integration.md         ← integrator output
├── 09-docs.md                ← documenter summary
├── 03-design.md              ← designer output (UI design system)
├── 08-final.md               ← final Opus reviewer output
└── features/
    └── {slug}/
        ├── dev.md            ← developer output (files written, status)
        ├── test.md           ← tester output (OK|BLOCKED, pass/fail table)
        ├── review.md         ← reviewer verdict (APPROVED|CHANGES_REQUESTED, score)
        └── feedback.md       ← orchestrator-compiled fix list for retries
```

---

## Documentation Output

After Phase 5, the documenter generates:

**User Help Docs** (`docs/help/`) — 11 markdown files for the in-app help panel:
- Getting Started, Keyboard Shortcuts, Conversation Replay, Terminal Pane, Bookmarks, Search, Cost Dashboard, Export, File Activity, Session Compare, Index

**Architecture Docs** (`docs/architecture/`) — 7 developer docs with Mermaid diagrams:
- Overview, Data Flow, Database (ER diagram), Components (tree), API (sequence diagrams), WebSocket, Import Pipeline

---

## Permissions

Allowed by `.claude/settings.json`: `Read`, `Write`/`Edit` to `comms/`, `packages/`, `docs/`;
`Bash` for `pnpm`, `npx`, `node`, `git add/commit/status/log/diff/branch`, `curl`, `mkdir`, `kill`.

Blocked: `git push`, `git reset --hard`, `git checkout main`, `rm -rf`, `sudo`.

---

## File Structure

```
claude-replay-project/
├── plan.md                         (project specification)
├── package.json                    (pnpm workspace root)
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── CLAUDE.md                       (existing + appended)
├── CLAUDE-ORCHESTRATOR-APPEND.md
├── packages/
│   ├── shared/                     (@claude-replay/shared)
│   ├── server/                     (@claude-replay/server)
│   └── client/                     (@claude-replay/client)
├── docs/
│   ├── help/                       (user-facing help docs)
│   └── architecture/               (tech docs with Mermaid)
├── .claude/
│   ├── settings.json
│   ├── agents/
│   │   ├── planner.md
│   │   ├── analyst.md
│   │   ├── developer.md
│   │   ├── tester.md
│   │   ├── designer.md
│   │   ├── reviewer.md
│   │   ├── integrator.md
│   │   └── documenter.md
│   └── commands/
│       └── orchestrate.md
└── comms/                          (agent communication)
```
