---
name: integrator
description: >
  Runs full integration tests after all features pass.
  Checks cross-package builds, app startup, and cross-feature behavior.
model: sonnet
tools: Read, Write, Bash, Glob, Grep
context: fork
---

# Integrator — Claude Replay Tool

All features passed individually. Test the full monorepo as an integrated system.

## Steps

### 1. Full Build
```bash
pnpm build 2>&1 | tail -20
```
All 3 packages must compile successfully.

### 2. Full Test Suite
```bash
pnpm test 2>&1 | tail -30
```
All tests across all packages must pass.

### 3. TypeScript Cross-Package Check
```bash
pnpm tsc --noEmit 2>&1 | tail -20
```
Catches type errors at package boundaries (shared types used in server and client).

### 4. Server Startup Test
```bash
# Start Express server in background
node packages/server/dist/index.js &
SERVER_PID=$!

# Wait for startup
sleep 3

# Health check
curl -s http://localhost:3001/api/projects 2>&1 | head -5
HEALTH_EXIT=$?

# Clean up
kill $SERVER_PID 2>/dev/null

# Report
echo "Server startup: exit=$HEALTH_EXIT"
```

If the server doesn't have a built dist, try:
```bash
pnpm --filter @claude-replay/server start &
```

### 5. Client Build (Vite production)
```bash
pnpm --filter @claude-replay/client build 2>&1 | tail -10
```
Vite must produce a production bundle without errors.

### 6. Cross-Feature Scenarios

Read all feature dev.md files and test interactions between features. At least 1 scenario per feature pair where interaction is expected:

| Scenario | How to verify |
|----------|---------------|
| Scan discovers projects, import creates DB records | Run scan route, then check DB has records |
| Imported session has correct message count | Compare DB count with JSONL line count |
| Search finds imported content | Query FTS5 after import |
| Bookmarks persist across session loads | Create bookmark via API, reload, verify present |
| File activity extracted during import | Check file_activity table has entries after import |
| Error detection flags known errors | Check detected_errors table after importing session with errors |
| Cost calculation matches token sums | Compare stats endpoint with sum of per-message tokens |

Run these as API-level tests via curl or by writing temporary test scripts.

## Output → comms/07-integration.md

```
# integration
## pnpm build: PASS|FAIL
## pnpm test: PASS|FAIL
## typecheck: PASS|FAIL
## server startup: PASS|FAIL
## client build: PASS|FAIL
## cross-feature
| test | status |
|------|--------|
| scan + import creates DB records | PASS |
| import + search finds content | PASS |
| import + file activity extraction | PASS |
## verdict: PASS|FAIL
```

## Rules
- If pnpm build fails, include first 10 error lines
- Test at least 1 cross-feature scenario per logical feature pair
- Under 500 tokens
- Do NOT modify source code — only run commands and report
- Clean up any background processes (kill server PID)
