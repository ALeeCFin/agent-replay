# feedback: scanner-importer (iter 1)
## fix:
- Fix project route path: `projectsRouter.get("/")` should resolve to `GET /api/projects` — verify the mount path in index.ts or change the route path
- Extract all `db.prepare()` calls from route handlers into service/query modules (e.g. `services/project-queries.ts`, `services/session-queries.ts`, etc.). Route handlers should only call service functions.
- Decompose `session-importer.ts` (769 lines) into smaller modules: split `processJsonlFile` (~358 lines) and `flushBatch` (~200 lines) into focused functions under 40 lines each. Consider separate files for batch processing, FTS population, file activity extraction.
- Decompose `generateMarkdown` in `export.ts` (~70 lines) into smaller functions under 40 lines each
- Add route handler tests in `packages/server/src/routes/__tests__/` — at minimum test request/response shapes, validation, and error cases for the core routes (projects, sessions, messages, search, scan)
## files:
- packages/server/src/routes/projects.ts
- packages/server/src/routes/sessions.ts
- packages/server/src/routes/messages.ts
- packages/server/src/routes/timeline.ts
- packages/server/src/routes/search.ts
- packages/server/src/routes/stats.ts
- packages/server/src/routes/files.ts
- packages/server/src/routes/errors.ts
- packages/server/src/routes/export.ts
- packages/server/src/routes/compare.ts
- packages/server/src/routes/bookmarks.ts
- packages/server/src/importer/session-importer.ts
- packages/server/src/index.ts
- packages/server/src/services/ (new query modules)
- packages/server/src/routes/__tests__/ (new test files)
