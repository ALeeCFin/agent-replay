# feedback: scanner-importer (iter 2)
## fix:
- Decompose `discoverSessions` (134 lines) in session-discovery.ts into smaller functions: separate index parsing, JSONL fallback scanning, session upserting
- Decompose `processJsonlFile` (77 lines) in session-importer.ts — extract loop body helpers
- Decompose `importSession` (48 lines) in session-importer.ts — extract setup/teardown
- Decompose `writeUserMessage` (59 lines) in batch-writer.ts
- Decompose `writeAssistantMessage` (48 lines) in batch-writer.ts
- Decompose `scanProjects` (64 lines) in project-scanner.ts — extract directory reading, project upserting
- Decompose `getSessionStats` (64 lines) in stats-queries.ts — extract individual stat queries
- Remove duplicate `getSessionByUuid` and `getPendingOrErroredSessionIds` from scan-queries.ts — import from session-queries.ts instead
- ALL functions must be under 40 lines
## files:
- packages/server/src/scanner/session-discovery.ts
- packages/server/src/scanner/project-scanner.ts
- packages/server/src/importer/session-importer.ts
- packages/server/src/importer/batch-writer.ts
- packages/server/src/services/stats-queries.ts
- packages/server/src/services/scan-queries.ts
