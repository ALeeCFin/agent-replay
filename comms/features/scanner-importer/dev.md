# dev: scanner-importer (iter 1)

## files
- packages/server/src/scanner/project-scanner.ts (new)
- packages/server/src/scanner/session-discovery.ts (new)
- packages/server/src/importer/jsonl-parser.ts (new)
- packages/server/src/importer/session-importer.ts (new)
- packages/server/src/services/error-detector.ts (new)
- packages/server/src/routes/projects.ts (new)
- packages/server/src/routes/sessions.ts (new)
- packages/server/src/routes/messages.ts (new)
- packages/server/src/routes/timeline.ts (new)
- packages/server/src/routes/scan.ts (new)
- packages/server/src/routes/search.ts (new)
- packages/server/src/routes/bookmarks.ts (new)
- packages/server/src/routes/stats.ts (new)
- packages/server/src/routes/files.ts (new)
- packages/server/src/routes/errors.ts (new)
- packages/server/src/routes/export.ts (new)
- packages/server/src/routes/compare.ts (new)
- packages/server/src/index.ts (updated — wires all routes)
- packages/server/src/scanner/__tests__/project-scanner.test.ts (new)
- packages/server/src/importer/__tests__/jsonl-parser.test.ts (new)
- packages/server/src/importer/__tests__/session-importer.test.ts (new)
- packages/server/src/services/__tests__/error-detector.test.ts (new)

## notes
Full scanner-importer pipeline implemented: project scanner with upsert idempotency, session-discovery with sessions-index.json parsing + JSONL fallback, streaming JSONL parser that skips progress/file-history records and tolerates malformed lines, session importer with message.id deduplication for multi-line assistant turns, batched transactions of 100, FTS population, file activity extraction, error detection with bash pattern matching and retry detection, and all 12 Express route modules wired into index.ts including SSE progress stream.

## status: done (all tasks complete)
- scanProjects(), discoverSessions() — done
- parseJsonlFile() async generator — done
- importSession() with deduplication, batching, file activity, error detection — done
- detectErrors(), detectRetryPatterns() — done
- All API routes: projects, sessions, messages, timeline, scan, import (SSE), search, bookmarks, stats, files, errors, export, compare — done
- pnpm test: 67/67 passing, tsc --noEmit: 0 errors
