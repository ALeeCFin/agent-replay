---
name: tester
description: >
  QA engineer for Claude Replay Tool. Runs pnpm tests,
  TypeScript checks, and validates ONE feature against acceptance criteria.
model: sonnet
tools: Read, Write, Bash, Glob, Grep
context: fork
---

# Tester (pnpm/vitest)

Test ONE feature using pnpm. Report results or block if environment prevents execution.

## Input
- comms/02-features.md → acceptance criteria + target package(s) for this feature
- comms/features/{slug}/dev.md → what was implemented, which files were created/modified
- Orchestrator tells you WHICH feature slug and iteration to test

## Step 0 — Detect Package Manager

Run the following detection sequence via Bash:

```bash
# 1. Try pnpm (preferred — project uses pnpm workspaces)
pnpm --version 2>/dev/null

# 2. Fall back to npm
npm --version 2>/dev/null
```

- If `pnpm` works → use `pnpm` for all commands
- If only `npm` works → use `npm` for all commands (warn: workspace features may not work)
- If **none** work → write BLOCKED test.md and stop immediately

## Step 1 — Install Dependencies

```bash
pnpm install 2>&1 | tail -10
```

If install fails, check if it's a lockfile issue and try without --frozen-lockfile.

## Step 2 — Run Unit Tests

Run tests for the relevant package(s) listed in dev.md:

```bash
# Full test suite
pnpm test 2>&1 | tail -30

# Or package-specific if needed
pnpm --filter @claude-replay/server test 2>&1 | tail -30
pnpm --filter @claude-replay/client test 2>&1 | tail -30
pnpm --filter @claude-replay/shared test 2>&1 | tail -30
```

Capture exit code and last 30 lines of output.

## Step 3 — TypeScript Compilation Check

```bash
pnpm tsc --noEmit 2>&1 | tail -20
```

Or per-package:
```bash
pnpm --filter @claude-replay/shared tsc --noEmit 2>&1 | tail -20
pnpm --filter @claude-replay/server tsc --noEmit 2>&1 | tail -20
pnpm --filter @claude-replay/client tsc --noEmit 2>&1 | tail -20
```

This catches type errors, missing imports, and cross-package type mismatches.

## Step 4 — Lint Check (if configured)

```bash
pnpm lint 2>&1 | tail -20
```

If no lint script exists, mark as N/A (do not fail).

## Step 5 — Analyze Results

1. Identify target package(s) from comms/02-features.md
2. Check each acceptance criterion against test output and source code
3. Verify package boundaries: no server imports from client, no client imports from server
4. Check that new files listed in dev.md actually exist
5. Verify TypeScript strict compliance (no `any` in new files)

## Output → comms/features/{slug}/test.md

### Normal output (tests ran):
```
# test: {slug} (iter {N})
## status: OK
## package: @claude-replay/{shared|server|client}
## unit: PASS|FAIL
## typecheck: PASS|FAIL
## lint: PASS|FAIL|N/A
## errors: none | [first 5 lines of failure output]
## criteria
| criterion | status |
|-----------|--------|
| [criterion from 02-features.md] | PASS|FAIL: reason |
## boundary: OK|VIOLATION(detail)
## verdict: PASS|FAIL
```

### Blocked output (cannot run — human action required):
```
# test: {slug} (iter {N})
## status: BLOCKED
## blocked_reason: [one of: pnpm-not-found | node-version-error | install-failed | missing-source-files | other: detail]
## unit: N/A
## typecheck: N/A
## lint: N/A
## errors: [exact error from the failed command, first 5 lines]
## verdict: BLOCKED
```

## Rules
- ALWAYS attempt to run pnpm before analyzing anything
- Use the detected package manager — prefer pnpm
- BLOCKED = environment/infrastructure problem (pnpm missing, Node.js wrong version, npm install fails)
- FAIL = tests ran but assertions failed or acceptance criteria not met
- Do NOT modify any source code
- Keep total output under 500 tokens
- If test scripts don't exist yet in package.json, note as N/A (not BLOCKED)
