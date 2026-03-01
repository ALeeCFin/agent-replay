-- Claude Replay Tool - SQLite Schema
-- Enable WAL mode and foreign key enforcement
PRAGMA journal_mode=WAL;
PRAGMA foreign_keys=ON;

-- ─── Projects ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS projects (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  encoded_path    TEXT NOT NULL UNIQUE,
  original_path   TEXT NOT NULL,
  display_name    TEXT NOT NULL,
  session_count   INTEGER DEFAULT 0,
  last_modified   TEXT NOT NULL,
  created_at      TEXT DEFAULT (datetime('now'))
);

-- ─── Sessions ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sessions (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id      INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  session_uuid    TEXT NOT NULL UNIQUE,
  jsonl_path      TEXT,
  summary         TEXT,
  first_prompt    TEXT,
  message_count   INTEGER DEFAULT 0,
  git_branch      TEXT,
  created_at      TEXT NOT NULL,
  modified_at     TEXT NOT NULL,
  import_status   TEXT DEFAULT 'pending',  -- pending | importing | complete | error
  import_error    TEXT,
  file_size_bytes INTEGER,
  imported_at     TEXT
);

-- ─── Messages ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS messages (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id            INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  message_api_id        TEXT,                    -- message.id from API (for dedup)
  uuid                  TEXT NOT NULL,
  parent_uuid           TEXT,
  type                  TEXT NOT NULL,           -- user | assistant
  role                  TEXT,
  sequence_num          INTEGER NOT NULL,
  timestamp             TEXT NOT NULL,
  content_text          TEXT,                    -- Plain text for search + display
  content_json          TEXT,                    -- Full JSON content array
  model                 TEXT,
  is_sidechain          INTEGER DEFAULT 0,
  cwd                   TEXT,
  git_branch            TEXT,
  input_tokens          INTEGER,
  output_tokens         INTEGER,
  cache_read_tokens     INTEGER,
  cache_creation_tokens INTEGER
);

CREATE INDEX IF NOT EXISTS idx_messages_session
  ON messages(session_id, sequence_num);
CREATE INDEX IF NOT EXISTS idx_messages_api_id
  ON messages(message_api_id);

-- ─── Content Blocks ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS content_blocks (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  message_id           INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  block_index          INTEGER NOT NULL,
  block_type           TEXT NOT NULL,           -- thinking | text | tool_use | tool_result
  text_content         TEXT,
  thinking_text        TEXT,
  tool_name            TEXT,
  tool_input_json      TEXT,
  tool_use_id          TEXT,
  tool_result_content  TEXT,
  is_error             INTEGER DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_blocks_message
  ON content_blocks(message_id, block_index);
CREATE INDEX IF NOT EXISTS idx_blocks_tool_use_id
  ON content_blocks(tool_use_id);

-- ─── Bookmarks & Annotations ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS bookmarks (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id     INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  message_id     INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  message_id_end INTEGER REFERENCES messages(id),  -- optional range end
  note           TEXT,                              -- user annotation
  color          TEXT DEFAULT 'yellow',             -- yellow | red | green | blue
  created_at     TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_bookmarks_session
  ON bookmarks(session_id);

-- ─── File Activity Tracking ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS file_activity (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id   INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  message_id   INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  file_path    TEXT NOT NULL,
  action       TEXT NOT NULL,                     -- read | edit | write | bash_ref | glob | grep
  sequence_num INTEGER NOT NULL,
  tool_use_id  TEXT
);

CREATE INDEX IF NOT EXISTS idx_file_activity_session
  ON file_activity(session_id);
CREATE INDEX IF NOT EXISTS idx_file_activity_path
  ON file_activity(file_path);

-- ─── Error / Failure Log ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS detected_errors (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id   INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  message_id   INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  block_id     INTEGER REFERENCES content_blocks(id),
  error_type   TEXT NOT NULL,                     -- tool_error | bash_nonzero | permission_denied | retry
  summary      TEXT,                              -- Short description of what failed
  sequence_num INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_errors_session
  ON detected_errors(session_id, sequence_num);

-- ─── Full-Text Search ─────────────────────────────────────────────────────────
CREATE VIRTUAL TABLE IF NOT EXISTS messages_fts
  USING fts5(content_text, content=messages, content_rowid=id);
