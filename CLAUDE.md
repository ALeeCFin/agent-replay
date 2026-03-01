# Claude Replay Tool

## Project
- Claude Conversation Replay & Review Tool — local web app to browse, replay, and analyze past Claude Code sessions
- See plan.md for full specification

## Tech Stack
- pnpm monorepo: @claude-replay/shared, @claude-replay/server, @claude-replay/client
- Frontend: React 18, TypeScript, Vite, Tailwind CSS, Shadcn/ui, Zustand, TanStack Query/Virtual
- Backend: Node.js, Express, TypeScript, SQLite (better-sqlite3), FTS5
- Terminal: xterm.js + node-pty via WebSocket

## Conventions
- TypeScript strict mode, no `any`
- Functional React components, hooks only
- SQLite prepared statements, parameterized queries
- Zustand for state, TanStack Query for server data

## Orchestrator Protocol
- Agent comms via comms/*.md (concise, <500 tokens each)
- Code in packages/ following pnpm workspace conventions
- Tests via pnpm test (vitest)
- Git commit after each iteration
- Features developed sequentially
