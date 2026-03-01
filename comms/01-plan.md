# Plan

## Summary
Build a local web app to browse, replay, and analyze past Claude Code JSONL sessions with an embedded interactive terminal and ten enhanced analysis features.

## Features

- **Foundation**: pnpm monorepo scaffolding with shared types, path encoding utilities, pricing constants, and SQLite schema (WAL mode, all tables including bookmarks/file_activity/detected_errors/FTS5)
- **Scanner + Importer**: Stream-parse ~/.claude/projects/ directory, discover sessions via sessions-index.json, deduplicate multi-line assistant messages by message.id, extract file activity and detect errors during import, expose SSE progress stream
- **Express API**: Routes for projects, sessions, paginated messages, timeline, scan/import, search (FTS5), bookmarks CRUD, stats, files, errors, export, and session compare
- **Conversation Replay UI**: Vite + React + Tailwind + Shadcn/ui shell with virtualized message list (TanStack Virtual), sidebar navigation, UserMessage/AssistantMessage/ThinkingBlock/ToolUseBlock/CodeBlock renderers, content-type filter toolbar, timeline scrubber, and smart time-gap dividers
- **Terminal Pane + Highlight Workflow**: xterm.js embedded terminal bridged to node-pty via WebSocket, text-selection tracking hook, Ctrl+Shift+A to stage highlighted context, HighlightPreview banner, auto-inject prompt into terminal stdin
- **Enhanced Batch 1**: Inline diff view for Edit/Write tool_use blocks (react-diff-viewer-continued), bookmarks and annotations with timeline markers, Cmd+F in-conversation search with live match highlighting, and full keyboard-first navigation (j/k/u/a/e/b/Space/shortcuts overlay)
- **Enhanced Batch 2**: Cost and token dashboard with sparkline chart (per-message cost, cache rates, model breakdown), error detection UI (red timeline markers, error summary banner, error filter chip), file activity sidebar with heatmap and click-to-jump, and Markdown/HTML/PDF export respecting active content filters
- **Session Comparison + Polish**: Side-by-side session compare with optional synced scroll and stats bar, dynamic pane management (Allotment), on-demand import for unimported sessions, error/loading states, and performance validation against the 101 MB reference session

## Stack
pnpm workspaces, React 18, TypeScript, Vite, Tailwind CSS, Shadcn/ui, Zustand, TanStack Query, TanStack Virtual, Allotment, xterm.js, node-pty, react-markdown, react-syntax-highlighter, react-diff-viewer-continued, Express, better-sqlite3, SQLite FTS5

## Risks

- **Large JSONL file performance (101 MB+)**: Use streaming line-by-line parser (never load full file into memory), batch DB inserts in transactions of 100 records, paginate API responses at 50 messages per page, and rely on TanStack Virtual for O(1) rendering regardless of message count
- **node-pty security**: Restrict pty spawning to the claude CLI binary only, validate all WebSocket messages server-side, run the pty process with the user's own OS privileges (no elevation), and sandbox the working directory
- **SQLite concurrency**: Enable WAL journal mode so reads never block writes, use a single better-sqlite3 singleton, serialize all import writes through one connection, and keep API queries read-only where possible
- **Cross-platform path handling**: Centralize all path encode/decode logic in shared/utils/path-encoding.ts, use Node path.join consistently, test the Windows-specific separator-to-dash encoding (C:\Users\... -> C--Users-...) against the real ~/.claude/projects/ directory on the target machine
