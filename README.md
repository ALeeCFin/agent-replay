# Agent Replay

A local web app to browse, replay, and analyze past Claude Code sessions. Import your conversation transcripts from `~/.claude/projects/`, explore them with a rich UI, and use an embedded Claude Code terminal to ask questions about highlighted conversation excerpts.

## Features

- **Conversation Replay** — Virtualized message list with syntax-highlighted code blocks, collapsible thinking/tool-use blocks, markdown rendering, content type filtering, and a timeline scrubber
- **Embedded Terminal** — xterm.js terminal running Claude Code CLI via WebSocket + node-pty. Highlight text in a conversation, press `Ctrl+Shift+A` to send it to the terminal as context
- **Inline Diff View** — Side-by-side or unified diffs for Edit/Write tool calls, with syntax highlighting
- **Bookmarks & Annotations** — Pin messages with color-coded bookmarks and notes, visible on the timeline and in a sidebar panel
- **Cost & Token Dashboard** — Per-session and per-message token usage, estimated USD cost, cache hit rates, model breakdown, and a cost-per-turn sparkline
- **Error Detection** — Automatic detection of tool errors, failed bash commands, permission denials, and retry patterns. Red markers on the timeline, collapsible error summary
- **In-Conversation Search** — `Ctrl+F` with real-time match highlighting, match counter, and auto-expansion of collapsed blocks
- **File Activity Sidebar** — Every file touched during a session, grouped by action (read/edit/write/reference), with mini heatmaps and frequency badges
- **Export** — Export conversations as Markdown or HTML with filter-aware scope (exclude thinking blocks, tool calls, etc.)
- **Session Comparison** — Side-by-side split view of two sessions with optional synced scrolling and stats comparison
- **Keyboard-First Navigation** — 18 shortcuts: `j`/`k` message nav, `u`/`a` type jumps, `e` error jump, `b` bookmark jump, `Space` expand/collapse, `?` shortcuts overlay
- **Full-Text Search** — Cross-session FTS5 search across all imported conversations
- **Smart Time Gaps** — Visual dividers showing pauses between messages (30s to hours)

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Monorepo | pnpm workspaces |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Shadcn/ui |
| State | Zustand (client), TanStack Query (server data) |
| Virtual Scroll | TanStack Virtual |
| Split Panes | Allotment |
| Terminal | xterm.js + node-pty |
| Markdown | react-markdown + remark-gfm |
| Code Highlighting | Prism (react-syntax-highlighter) |
| Diff Rendering | react-diff-viewer-continued |
| Backend | Node.js, Express, TypeScript |
| Database | SQLite (better-sqlite3), FTS5 |

## Prerequisites

- Node.js 18+
- pnpm: `npm install -g pnpm`
- Claude Code CLI: `npm install -g @anthropic-ai/claude-code` (for the embedded terminal)

## Getting Started

```bash
# Install dependencies
pnpm install

# Start the development server (backend on :3001, frontend on :5173)
pnpm --filter @claude-replay/server dev &
pnpm --filter @claude-replay/client dev

# Or build for production
pnpm build
```

Once running:

1. The app scans `~/.claude/projects/` for conversation transcripts
2. Click **Scan** to discover projects and sessions
3. Click a session to import and view it
4. Browse, search, bookmark, and analyze your conversations

## Project Structure

```
packages/
  shared/          @claude-replay/shared — TypeScript types, path utilities, pricing constants
  server/          @claude-replay/server — Express API, SQLite, JSONL parser, WebSocket terminal
  client/          @claude-replay/client — React UI with all components and hooks
docs/
  help/            User-facing help documentation (11 pages)
  architecture/    Technical architecture docs with Mermaid diagrams (7 pages)
```

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `j` / `k` | Next / previous message |
| `u` / `a` | Jump to next user / assistant message |
| `e` / `b` | Jump to next error / bookmark |
| `/` | Open in-conversation search |
| `Space` | Expand/collapse current tool blocks |
| `Shift+Space` | Expand/collapse all tool blocks |
| `[` / `]` | Previous / next session |
| `Ctrl+Shift+A` | Send selection to terminal |
| `Ctrl+B` | Toggle bookmark |
| `Ctrl+D` | Toggle cost dashboard |
| `Ctrl+E` | Toggle file activity sidebar |
| `Ctrl+F` | In-conversation search |
| `Ctrl+Shift+F` | Global cross-session search |
| `Ctrl+Shift+C` | Copy selected as markdown |
| `?` | Show shortcuts overlay |
| `Esc` | Close overlay/search/dialog |

## API

21 REST endpoints covering projects, sessions, messages (paginated), scan/import (with SSE progress), FTS5 search, bookmarks CRUD, cost stats, file activity, error detection, export, and session comparison. See `docs/architecture/api.md` for the full reference.

## Testing

```bash
pnpm test          # Run all tests (307 total)
pnpm typecheck     # TypeScript strict mode check
```

## License

MIT
