# Database Architecture

The application uses SQLite via `better-sqlite3` with WAL (Write-Ahead Logging) mode for concurrent read access during imports.

## Connection Management

`db/connection.ts` implements a singleton pattern. The `DatabaseConnection` class lazily creates a single `better-sqlite3` instance on first access. It:

1. Creates the data directory if it does not exist
2. Opens the SQLite file (default: `./data/claude-replay.db`)
3. Enables WAL journal mode for concurrent reads during writes
4. Enables foreign key enforcement
5. Runs `schema.sql` using `IF NOT EXISTS` clauses for idempotent initialization

The database path can be overridden with the `DB_PATH` environment variable.

## Entity-Relationship Diagram

```mermaid
erDiagram
    projects ||--o{ sessions : "has many"
    sessions ||--o{ messages : "has many"
    sessions ||--o{ bookmarks : "has many"
    sessions ||--o{ file_activity : "has many"
    sessions ||--o{ detected_errors : "has many"
    messages ||--o{ content_blocks : "has many"
    messages ||--o{ bookmarks : "on message"
    messages ||--o{ file_activity : "on message"
    messages ||--o{ detected_errors : "on message"

    projects {
        INTEGER id PK
        TEXT encoded_path UK
        TEXT original_path
        TEXT display_name
        INTEGER session_count
        TEXT last_modified
        TEXT created_at
    }

    sessions {
        INTEGER id PK
        INTEGER project_id FK
        TEXT session_uuid UK
        TEXT jsonl_path
        TEXT summary
        TEXT first_prompt
        INTEGER message_count
        TEXT git_branch
        TEXT created_at
        TEXT modified_at
        TEXT import_status
        TEXT import_error
        INTEGER file_size_bytes
        TEXT imported_at
    }

    messages {
        INTEGER id PK
        INTEGER session_id FK
        TEXT message_api_id
        TEXT uuid
        TEXT parent_uuid
        TEXT type
        TEXT role
        INTEGER sequence_num
        TEXT timestamp
        TEXT content_text
        TEXT content_json
        TEXT model
        INTEGER is_sidechain
        TEXT cwd
        TEXT git_branch
        INTEGER input_tokens
        INTEGER output_tokens
        INTEGER cache_read_tokens
        INTEGER cache_creation_tokens
    }

    content_blocks {
        INTEGER id PK
        INTEGER message_id FK
        INTEGER block_index
        TEXT block_type
        TEXT text_content
        TEXT thinking_text
        TEXT tool_name
        TEXT tool_input_json
        TEXT tool_use_id
        TEXT tool_result_content
        INTEGER is_error
    }

    bookmarks {
        INTEGER id PK
        INTEGER session_id FK
        INTEGER message_id FK
        INTEGER message_id_end FK
        TEXT note
        TEXT color
        TEXT created_at
    }

    file_activity {
        INTEGER id PK
        INTEGER session_id FK
        INTEGER message_id FK
        TEXT file_path
        TEXT action
        INTEGER sequence_num
        TEXT tool_use_id
    }

    detected_errors {
        INTEGER id PK
        INTEGER session_id FK
        INTEGER message_id FK
        INTEGER block_id FK
        TEXT error_type
        TEXT summary
        INTEGER sequence_num
    }
```

## Table Details

### projects

Stores discovered project directories. The `encoded_path` column holds the directory name as found in `~/.claude/projects/` (e.g., `C--Users-ArnoldLee-Repo-Kohi`). The `original_path` is the decoded filesystem path. Uses `ON CONFLICT(encoded_path) DO UPDATE` for upsert during scans.

### sessions

One row per JSONL session file. The `import_status` column tracks the lifecycle: `pending` -> `importing` -> `complete` (or `error`). The `session_uuid` matches the JSONL filename. `message_count` is updated after import completes.

### messages

Stores deduplicated messages. The `message_api_id` column holds the API-level message ID used to group multiple JSONL lines into a single assistant message. `content_text` holds extracted plain text for FTS indexing. `content_json` holds the raw JSON content array for full fidelity.

### content_blocks

Individual content blocks within a message (thinking, text, tool_use, tool_result). The `tool_use_id` column links tool_use and tool_result blocks across messages. `is_error` flags tool results that indicate failures.

### bookmarks

User-created bookmarks with optional notes and color labels. Supports range bookmarks via `message_id_end`. Cascading deletes ensure cleanup when sessions are removed.

### file_activity

Tracks which files were touched and how. Actions include: `read`, `edit`, `write`, `bash_ref`, `glob`, `grep`. Populated during import by parsing tool_use block inputs.

### detected_errors

Errors detected during import: `tool_error` (explicit is_error flag), `bash_nonzero` (error patterns in bash output), `permission_denied`, and `retry` (same tool called 3+ times on same file).

## Index Strategy

| Index | Table | Columns | Purpose |
|-------|-------|---------|---------|
| `idx_messages_session` | messages | (session_id, sequence_num) | Fast ordered message retrieval per session |
| `idx_messages_api_id` | messages | (message_api_id) | Deduplication lookups during import |
| `idx_blocks_message` | content_blocks | (message_id, block_index) | Ordered block retrieval per message |
| `idx_blocks_tool_use_id` | content_blocks | (tool_use_id) | Tool result to tool use linking |
| `idx_bookmarks_session` | bookmarks | (session_id) | Bookmark listing per session |
| `idx_file_activity_session` | file_activity | (session_id) | File activity per session |
| `idx_file_activity_path` | file_activity | (file_path) | Cross-session file lookups |
| `idx_errors_session` | detected_errors | (session_id, sequence_num) | Ordered error listing per session |

## FTS5 Configuration

Full-text search uses a content-sync FTS5 table:

```sql
CREATE VIRTUAL TABLE messages_fts USING fts5(
    content_text,
    content=messages,
    content_rowid=id
);
```

The `content=messages` directive means FTS5 reads content from the `messages` table on demand, keeping the index smaller. Rows are inserted into `messages_fts` explicitly during import via `INSERT INTO messages_fts(rowid, content_text) VALUES (?, ?)`.

Search queries use FTS5's `MATCH` operator through the `searchMessages` service function, which joins results back to sessions and projects for context.

## WAL Mode Rationale

WAL (Write-Ahead Logging) mode is enabled via `PRAGMA journal_mode=WAL`. This allows:

- **Concurrent reads during import** -- The UI can query the database while a background import is writing new records
- **Better write performance** -- Writes append to the WAL file instead of overwriting the database file directly
- **Crash safety** -- WAL provides atomic commits even if the process is interrupted
