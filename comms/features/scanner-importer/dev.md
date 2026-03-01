# dev: scanner-importer (iter 3)
## files
- packages/server/src/scanner/session-discovery.ts (refactored)
- packages/server/src/scanner/project-scanner.ts (refactored)
- packages/server/src/importer/session-importer.ts (refactored)
- packages/server/src/importer/batch-writer.ts (refactored)
- packages/server/src/services/stats-queries.ts (refactored)
- packages/server/src/services/scan-queries.ts (refactored — removed duplicates, re-exports from session-queries.ts)
## notes: All functions decomposed to under 40 lines by extracting helpers (index parsing, fallback scanning, upsert helpers, record handlers, token accumulators). Duplicate `getSessionByUuid`/`getPendingOrErroredSessionIds` removed from scan-queries.ts and re-exported from session-queries.ts.
## status: done (8/8 tasks)
