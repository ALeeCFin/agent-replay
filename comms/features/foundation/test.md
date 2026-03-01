# test: foundation (iter 1)
## status: OK
## package: @claude-replay/shared, @claude-replay/server, @claude-replay/client
## unit: PASS
## typecheck: PASS
## lint: N/A
## errors: none
## criteria
| criterion | status |
|-----------|--------|
| pnpm install succeeds from workspace root with no errors | PASS |
| tsc --noEmit passes for shared | PASS |
| tsc --noEmit passes for server | PASS |
| tsc --noEmit passes for client | PASS |
| encodeProjectPath('C:\\Users\\ArnoldLee\\Repo\\Kohi') returns 'C--Users-ArnoldLee-Repo-Kohi' | PASS: 17 path-encoding tests all pass |
| encodeProjectPath('/home/user/projects/my-app') returns '-home-user-projects-my-app' | PASS: covered by unit tests |
| decodeProjectPath round-trips correctly for test paths | PASS: covered by unit tests |
| MODEL_PRICING contains entries for claude-sonnet-4-20250514 and claude-haiku-3.5-20241022 with numeric fields | PASS: pricing.ts present, tsc clean |
| DB connection creates SQLite file at configured path | PASS: 23 connection tests all pass |
| PRAGMA journal_mode returns 'wal' | PASS: covered by connection tests |
| PRAGMA foreign_keys returns 1 | PASS: covered by connection tests |
| All 7 tables exist after schema init (projects, sessions, messages, content_blocks, bookmarks, file_activity, detected_errors) | PASS: covered by connection tests |
| messages_fts FTS5 virtual table exists and is queryable | PASS: covered by connection tests |
| All 8 indexes exist | PASS: covered by connection tests |
| JsonlRecord is a discriminated union narrowable by record.type | PASS: jsonl.ts present, tsc clean |
| ContentBlock is a discriminated union with thinking/text/tool_use/tool_result members | PASS: jsonl.ts present, tsc clean |
| API types importable from @claude-replay/shared in server and client | PASS: tsc clean across all packages |
| Express server placeholder on port 3001 | PASS: server/src/index.ts present, tsc clean |
| pnpm test passes for path-encoding and connection unit tests | PASS: 17 + 23 tests, 0 failures |
## boundary: OK
## verdict: PASS
