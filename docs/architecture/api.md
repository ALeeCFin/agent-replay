# API Reference

All API endpoints are served under `/api/` by the Express server on port 3001 (configurable via `PORT` environment variable). The server runs locally with no authentication.

## Endpoint Summary

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/health | Health check |
| GET | /api/projects | List all discovered projects |
| GET | /api/projects/:id/sessions | Paginated session list for a project |
| GET | /api/sessions/:id | Single session detail |
| GET | /api/sessions/:id/messages | Paginated messages with content blocks |
| GET | /api/sessions/:id/timeline | Lightweight timeline markers |
| POST | /api/scan | Scan ~/.claude/projects/ for sessions |
| POST | /api/import | Queue bulk import of sessions |
| POST | /api/import/session/:uuid | On-demand import of a single session |
| GET | /api/import/progress | SSE stream of import progress |
| GET | /api/search | FTS5 full-text search |
| GET | /api/sessions/:id/bookmarks | List bookmarks for a session |
| POST | /api/bookmarks | Create a bookmark |
| PATCH | /api/bookmarks/:id | Update bookmark note/color |
| DELETE | /api/bookmarks/:id | Delete a bookmark |
| GET | /api/sessions/:id/stats | Aggregate token/cost stats |
| GET | /api/sessions/:id/stats/per-message | Per-message cost array |
| GET | /api/sessions/:id/files | File activity summary |
| GET | /api/sessions/:id/errors | Detected errors |
| GET | /api/sessions/:id/export | Export conversation (md/html) |
| GET | /api/compare | Side-by-side session comparison |

## Key Flows

### Scan and Import Flow

```mermaid
sequenceDiagram
    participant Browser
    participant Server
    participant DB as SQLite
    participant FS as ~/.claude/projects/

    Browser->>Server: POST /api/scan
    Server->>FS: readdirSync(projectsDir)
    FS-->>Server: Directory entries
    Server->>DB: UPSERT projects
    loop Each project
        Server->>FS: Read sessions-index.json
        FS-->>Server: Session metadata
        Server->>DB: UPSERT sessions (pending)
    end
    Server-->>Browser: ScanResponse {projects_found, sessions_found}

    Browser->>Server: POST /api/import {all: true}
    Server-->>Browser: ImportResponse {queued, sessionIds}
    Browser->>Server: GET /api/import/progress (SSE)

    loop Each session
        Server->>FS: Stream JSONL file
        Server->>DB: BEGIN TRANSACTION
        Server->>DB: INSERT messages, blocks, FTS, file_activity, errors
        Server->>DB: COMMIT
        Server-->>Browser: SSE event {status: "importing", current, total}
    end
    Server-->>Browser: SSE event {status: "complete"}
```

### Browse Flow

```mermaid
sequenceDiagram
    participant Browser
    participant Server
    participant DB as SQLite

    Browser->>Server: GET /api/projects
    Server->>DB: SELECT * FROM projects
    DB-->>Server: ProjectRecord[]
    Server-->>Browser: ProjectListResponse

    Browser->>Server: GET /api/projects/1/sessions?limit=100
    Server->>DB: SELECT * FROM sessions WHERE project_id=1
    DB-->>Server: SessionRecord[]
    Server-->>Browser: PaginatedResponse<SessionRecord>

    Browser->>Server: GET /api/sessions/5/messages?limit=50&offset=0
    Server->>DB: SELECT messages + JOIN content_blocks
    DB-->>Server: Messages with blocks
    Server-->>Browser: PaginatedResponse<MessageRecord>

    Note over Browser: User scrolls down
    Browser->>Server: GET /api/sessions/5/messages?limit=50&offset=50
    Server-->>Browser: Next page of messages
```

### Search Flow

```mermaid
sequenceDiagram
    participant Browser
    participant Server
    participant DB as SQLite

    Browser->>Server: GET /api/search?q=error+handling&limit=20
    Server->>DB: SELECT FROM messages_fts MATCH 'error handling'
    DB-->>Server: Matching rowids
    Server->>DB: JOIN messages, sessions, projects for context
    DB-->>Server: SearchResultItem[]
    Server-->>Browser: PaginatedResponse<SearchResultItem>
```

## Request/Response Types

### Projects

**GET /api/projects** returns `ProjectRecord[]`:
```typescript
{
  id: number;
  encoded_path: string;    // e.g., "C--Users-ArnoldLee-Repo-Kohi"
  original_path: string;   // e.g., "C:\\Users\\ArnoldLee\\Repo\\Kohi"
  display_name: string;    // e.g., "Kohi"
  session_count: number;
  last_modified: string;   // ISO 8601
  created_at: string;      // ISO 8601
}
```

### Messages

**GET /api/sessions/:id/messages** returns `PaginatedResponse<MessageRecord>`:
```typescript
{
  items: MessageRecord[];  // Each includes content_blocks[]
  total: number;
  limit: number;           // Max 200
  offset: number;
}
```

Each `MessageRecord` includes:
- Token usage fields: `input_tokens`, `output_tokens`, `cache_read_tokens`, `cache_creation_tokens`
- Nested `content_blocks` array with block type, content, tool data

### Import

**POST /api/import** accepts:
```typescript
{ sessionIds: number[] }  // Specific sessions
// or
{ all: true }             // All pending/errored sessions
```

### Export

**GET /api/sessions/:id/export** accepts query params:
- `format`: `md` | `html` | `pdf` (pdf returns 501)
- `filters`: Comma-separated list of block types to exclude (e.g., `thinking,tool_use`)
- `includeMetadata`: `true` to include timestamps and token counts

## Error Response Format

All errors return:
```typescript
{
  error: string;       // Error category (e.g., "Bad Request", "Not Found")
  message: string;     // Human-readable description
  statusCode: number;  // HTTP status code
}
```

## CORS and Security

- CORS is enabled for all origins (local development)
- No authentication (the server only runs locally)
- The WebSocket endpoint validates localhost-only origins
- Terminal sessions validate project paths against the database before spawning
