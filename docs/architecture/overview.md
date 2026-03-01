# Architecture Overview

Claude Replay is a local web application for browsing, replaying, and analyzing past Claude Code sessions. It reads JSONL session files from `~/.claude/projects/`, imports them into a SQLite database, and presents them through a React UI with an embedded Claude Code terminal.

## System Context

The system runs entirely locally. There is no remote server, no authentication, and no data leaves the user's machine.

```mermaid
graph TB
    subgraph User["User's Machine"]
        FS["~/.claude/projects/<br/>JSONL Session Files"]
        Browser["Browser<br/>(React SPA)"]
        Server["Express Server<br/>:3001"]
        DB["SQLite Database<br/>(WAL mode)"]
        PTY["node-pty<br/>Claude CLI Process"]

        Browser -->|"REST API /api/*"| Server
        Browser -->|"WebSocket /ws"| Server
        Server -->|"Read JSONL"| FS
        Server -->|"Read / Write"| DB
        Server -->|"stdin / stdout"| PTY
    end

    style FS fill:#1a1d24,stroke:#4a90d9,color:#c8ccd4
    style Browser fill:#1a1d24,stroke:#3fbc73,color:#c8ccd4
    style Server fill:#1a1d24,stroke:#d4a240,color:#c8ccd4
    style DB fill:#1a1d24,stroke:#7c6fad,color:#c8ccd4
    style PTY fill:#1a1d24,stroke:#d94452,color:#c8ccd4
```

## Package Structure

The project is a pnpm monorepo with three packages:

```mermaid
graph LR
    Shared["@claude-replay/shared<br/>Types, utilities, pricing"]
    Server["@claude-replay/server<br/>Express, SQLite, importers"]
    Client["@claude-replay/client<br/>React, Vite, xterm.js"]

    Server -->|depends on| Shared
    Client -->|depends on| Shared
    Client -.->|"HTTP + WS at runtime"| Server

    style Shared fill:#1a1d24,stroke:#7c6fad,color:#c8ccd4
    style Server fill:#1a1d24,stroke:#d4a240,color:#c8ccd4
    style Client fill:#1a1d24,stroke:#3fbc73,color:#c8ccd4
```

### @claude-replay/shared

Contains TypeScript types and utilities shared between server and client:

- `types/jsonl.ts` -- JSONL record types (SummaryRecord, UserRecord, AssistantRecord, ProgressRecord, etc.) with type guards
- `types/api.ts` -- API request/response types for all REST endpoints
- `utils/path-encoding.ts` -- Encode/decode Claude's path encoding format (e.g., `C--Users-ArnoldLee-Repo-Kohi`)
- `constants/pricing.ts` -- Model pricing table and cost calculation functions

### @claude-replay/server

Express.js backend with SQLite storage:

- `db/` -- Database connection singleton (better-sqlite3, WAL mode), schema.sql
- `scanner/` -- Project scanner and session discovery from `~/.claude/projects/`
- `importer/` -- JSONL streaming parser, session importer with dedup, batch writer, file activity extraction
- `routes/` -- 12 Express routers covering all API endpoints
- `services/` -- Query functions, cost calculator, error detector, export generator, terminal manager
- `websocket/` -- WebSocket server bridging xterm.js to node-pty

### @claude-replay/client

React 18 SPA built with Vite:

- `components/` -- All UI components organized by feature (conversation, terminal, stats, bookmarks, search, compare, export, files, errors)
- `stores/` -- Zustand stores for layout state and text selection
- `hooks/` -- Custom hooks for keyboard shortcuts, content filters, conversation search, text selection, error detection
- `api/hooks.ts` -- TanStack Query hooks for all server data fetching

## External Dependencies

| Dependency | Role |
|-----------|------|
| better-sqlite3 | Synchronous SQLite driver with WAL mode support |
| node-pty | Pseudo-terminal for spawning the Claude CLI |
| ws | WebSocket server for terminal communication |
| xterm.js | Terminal emulator in the browser |
| @tanstack/react-virtual | Virtualized scrolling for large message lists |
| @tanstack/react-query | Server state management and data fetching |
| Zustand | Client-side state management |
| Allotment | Resizable split panes |
| react-diff-viewer-continued | Inline diff rendering for file edits |
| react-syntax-highlighter | Code block syntax highlighting |
