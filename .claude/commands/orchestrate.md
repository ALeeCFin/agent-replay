---
description: >
  Full project orchestration for Claude Replay Tool.
  Sequential features, Git commits, pnpm tests,
  Opus 4.6 code reviews, documentation generation,
  context clearing between agents.
---

# Orchestrator — Claude Replay Pipeline

Project prompt: $ARGUMENTS

## Phase 0: Setup

1. Read existing CLAUDE.md
2. Append to CLAUDE.md if not already present:
   ```
   ## Orchestrator Protocol
   - Agent comms via comms/*.md (concise, <500 tokens each)
   - Code in packages/ following pnpm workspace conventions
   - Tests via pnpm test (vitest)
   - Git commit after each iteration
   - Features developed sequentially
   ```
3. Create dirs if not exist: `comms/`, `comms/features/`, `docs/`, `docs/help/`, `docs/architecture/`
4. Write `comms/00-prompt.md`:
   ```
   # prompt
   $ARGUMENTS
   ```
5. Run:
   ```bash
   git add -A && git commit -m "[orchestrator] chore: pipeline started — prompt saved, comms structure initialized"
   ```

## Phase 1: Plan

Delegate to **planner** agent:
> "Read comms/00-prompt.md and plan.md. Write comms/01-plan.md."

**STOP — verify `comms/01-plan.md` exists before continuing.**

## Phase 2: Analyze

Delegate to **analyst** agent:
> "Read comms/00-prompt.md, comms/01-plan.md, and plan.md. Write comms/02-features.md."

**STOP — verify `comms/02-features.md` exists before continuing.**

Read `comms/02-features.md`. Extract the ordered list of feature slugs from the `## Order` section. Store them for the loop below.

Build commit message using the extracted slugs and count (e.g. `{N} = 5`, `{slug-list} = foundation, scanner-importer, conversation-ui, terminal-pane, enhanced-features`):
```bash
git add -A && git commit -m "[planner+analyst] chore: planning complete — {N} features queued: {slug-list}"
```

## Phase 2.5: UI Design System

Delegate to **designer** agent:
> "Read plan.md for the full project specification — all UI components, features, and interactions.
> Read comms/00-prompt.md, comms/01-plan.md, and comms/02-features.md for context.
> Design a complete, bold, distinctive visual system for this developer tool.
> Write comms/03-design.md with the full design system specification:
> color palette (CSS variables), typography (specific fonts), component theming for every UI element,
> animation/motion patterns, spatial composition, and special effects.
> This will be the authoritative design reference for all client-side development."

**STOP — verify `comms/03-design.md` exists before continuing.**

```bash
git add -A && git commit -m "[designer] style: design system established — palette, typography, component theming, motion patterns"
```

## Phase 3: Feature Loop

Process each slug **one at a time, fully completing all steps before moving to the next slug**.

Track across the loop: `approved_count = 0`, `total = len(feature_slugs)`.

