# Import Pipeline

The import pipeline converts raw JSONL session files into structured SQLite data. This is the most complex data processing in the application due to the assistant message grouping requirement.

## Pipeline Overview

```mermaid
graph TD
    Start["importSession(sessionId)"]
    Fetch["Fetch session row from DB"]
    Mark["Set import_status = 'importing'"]
    Clear["DELETE existing messages<br/>for re-import safety"]
    Open["Open JSONL file<br/>createReadStream + readline"]
    ReadLine["Read next line"]
    ParseJSON["JSON.parse(line)"]
    SkipCheck{"type = progress<br/>or file-history-snapshot?"}
    Skip["Skip line"]
    TypeCheck{"Record type?"}
    Summary["Update session.summary"]
    UserRec["Enqueue pending assistant<br/>Push user item to batch"]
    AsstCheck{"Same message.id<br/>as pending?"}
    MergeBlocks["Merge content blocks<br/>into pending assistant"]
    NewPending["Enqueue previous pending<br/>Create new pending"]
    BatchCheck{"batch.length >= 100?"}
    FlushBatch["Flush batch<br/>(transaction)"]
    EmitProgress["Emit SSE progress"]
    MoreLines{"More lines?"}
    FlushRemaining["Flush remaining items"]
    Finalize["Set import_status = 'complete'<br/>Update message_count"]

    Start --> Fetch
    Fetch --> Mark
    Mark --> Clear
    Clear --> Open
    Open --> ReadLine
    ReadLine --> ParseJSON
    ParseJSON --> SkipCheck
    SkipCheck -->|Yes| Skip
    Skip --> MoreLines
    SkipCheck -->|No| TypeCheck
    TypeCheck -->|summary| Summary
    Summary --> MoreLines
    TypeCheck -->|user| UserRec
    UserRec --> BatchCheck
    TypeCheck -->|assistant| AsstCheck
    AsstCheck -->|Yes| MergeBlocks
    MergeBlocks --> BatchCheck
    AsstCheck -->|No| NewPending
    NewPending --> BatchCheck
    BatchCheck -->|Yes| FlushBatch
    FlushBatch --> EmitProgress
    EmitProgress --> MoreLines
    BatchCheck -->|No| MoreLines
    MoreLines -->|Yes| ReadLine
    MoreLines -->|No| FlushRemaining
    FlushRemaining --> Finalize

    style Start fill:#1a1d24,stroke:#4a90d9,color:#c8ccd4
    style Finalize fill:#1a1d24,stroke:#3fbc73,color:#c8ccd4
    style FlushBatch fill:#1a1d24,stroke:#d4a240,color:#c8ccd4
```

## Detailed Steps

### 1. Stream Parse JSONL

The `parseJsonlFile()` async generator in `jsonl-parser.ts` reads the JSONL file line by line using Node.js `createReadStream` and `createInterface`. This handles files over 100MB without loading the entire file into memory.

Each line is:
- Trimmed (skip blank lines)
- Parsed with `JSON.parse` (skip malformed JSON with a warning)
- Validated for a `type` field

### 2. Skip Irrelevant Records

Records with `type = "progress"` or `type = "file-history-snapshot"` are skipped immediately. Progress records are streaming updates during the original Claude Code session. File history snapshots are backup metadata. Neither contributes to the conversation.

### 3. Group by message.id (Critical Dedup Logic)

This is the most important aspect of the import pipeline. A single assistant turn in Claude Code can span **multiple JSONL lines**. Each line has a unique outer `uuid` but the same `message.id` on the inner `message` object. Each line contributes one or more content blocks.

The importer maintains a `pending` accumulator:

```
pending = { record: AssistantRecord, blocks: ContentBlock[] }
```

When an assistant record arrives:
- If `pending` is null or has a different `message.id`, flush the previous pending (if any) and start a new one
- If `pending` has the same `message.id`, merge the incoming content blocks into the existing `pending.blocks` array. Also update usage/model data if present.

When a user record arrives, any pending assistant is flushed first (since user messages mark the boundary between assistant turns).

### 4. Batch Insert in Transactions

Records are accumulated in a batch array. When the batch reaches 100 items, it is flushed in a SQLite transaction via `db.transaction()`. This batching strategy provides:
- Better write performance (fewer fsync operations)
- Atomicity within each batch
- Predictable memory usage

### 5. Per-Message Processing

Within each transaction, each batch item is processed by `batch-writer.ts`:

**For user messages (`writeUserMessage`):**
- Build message INSERT params (session_id, uuid, type, timestamp, etc.)
- Extract `content_text` for FTS indexing
- Insert the message row
- Insert content blocks (tool_result blocks in user messages contain tool outputs)
- Insert FTS entry
- Detect errors in tool_result blocks

**For assistant messages (`writeAssistantMessage`):**
- Build message INSERT params including token usage and model
- Extract `content_text` from all text and thinking blocks
- Insert the message row
- Insert all merged content blocks
- For each tool_use block, extract file activity (file paths from tool inputs)
- Insert file activity records
- Insert FTS entry
- Detect errors in tool_result blocks
- Detect retry patterns (same tool called 3+ times on same file)

### 6. FTS Text Extraction

The `content-text.ts` module extracts searchable plain text from content blocks:
- Text blocks contribute their `text` field
- Thinking blocks contribute their `thinking` field
- Tool use blocks contribute the tool name
- Tool result blocks contribute result text (truncated for large outputs)

The concatenated text is stored in `messages.content_text` and indexed in the `messages_fts` FTS5 table.

### 7. File Activity Extraction

The `file-activity.ts` module examines tool_use blocks and extracts file paths:

| Tool Name | Field | Action |
|-----------|-------|--------|
| Read | `input.file_path` | read |
| Edit | `input.file_path` | edit |
| Write | `input.file_path` | write |
| Glob | `input.path` | glob |
| Grep | `input.path` | grep |
| Bash | parsed from `input.command` | bash_ref |

Each extraction produces a `file_activity` record linked to the session, message, and tool_use_id.

### 8. Error Detection

The `error-detector.ts` module scans tool_result blocks for errors during flush:

**Direct errors:**
- `is_error = true` flag on the tool_result block -> `tool_error`
- Permission denial patterns in result text -> `permission_denied`
- Bash error patterns (ENOENT, exit code, npm ERR!, etc.) -> `bash_nonzero`

**Retry patterns:**
- After all blocks for an assistant message are inserted, `detectRetryPatterns()` scans for consecutive tool_use blocks with the same `tool_name` and `file_path`. Runs of 3 or more are flagged as `retry` errors.

Each detected error is inserted into the `detected_errors` table with a summary string, the error type, and links to the session, message, and block.

### 9. Finalization

After all JSONL lines are processed:
1. The remaining batch items are flushed
2. The actual message count is queried from the database
3. The session's `import_status` is set to `complete`
4. The `message_count` and `imported_at` fields are updated
5. A final SSE progress event is emitted

### Error Handling

If any error occurs during import:
- The session's `import_status` is set to `error`
- The `import_error` field stores the error message
- An SSE progress event with `status: "error"` is emitted
- The error is re-thrown to the caller

Since old messages are deleted at the start of import, a failed import leaves the session in a clean state ready for retry.
