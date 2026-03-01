# dev: foundation (iter 1)

## files
- package.json (new) — workspace root with pnpm config, onlyBuiltDependencies for better-sqlite3/esbuild
- pnpm-workspace.yaml (new) — packages/* glob
- tsconfig.base.json (new) — strict mode, ES2022, NodeNext module resolution
- packages/shared/package.json (new) — @claude-replay/shared, ESM
- packages/shared/tsconfig.json (new) — extends base, composite
- packages/shared/vitest.config.ts (new)
- packages/shared/src/types/jsonl.ts (new) — JsonlRecord discriminated union, ContentBlock union, type guards
- packages/shared/src/types/api.ts (new) — all API request/response types for every endpoint
- packages/shared/src/utils/path-encoding.ts (new) — encodeProjectPath, decodeProjectPath, getProjectDisplayName
- packages/shared/src/constants/pricing.ts (new) — MODEL_PRICING record, getModelPricing, calculateCost
- packages/shared/src/index.ts (new) — barrel export
- packages/shared/src/utils/__tests__/path-encoding.test.ts (new) — 17 tests, all passing
- packages/server/package.json (new) — @claude-replay/server, express/better-sqlite3/cors deps
- packages/server/tsconfig.json (new) — extends base, node types, project reference to shared
- packages/server/vitest.config.ts (new)
- packages/server/src/db/schema.sql (new) — full schema: 7 tables, 8 indexes, FTS5 virtual table
- packages/server/src/db/connection.ts (new) — DatabaseConnection singleton, WAL mode, db.exec() for schema
- packages/server/src/index.ts (new) — Express placeholder on port 3001
- packages/server/src/db/__tests__/connection.test.ts (new) — 23 tests, all passing
- packages/client/package.json (new) — @claude-replay/client, react/vite deps
- packages/client/tsconfig.json (new) — extends base, bundler module resolution, DOM lib, jsx
- packages/client/vite.config.ts (new) — React plugin, /api and /ws proxy to :3001
- packages/client/index.html (new) — Google Fonts (Space Grotesk, IBM Plex Sans, JetBrains Mono), full CSS variable set from design system
- packages/client/src/main.tsx (new) — React 18 createRoot placeholder
- packages/client/src/App.tsx (new) — minimal placeholder, styled per design system

## notes
Key fix: SQL schema splitting via simple string split on `;` failed for multiline CREATE TABLE statements mixed with comment headers — switched to `db.exec(schema)` which handles the full SQL file correctly including comments and multiline statements. The `decodeProjectPath` function is documented as intentionally lossy (literal hyphens in directory names are indistinguishable from path separators after encoding).

## status: done (19/19 tasks)
