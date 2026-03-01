# Data Flow

This document describes the end-to-end data flow from raw JSONL files on disk to rendered conversation in the browser.

## High-Level Flow

```mermaid
graph TD
    JSONL["~/.claude/projects/<br/>JSONL files + sessions-index.json"]
    Scanner["Project Scanner<br/>readdirSync + statSync"]
    Discovery["Session Discovery<br/>Parse sessions-index.json"]
    Parser["JSONL Parser<br/>Streaming line-by-line"]
    Importer["Session Importer<br/>Dedup + batch insert"]
    SQLite["SQLite Database<br/>7 tables + FTS5"]
    API["Express REST API<br/>12 route modules"]
    SSE["SSE Progress Stream<br/>/api/import/progress"]
    React["React UI<br/>TanStack Query + Virtual"]

    JSONL --> Scanner
    Scanner -->|"Upserts projects"| SQLite
    JSONL --> Discovery
    Discovery -->|"Upserts sessions"| SQLite
    JSONL --> Parser
    Parser --> Importer
    Importer -->|"Batch INSERTs<br/>in transactions"| SQLite
    Importer -->|"Progress events"| SSE
    SQLite --> API
    API -->|"JSON responses"| React
    SSE -->|"Real-time progress"| React

    style JSONL fill:#1a1d24,stroke:#4a90d9,color:#c8ccd4
    style SQLite fill:#1a1d24,stroke:#7c6fad,color:#c8ccd4
    style React fill:#1a1d24,stroke:#3fbc73,color:#c8ccd4
```

## Scanning Path

1. **POST /api/scan** triggers `scanProjects()`
2. `project-scanner.ts` reads `~/.claude/projects/` with `readdirSync`
3. Each subdirectory is decoded from the encoded path format (e.g., `C--Users-ArnoldLee-Repo-Kohi` becomes `C:\Users\ArnoldLee\Repo\Kohi`)
4. Projects are upserted into the `projects` table using `ON CONFLICT DO UPDATE`
5. `session-discovery.ts` reads each project's `sessions-index.json` and discovers JSONL files
6. Sessions are upserted into the `sessions` table with `import_status = 'pending'`
7. The scan response returns the count of discovered projects and sessions

## Import Path

```mermaid
graph TD
    Trigger["POST /api/import<br/>or on-demand click"]
    SetStatus["Set import_status = 'importing'"]
    ClearOld["DELETE old messages<br/>for this session"]
    Stream["Stream JSONL line by line<br/>parseJsonlFile()"]
    Skip["Skip progress &<br/>file-history-snapshot"]
    Group["Group assistant lines<br/>by message.id"]
    Batch["Batch items<br/>(100 per transaction)"]
    Flush["Flush batch<br/>(transactional INSERT)"]
    FTS["Insert into FTS5<br/>messages_fts"]
    FileAct["Extract file activity<br/>from tool_use blocks"]
    Errors["Detect errors<br/>in tool_result blocks"]
    Finalize["Set import_status = 'complete'<br/>Update message_count"]

    Trigger --> SetStatus
    SetStatus --> ClearOld
    ClearOld --> Stream
    Stream --> Skip
    Skip --> Group
    Group --> Batch
    Batch --> Flush
    Flush --> FTS
    Flush --> FileAct
    Flush --> Errors
    Flush -->|"More records?"| Stream
    Flush -->|"Done"| Finalize

    style Trigger fill:#1a1d24,stroke:#d4a240,color:#c8ccd4
    style Finalize fill:#1a1d24,stroke:#3fbc73,color:#c8ccd4
```

1. Import is triggered by **POST /api/import** (bulk) or **POST /api/import/session/:uuid** (on-demand)
2. `session_importer.ts` fetches the session row, marks status as `importing`
3. Old messages are deleted (re-import is idempotent)
4. `jsonl-parser.ts` streams the JSONL file line by line using Node.js `readline`
5. Progress and file-history-snapshot records are skipped
6. Assistant messages are grouped by `message.id` -- multiple JSONL lines with the same ID are merged into one message with accumulated content blocks
7. Processed records are batched in groups of 100
8. Each batch is flushed in a SQLite transaction that:
   - Inserts the message row
   - Inserts content blocks
   - Inserts FTS5 entries for searchable text
   - Extracts file activity from tool_use blocks
   - Detects errors in tool_result blocks
9. Progress events are emitted via SSE to connected clients
10. On completion, `import_status` is set to `complete` with the final message count

## Query Path

When the user selects a session in the sidebar:

1. `useSession(id)` fetches session metadata via **GET /api/sessions/:id**
2. `useSessionMessages(id)` fetches paginated messages via **GET /api/sessions/:id/messages?limit=50&offset=0**
3. Each message includes its `content_blocks` array joined from the database
4. TanStack Virtual renders only the visible messages (with 5-row overscan)
5. As the user scrolls near the bottom, `useInfiniteQuery` fetches the next page automatically
6. Additional data (timeline, bookmarks, stats, errors, file activity) is fetched in parallel via separate queries

## SSE Progress Stream

The **GET /api/import/progress** endpoint establishes a Server-Sent Events connection. During import, progress callbacks emit events with:

- `sessionId` and `sessionUuid`
- Current message count processed
- Status (`importing` or `complete` or `error`)
- Human-readable progress message

A 15-second keepalive comment prevents connection timeouts.
