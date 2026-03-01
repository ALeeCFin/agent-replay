# review: scanner-importer
## verdict: CHANGES_REQUESTED
## score: 6
## quality_score: 73
## security: PASS
## data_safety: PASS
## requirements: FAIL
## test_coverage: FAIL
## architecture: FAIL
## design_system: N/A
## issues:
- REQUIREMENT: `projectsRouter.get("/")` in `packages/server/src/routes/projects.ts:20` resolves to `GET /api/` instead of `GET /api/projects`. Must be `projectsRouter.get("/projects", ...)` to match the spec endpoint.
- ARCHITECTURE: All data-reading routes (projects.ts, sessions.ts, messages.ts, timeline.ts, search.ts) call `db.prepare()` directly in route handlers. Acceptance criteria requires route handler -> service/query -> DB layer with no direct `db.prepare()` in route files.
- QUALITY: `packages/server/src/importer/session-importer.ts` is 769 lines (limit: 400). `processJsonlFile` spans ~358 lines and `flushBatch` spans ~200 lines (limit: 40 per function). Must be decomposed into smaller functions/modules.
- TEST_COVERAGE: No route handler tests exist (`packages/server/src/routes/__tests__/` is absent). Routes are untested for request/response behavior, validation, and error handling.
- QUALITY: `generateMarkdown` in `packages/server/src/routes/export.ts` is ~70 lines (limit: 40).
- MINOR: Sessions and compare routes expose `jsonl_path` (absolute filesystem path) in API responses. Low risk for local tool but worth noting.