For EACH slug (in order):

  Create dir: `comms/features/{slug}/`
  Set iter = 0, approved = false

  **Repeat up to 3 times while NOT approved:**

  iter += 1

  ### Step 3a — Develop

  Delegate to **developer** agent:
  > "Feature: {slug}, iteration: {iter}.
  > Read comms/02-features.md for your feature section.
  > Read comms/03-design.md for the UI design system — follow it for ALL client-side code.
  > If comms/features/{slug}/feedback.md exists, read it and apply the fixes.
  > Read CLAUDE.md for project conventions. Read plan.md for full project spec.
  > Write production code to packages/. Write comms/features/{slug}/dev.md."

  **STOP — verify `comms/features/{slug}/dev.md` exists before continuing to Step 3b.**

  ### Step 3b — Test

  Delegate to **tester** agent:
  > "Feature: {slug}, iteration: {iter}.
  > Read comms/features/{slug}/dev.md.
  > Read comms/02-features.md for acceptance criteria for this feature.
  > Detect pnpm, run tests, write comms/features/{slug}/test.md."

  **STOP — verify `comms/features/{slug}/test.md` exists before continuing to Step 3c.**

  **Read `comms/features/{slug}/test.md`. Check `## status:` field:**

  - If `status: BLOCKED`:
    - Extract `{blocked_reason}` from `## blocked_reason:` in test.md
    - Run:
      ```bash
      git add -A && git commit -m "[tester] ci({slug}): BLOCKED at iteration {iter} — {blocked_reason}"
      ```
    - **PAUSE the entire pipeline. Print to the user:**
      ```
      ⚠ ORCHESTRATOR PAUSED — Human action required
      Feature : {slug} (iteration {iter})
      Reason  : {blocked_reason from test.md}
      Errors  : {errors from test.md}
      Action  : Fix the environment issue above, then re-run /orchestrate or
                manually resume from Step 3b for this feature.
      File    : comms/features/{slug}/test.md
      ```
    - **Do NOT continue to Step 3c or any subsequent feature. Stop.**

  ### Step 3c — Git Commit (iteration snapshot)

  Read `comms/features/{slug}/dev.md`. Extract `## status:` value (e.g. `done (5/5 tasks)`).
  ```bash
  git add -A && git commit -m "[developer] wip({slug}): iteration {iter} written — {status from dev.md}, pending review"
  ```

  ### Step 3d — Code Review (Opus 4.6)

  Delegate to **reviewer** agent:
  > "Feature: {slug}, iteration: {iter}.
  > Read comms/features/{slug}/dev.md and comms/features/{slug}/test.md.
  > Read comms/02-features.md for the acceptance criteria for this feature.
  > Read plan.md for the full project specification.
  > Inspect packages/ for code quality.
  > Write comms/features/{slug}/review.md."

  **STOP — verify `comms/features/{slug}/review.md` exists before continuing to Step 3e.**

  ### Step 3e — Check Verdict

  Read `comms/features/{slug}/review.md`. Extract `{score}` from `## score:` and `{verdict}` from `## verdict:`.

  **If verdict is APPROVED:**
  - Set approved = true, approved_count += 1
  - Run:
    ```bash
    git add -A && git commit -m "[reviewer] feat({slug}): APPROVED at iteration {iter} — score {score}/10"
    ```
  - Proceed to next slug.

  **If verdict is CHANGES_REQUESTED:**
  - Read `test.md` and `review.md`
  - Count issues in `## issues:` section as `{issue_count}`
  - Write `comms/features/{slug}/feedback.md`:
    ```
    # feedback: {slug} (iter {iter})
    ## fix: [bullet list of required changes from review + test]
    ## files: [which files to modify]
    ```
  - Run:
    ```bash
    git add -A && git commit -m "[reviewer] fix({slug}): CHANGES_REQUESTED at iteration {iter} — {issue_count} issue(s) found, feedback queued for developer"
    ```
  - Delete `comms/features/{slug}/dev.md` (force fresh output next iteration)
  - Delete `comms/features/{slug}/test.md`
  - Delete `comms/features/{slug}/review.md`
  - Loop back to Step 3a with iter += 1.

  **If iter reaches 3 and still NOT approved:**
  - Run:
    ```bash
    git add -A && git commit -m "[orchestrator] feat({slug}): abandoned after {iter} iterations — reviewer never approved, continuing pipeline"
    ```
  - Log warning, continue to next slug.

## Phase 4: Integration

**STOP — all features must be processed before this phase.**

Delegate to **integrator** agent:
> "All features implemented. Run pnpm build, pnpm test, tsc --noEmit. Test server startup. Test cross-feature behavior. Write comms/07-integration.md."

**STOP — verify `comms/07-integration.md` exists before continuing.**

Read `comms/07-integration.md`. Extract `{verdict}` from `## verdict:` (PASS or FAIL).
```bash
git add -A && git commit -m "[integrator] test: pnpm build + test complete — verdict: {verdict} ({approved_count}/{total} features integrated)"
```

## Phase 5: Documentation

Delegate to **documenter** agent:
> "All features integrated. Read comms/00-prompt.md, plan.md, comms/02-features.md, comms/07-integration.md.
> Read packages/ to understand the actual implemented code.
> Write user help docs to docs/help/ (getting-started, keyboard-shortcuts, conversation-replay, terminal-pane, bookmarks, search, cost-dashboard, export, file-activity, session-compare, index).
> Write tech architecture docs with Mermaid diagrams to docs/architecture/ (overview, data-flow, database, components, api, websocket, import-pipeline).
> Write comms/09-docs.md with summary."

**STOP — verify `comms/09-docs.md` exists before continuing.**

```bash
git add -A && git commit -m "[documenter] docs: help and architecture documentation generated"
```

## Phase 6: Final Review

Delegate to **reviewer** agent:
> "Final review of the Claude Replay Tool project.
> Read comms/00-prompt.md for requirements.
> Read plan.md for the full project specification.
> Read comms/07-integration.md for integration status.
> Read comms/09-docs.md for documentation status.
> Inspect packages/ for overall code quality across all features.
> Write comms/08-final.md using the final review output format."

**STOP — verify `comms/08-final.md` exists.**

Read `comms/08-final.md`. Extract `{final_score}` from `## score:`.

```bash
git add -A && git commit -m "[orchestrator] chore: pipeline complete — {approved_count}/{total} features approved, final score: {final_score}/10"
```

## Phase 7: Report

Print summary to user:
- Features: [slug — APPROVED/ABANDONED, iterations used]
- Integration: PASS/FAIL
- Documentation: [count] help docs, [count] architecture docs generated
- Final verdict + score
- Run: `git log --oneline -25`
