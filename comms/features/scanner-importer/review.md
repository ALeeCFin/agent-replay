# review: scanner-importer
## verdict: CHANGES_REQUESTED
## score: 7
## quality_score: 78
## security: PASS
## data_safety: PASS
## requirements: PASS
## test_coverage: PASS
## architecture: PASS
## design_system: N/A
## issues:
- `discoverSessions` in `packages/server/src/scanner/session-discovery.ts` (lines 72-206) is 134 lines, over 3x the 40-line limit. Must decompose into smaller functions (e.g., separate parsing, upsert logic, fallback scanning).
- `processJsonlFile` in `packages/server/src/importer/session-importer.ts` (lines 144-221) is 77 lines, nearly 2x the limit. Extract inner helper functions to top-level or split the main loop body.
- `importSession` in `packages/server/src/importer/session-importer.ts` (lines 235-283) is 48 lines, over the 40-line limit.
- `writeUserMessage` in `packages/server/src/importer/batch-writer.ts` (lines 85-144) is 59 lines, over the 40-line limit.
- `writeAssistantMessage` in `packages/server/src/importer/batch-writer.ts` (lines 215-263) is 48 lines, over the limit.
- `scanProjects` in `packages/server/src/scanner/project-scanner.ts` (lines 31-95) is 64 lines, over the limit.
- `getSessionStats` in `packages/server/src/services/stats-queries.ts` (lines 37-101) is 64 lines, over the limit.
- Duplicate functions: `getSessionByUuid` and `getPendingOrErroredSessionIds` are identically defined in both `packages/server/src/services/scan-queries.ts` and `packages/server/src/services/session-queries.ts`. One should import from the other.
- Iteration 1 fixes 1-5 all verified as applied. Security, data safety, requirements, tests, and architecture all pass.
