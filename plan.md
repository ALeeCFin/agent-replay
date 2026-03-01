# Claude Conversation Replay & Review Tool

## Context

Claude Code stores all conversation transcripts as JSONL files in `~/.claude/projects/<encoded-path>/<session-uuid>.jsonl`, with a `sessions-index.json` per project for fast metadata access. These files contain rich structured data (user messages, assistant responses with thinking/text/tool_use blocks, tool results, token usage stats) but there's no good way to review, replay, or learn from past conversations. This tool fills that gap — a local web app to browse, replay, and analyze past Claude Code sessions with an embedded Claude Code CLI for real-time analysis.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Monorepo | pnpm workspaces |
| Frontend | React 18 + TypeScript + Vite |
| Styling | Tailwind CSS + Shadcn/ui |
| State | Zustand |
| Data fetching | TanStack Query |
| Virtual scroll | TanStack Virtual |
| Split panes | Allotment |
| Terminal | xterm.js + node-pty |
| Markdown | react-markdown + remark-gfm |
| Code highlighting | Prism (via react-syntax-highlighter) |
| Diff rendering | react-diff-viewer-continued |
| Backend | Node.js + Express + TypeScript |
| Database | SQLite via better-sqlite3 |
| Full-text search | SQLite FTS5 |

## Project Structure

```
AI-Workshop/
  package.json                     # pnpm workspace root
  pnpm-workspace.yaml
  tsconfig.base.json

  packages/
    shared/                        # @claude-replay/shared
      src/
        types/jsonl.ts             # JSONL record type definitions
        types/api.ts               # API request/response types
        utils/path-encoding.ts     # Encode/decode project paths

    server/                        # @claude-replay/server
      src/
        index.ts                   # Express entry
        db/
          schema.sql               # Full SQLite schema
          connection.ts            # DB singleton, WAL mode
        scanner/
          project-scanner.ts       # Scan ~/.claude/projects/
          session-discovery.ts     # Parse sessions-index.json + find JSONL files
        importer/
          jsonl-parser.ts          # Streaming JSONL line parser
          session-importer.ts      # Parse records, deduplicate, insert into DB
        routes/
          projects.ts              # GET /api/projects
          sessions.ts              # GET /api/projects/:id/sessions, GET /api/sessions/:id
          messages.ts              # GET /api/sessions/:id/messages (paginated)
          search.ts                # GET /api/search (FTS5)
          scan.ts                  # POST /api/scan, POST /api/import
          bookmarks.ts             # CRUD /api/bookmarks
          stats.ts                 # GET /api/sessions/:id/stats (cost/token dashboard)
          files.ts                 # GET /api/sessions/:id/files (file activity)
          export.ts                # GET /api/sessions/:id/export (markdown/HTML/PDF)
        services/
          terminal-manager.ts      # Manage pty processes for xterm.js
          error-detector.ts        # Scan content_blocks for errors, failed commands, retries
          cost-calculator.ts       # Calculate token costs per message and session
          export-service.ts        # Generate markdown/HTML/PDF from conversation
        websocket/
          terminal-ws.ts           # WebSocket bridge for xterm.js <-> node-pty

    client/                        # @claude-replay/client
      vite.config.ts
      src/
        main.tsx
        App.tsx
        api/hooks.ts               # TanStack Query hooks
        stores/
          selection-store.ts       # Highlighted text, cross-pane state
          layout-store.ts          # Pane configuration
        components/
          layout/
            AppShell.tsx           # Top-level layout
            PaneManager.tsx        # Allotment-based resizable panes
            Sidebar.tsx            # Project/session navigation
          conversation/
            ConversationView.tsx   # Virtualized message list
            MessageBubble.tsx      # Single message wrapper
            UserMessage.tsx        # User message renderer
            AssistantMessage.tsx   # Assistant with content blocks
            ThinkingBlock.tsx      # Collapsible thinking (dimmed, mono)
            ToolUseBlock.tsx       # Collapsible tool call + result
            CodeBlock.tsx          # Syntax-highlighted code
            MarkdownRenderer.tsx   # MD with custom components
            MessageTimeline.tsx    # Scrubber/timeline bar
            ContentTypeFilter.tsx  # Tag filter toolbar (toggle thinking/tool_use/etc.)
            ContentTag.tsx         # Clickable type badge on each content block
          terminal/
            TerminalPane.tsx       # xterm.js embedded terminal
            HighlightPreview.tsx   # Shows selected text from Pane 1
          stats/
            CostDashboard.tsx      # Token usage + cost breakdown per message & session
            CostSparkline.tsx      # Cost-per-turn sparkline chart
            SessionStats.tsx       # Aggregate stats (total tokens, cache hits, model mix)
          diff/
            InlineDiffView.tsx     # Side-by-side or unified diff for Edit/Write tool_use
          bookmarks/
            BookmarkButton.tsx     # Pin icon on each message
            BookmarksList.tsx      # Sidebar panel listing all bookmarks with notes
            AnnotationPopover.tsx  # Popover for adding/editing bookmark notes
          files/
            FileActivitySidebar.tsx  # Collapsible panel: all files touched, grouped by action
            FileHeatmap.tsx        # Mini heatmap showing read/edit frequency per file
          search/
            ConversationSearch.tsx # Cmd+F in-conversation search bar
            SearchHighlight.tsx    # Highlight matches in rendered messages
            GlobalSearch.tsx       # Cross-session FTS5 search
          errors/
            ErrorTimeline.tsx      # Red markers on timeline for errors
            ErrorSummary.tsx       # Collapsible error digest at top
          export/
            ExportDialog.tsx       # Export as Markdown/HTML/PDF with filter options
          compare/
            SessionCompare.tsx     # Side-by-side session comparison view
            SyncedScrollView.tsx   # Two ConversationViews with optional scroll sync
        hooks/
          useTextSelection.ts      # Track text selection in conversation
          useKeyboardShortcuts.ts  # Ctrl+Shift+A to send, j/k nav, / search, etc.
          useContentFilters.ts     # Toggle visibility of content types
          useConversationSearch.ts # Cmd+F in-conversation search logic
          useErrorDetection.ts     # Client-side error flagging from content_blocks
```

## Data Source Details

**Location:** `~/.claude/projects/<encoded-path>/`

**Path encoding:** `C:\Users\ArnoldLee\Repo\Kohi` becomes `C--Users-ArnoldLee-Repo-Kohi`

**sessions-index.json** — per-project index with entries:
```
{ sessionId, fullPath, summary, firstPrompt, messageCount, created, modified, gitBranch, projectPath }
```

**JSONL records** — each line is one of:
- `summary` — session title
- `user` — human message (`message.content`: string or array with `tool_result` blocks)
- `assistant` — AI response (`message.content`: array of `thinking`, `text`, `tool_use` blocks; `message.model`, `message.usage`)
- `progress` — streaming updates (skip during import)
- `file-history-snapshot` — file backup metadata (skip during import)

**Critical pattern:** A single assistant message spans multiple JSONL lines (same `message.id`, different outer `uuid`). Each line adds one content block. The importer must group by `message.id`.

**Subagents:** Stored in `<session-uuid>/subagents/agent-*.jsonl`.

## Database Schema

```sql
PRAGMA journal_mode=WAL;
PRAGMA foreign_keys=ON;

CREATE TABLE projects (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  encoded_path    TEXT NOT NULL UNIQUE,
  original_path   TEXT NOT NULL,
  display_name    TEXT NOT NULL,
  session_count   INTEGER DEFAULT 0,
  last_modified   TEXT NOT NULL,
  created_at      TEXT DEFAULT (datetime('now'))
);

CREATE TABLE sessions (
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

CREATE TABLE messages (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id      INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  message_api_id  TEXT,                    -- message.id from API (for dedup)
  uuid            TEXT NOT NULL,
  parent_uuid     TEXT,
  type            TEXT NOT NULL,           -- user | assistant
  role            TEXT,
  sequence_num    INTEGER NOT NULL,
  timestamp       TEXT NOT NULL,
  content_text    TEXT,                    -- Plain text for search + display
  content_json    TEXT,                    -- Full JSON content array
  model           TEXT,
  is_sidechain    INTEGER DEFAULT 0,
  cwd             TEXT,
  git_branch      TEXT,
  input_tokens    INTEGER,
  output_tokens   INTEGER,
  cache_read_tokens INTEGER,
  cache_creation_tokens INTEGER
);
CREATE INDEX idx_messages_session ON messages(session_id, sequence_num);
CREATE INDEX idx_messages_api_id ON messages(message_api_id);

CREATE TABLE content_blocks (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  message_id      INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  block_index     INTEGER NOT NULL,
  block_type      TEXT NOT NULL,           -- thinking | text | tool_use | tool_result
  text_content    TEXT,
  thinking_text   TEXT,
  tool_name       TEXT,
  tool_input_json TEXT,
  tool_use_id     TEXT,
  tool_result_content TEXT,
  is_error        INTEGER DEFAULT 0
);
CREATE INDEX idx_blocks_message ON content_blocks(message_id, block_index);
CREATE INDEX idx_blocks_tool_use_id ON content_blocks(tool_use_id);

-- Bookmarks & Annotations (Feature 3)
CREATE TABLE bookmarks (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id      INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  message_id      INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  message_id_end  INTEGER REFERENCES messages(id),  -- optional range end
  note            TEXT,                              -- user annotation
  color           TEXT DEFAULT 'yellow',             -- bookmark color label
  created_at      TEXT DEFAULT (datetime('now'))
);
CREATE INDEX idx_bookmarks_session ON bookmarks(session_id);

-- File Activity Tracking (Feature 7)
CREATE TABLE file_activity (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id      INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  message_id      INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  file_path       TEXT NOT NULL,
  action          TEXT NOT NULL,                     -- read | edit | write | bash_ref | glob | grep
  sequence_num    INTEGER NOT NULL,
  tool_use_id     TEXT
);
CREATE INDEX idx_file_activity_session ON file_activity(session_id);
CREATE INDEX idx_file_activity_path ON file_activity(file_path);

-- Error/Failure Log (Feature 4)
CREATE TABLE detected_errors (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id      INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  message_id      INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  block_id        INTEGER REFERENCES content_blocks(id),
  error_type      TEXT NOT NULL,                     -- tool_error | bash_nonzero | permission_denied | retry
  summary         TEXT,                              -- Short description of what failed
  sequence_num    INTEGER NOT NULL
);
CREATE INDEX idx_errors_session ON detected_errors(session_id, sequence_num);

-- Full-text search
CREATE VIRTUAL TABLE messages_fts USING fts5(content_text, content=messages, content_rowid=id);
```

## API Endpoints

```
-- Core
GET    /api/projects                              -- List all discovered projects
GET    /api/projects/:id/sessions                 -- Sessions for a project (?sort, ?limit, ?offset)
GET    /api/sessions/:id                          -- Session details
GET    /api/sessions/:id/messages                 -- Paginated messages (?limit=50&offset=0)
GET    /api/sessions/:id/timeline                 -- Lightweight timeline data for scrubber
POST   /api/scan                                  -- Trigger scan of ~/.claude/projects/
POST   /api/import                                -- Import sessions ({ sessionIds[] | all: true })
POST   /api/import/session/:uuid                  -- Import single session on-demand
GET    /api/import/progress                       -- SSE stream of import progress
GET    /api/search                                -- FTS5 search (?q=term&projectId=&limit=)

-- Bookmarks & Annotations (#3)
GET    /api/sessions/:id/bookmarks                -- List bookmarks for session
POST   /api/bookmarks                             -- Create bookmark { sessionId, messageId, note?, color? }
PATCH  /api/bookmarks/:id                         -- Update note/color
DELETE /api/bookmarks/:id                         -- Remove bookmark

-- Cost & Token Stats (#1)
GET    /api/sessions/:id/stats                    -- Aggregate stats: total tokens, cost, cache rates, model breakdown
GET    /api/sessions/:id/stats/per-message        -- Per-message cost array for sparkline

-- File Activity (#7)
GET    /api/sessions/:id/files                    -- All files touched, grouped by action, with frequency counts

-- Error Detection (#4)
GET    /api/sessions/:id/errors                   -- All detected errors with message refs

-- Export (#8)
GET    /api/sessions/:id/export?format=md|html|pdf&filters=...  -- Export conversation

-- Session Comparison (#10)
GET    /api/compare?sessionA=:id&sessionB=:id     -- Side-by-side metadata comparison
```

## Key UI Components

### Pane 1: Conversation Replay

- **Sidebar** — tree of projects > sessions, searchable, shows summary/date/branch
- **MessageTimeline** — horizontal scrubber bar at top, markers for user (blue) / assistant (green) / tool_use (orange) messages, draggable thumb
- **VirtualizedMessageList** — TanStack Virtual with dynamic row heights, loads pages of 50 messages, infinite scroll
- **MessageBubble** — each message rendered with:
  - **UserMessage**: markdown-rendered content, tool_result blocks (collapsible)
  - **AssistantMessage**: ThinkingBlock (collapsed by default, dimmed mono), text (markdown), ToolUseBlock (collapsed, shows tool name + input, linked result below), CodeBlock (syntax highlighted, copy button)
- **Token usage** shown in message footer (optional toggle)
- Text is fully selectable for the highlight workflow

#### Content Type Tags & Filtering

Every content block within a message has a **clickable tag/badge** identifying its type:

| Tag | Color | Content |
|-----|-------|---------|
| `Thinking` | Purple/muted | Thinking blocks |
| `Tool Use` | Orange | Tool calls (Bash, Read, Grep, etc.) |
| `Tool Result` | Gray | Tool output/results |
| `Text` | Green | Assistant text responses |
| `User` | Blue | User messages |
| `Code` | Amber | Code blocks within text |
| `Tokens` | Dim | Token usage stats |

**Filtering behavior:**
- A **filter toolbar** sits above the message list with all tag types as toggle chips
- All tags are ON by default
- Clicking a tag toggles that content type OFF — those blocks/messages are hidden from the view
- Clicking again toggles it back ON
- Visual indicator: disabled tags are dimmed/outlined, active tags are filled with their color
- The filter state is stored in Zustand so it persists during the session
- Example: User clicks `Thinking` tag OFF + `Tool Use` tag OFF → only sees clean user/assistant text conversation
- The virtual list re-measures heights after filtering since hidden blocks change row sizes
- Each inline tag on a content block is also clickable as a shortcut to toggle that type globally
- Component: `ContentTypeFilter.tsx` (toolbar) + filter logic in `useContentFilters` hook
- Stored in `layout-store.ts` as `visibleContentTypes: Set<ContentType>`

### Pane 2: Embedded Claude Code Terminal

- **xterm.js** terminal connected via WebSocket to a `node-pty` process running `claude`
- **HighlightPreview** banner at top showing currently selected text from Pane 1
- User presses **Ctrl+Shift+A** to capture highlighted text from Pane 1 and stage it in the preview
- User can then type a question/prompt in the terminal that references the staged context
- The app auto-injects the highlighted conversation snippet into the terminal as context (pastes it as a formatted prompt prefix)
- Full interactive Claude Code session — user can have a back-and-forth conversation about the highlighted content

### Pane Management

- Allotment-based resizable split panes
- "+" button to add more panes (additional terminals or conversation views)
- Panes can be horizontal or vertical splits

---

## Enhanced Features (10 additional)

### Feature 1: Cost & Token Dashboard

**Component:** `CostDashboard.tsx`, `CostSparkline.tsx`, `SessionStats.tsx`
**API:** `GET /api/sessions/:id/stats`, `GET /api/sessions/:id/stats/per-message`
**Backend:** `cost-calculator.ts`

- Collapsible stats bar at the top of the conversation view
- Shows: total input/output tokens, estimated USD cost, cache hit rate %, model breakdown (pie chart)
- **Cost sparkline** — a mini line chart along the timeline showing cost-per-turn, spikes visible at a glance
- Per-message cost shown in message footer (toggle via Tokens tag filter)
- Cost calculation uses model-specific pricing: `input_tokens`, `output_tokens`, `cache_creation_tokens`, `cache_read_tokens` from the `messages` table
- Pricing table stored in `shared/constants.ts` — maps model IDs to $/1M token rates
- Highlights the single most expensive message with a subtle badge

### Feature 2: Inline Diff View for File Edits

**Component:** `InlineDiffView.tsx`
**Library:** `react-diff-viewer-continued`

- When a `tool_use` block has `tool_name = "Edit"`, parse `tool_input_json` to extract `old_string` and `new_string`
- Render a proper **side-by-side diff** (or unified toggle) with syntax highlighting inside the ToolUseBlock
- When `tool_name = "Write"`, show the full file content with green highlighting (all new)
- Language detection from the file extension in the `file_path` input parameter
- Collapsed by default inside ToolUseBlock — expands inline when the block is expanded
- Copy button on each side of the diff

### Feature 3: Bookmarks & Annotations

**Component:** `BookmarkButton.tsx`, `BookmarksList.tsx`, `AnnotationPopover.tsx`
**API:** `CRUD /api/bookmarks`
**DB:** `bookmarks` table

- Every message has a subtle **pin/bookmark icon** on hover (right side)
- Click to bookmark — opens a small popover to add an optional note and color label
- Color options: yellow (default), red (important), green (good example), blue (question)
- **Bookmarks panel** in sidebar — lists all bookmarks for the current session, sorted by position
- Click a bookmark → jumps to that message in the virtual list
- Bookmarks appear as **colored diamond markers on the timeline scrubber**
- Can bookmark a range of messages (select start message, Shift+click end message)
- Notes are searchable via the global search

### Feature 4: Error & Failure Detection

**Component:** `ErrorTimeline.tsx`, `ErrorSummary.tsx`
**API:** `GET /api/sessions/:id/errors`
**Backend:** `error-detector.ts`
**DB:** `detected_errors` table

- **Error detection runs during import** — scans every content_block for:
  - `tool_result` with `is_error = 1`
  - Bash tool results containing common error patterns (non-zero exit, `Error:`, `ENOENT`, `Permission denied`, `command not found`)
  - Retry patterns: same tool_name called 3+ times in a row on the same file
  - Permission denials from the user
- **Red markers on the timeline** — click to jump to the error
- **Error summary banner** — collapsible strip below the filter toolbar: "5 errors detected" with expand to see list
- Each error in the list shows: error type icon, short summary, tool name, click to jump
- Error messages get a subtle red left-border in the conversation view
- `Errors` filter chip in the content type toolbar — when activated, hides everything except messages with errors (instant "what went wrong" view)

### Feature 5: In-Conversation Search (Cmd+F)

**Component:** `ConversationSearch.tsx`, `SearchHighlight.tsx`
**Hook:** `useConversationSearch.ts`

- **Ctrl+F** (or Cmd+F) opens a floating search bar at the top of the conversation pane
- Searches across all loaded messages' `content_text` client-side
- **Real-time match highlighting** — matching text gets a yellow background highlight in the rendered messages
- Match counter: "3 of 17 matches"
- **Up/Down arrows** (or Enter/Shift+Enter) to jump between matches — virtual list scrolls to the matched message
- Searches inside collapsed blocks too — if a match is inside a collapsed ThinkingBlock or ToolUseBlock, the block auto-expands
- Debounced search (150ms) for responsiveness
- Escape closes the search bar and clears highlights
- Different from global FTS search — this is instant, local, and visual

### Feature 6: Smart Time Gaps

**Component:** Integrated into `ConversationView.tsx` as `TimeGapDivider`

- When the time between two consecutive messages exceeds a threshold, render a **subtle divider** between them
- Thresholds and display:
  - 30s–2min: thin line with "45s pause" label
  - 2–10min: slightly more prominent, "5 min gap"
  - 10min–1hr: dashed line with "23 min gap — user likely reviewing output"
  - 1hr+: bold divider with "2 hours later"
- Dividers are styled to be noticeable but not distracting (muted text, thin horizontal rule)
- Helps reader understand: where the user paused to think, where long tool operations ran, where the session was resumed after a break
- Calculated from `timestamp` field on adjacent messages during rendering (no DB changes needed)
- Time gaps also appear as wider spaces between markers on the timeline scrubber

### Feature 7: File Activity Sidebar

**Component:** `FileActivitySidebar.tsx`, `FileHeatmap.tsx`
**API:** `GET /api/sessions/:id/files`
**DB:** `file_activity` table

- Collapsible right-side panel (toggle with a file icon in the toolbar)
- Shows every file touched during the session, grouped by action type:
  - **Read** (eye icon) — files opened with Read tool
  - **Edited** (pencil icon) — files modified with Edit tool
  - **Created** (plus icon) — files created with Write tool
  - **Referenced** (terminal icon) — files mentioned in Bash commands
- Each file shows a **mini activity heatmap** — small bar with colored segments showing when in the conversation it was accessed
- **Frequency badge** — "×7" showing how many times the file was touched
- **Click a file** → jumps to the first message where it was referenced
- **Hover a file** → shows tooltip with all actions taken on it in order
- Populated during import by parsing `tool_input_json` for `file_path` parameters across Edit, Write, Read, Glob, Grep, Bash tool_use blocks

### Feature 8: Export & Share

**Component:** `ExportDialog.tsx`
**API:** `GET /api/sessions/:id/export?format=md|html|pdf&filters=...`
**Backend:** `export-service.ts`

- Export button in the conversation toolbar
- Opens a dialog with options:
  - **Format**: Markdown (.md), HTML (.html), PDF (.pdf)
  - **Scope**: Full session, selected range (if messages are selected), or bookmarked messages only
  - **Filters**: Respects current content type filter state — e.g. if Thinking and Tool Use are hidden, export excludes them
  - **Include metadata**: Toggle to include timestamps, model names, token counts
- **Markdown export** — clean, readable format with `> ` blockquotes for user messages, code fences preserved
- **HTML export** — styled single-file HTML with embedded CSS, looks like the app
- **PDF export** — generated server-side from the HTML export using puppeteer or similar
- Filename auto-generated: `{project}-{session-summary}-{date}.{ext}`
- Also supports **copy selected messages as markdown** via Ctrl+Shift+C (quick copy without dialog)

### Feature 9: Keyboard-First Navigation

**Hook:** `useKeyboardShortcuts.ts` (expanded)

Full keyboard shortcut map:

| Key | Action |
|-----|--------|
| `j` / `k` | Next / previous message |
| `u` | Jump to next user message |
| `a` | Jump to next assistant message |
| `e` | Jump to next error |
| `b` | Jump to next bookmark |
| `/` | Open in-conversation search (Cmd+F) |
| `Space` | Expand/collapse current message's tool blocks |
| `Shift+Space` | Expand/collapse ALL tool blocks |
| `[` / `]` | Previous / next session in same project |
| `Ctrl+Shift+A` | Send highlighted text to terminal pane |
| `Ctrl+Shift+C` | Copy selected messages as markdown |
| `Ctrl+B` | Toggle bookmark on current message |
| `Ctrl+Shift+F` | Open global search |
| `Ctrl+E` | Toggle file activity sidebar |
| `Ctrl+D` | Toggle cost dashboard |
| `?` | Show keyboard shortcuts overlay |
| `Esc` | Close any open overlay/search/dialog |

- Shortcuts only active when focus is in the conversation pane (not in terminal pane)
- Current "focused" message has a subtle left-border highlight so user always knows where j/k navigation is
- **Keyboard shortcuts overlay** — press `?` to see a modal listing all shortcuts (like GitHub)
- Vim-style feel: fast, fluid, no mouse required for basic navigation

### Feature 10: Session Comparison (Split View)

**Component:** `SessionCompare.tsx`, `SyncedScrollView.tsx`
**API:** `GET /api/compare?sessionA=:id&sessionB=:id`

- Activated from the sidebar: right-click a session → "Compare with..." → select another session
- Or from toolbar: "Compare" button → opens a picker for the second session
- Opens a **side-by-side split** with two `ConversationView` instances
- Each side has its own independent filter toolbar and scroll
- **Optional synced scrolling** — toggle button syncs scroll position by percentage (useful for comparing two approaches to the same task)
- Stats comparison bar at top: shows both sessions' token count, cost, message count, duration side by side
- Useful for:
  - Comparing two attempts at the same task
  - Reviewing how prompting approach evolved over time
  - Comparing different models' responses to similar prompts

---

## Highlight-to-Terminal Workflow

1. User selects text in Pane 1 (conversation view)
2. `useTextSelection` hook tracks selection via browser Selection API, identifies which messages are selected using `data-message-id` attributes on DOM elements
3. User presses **Ctrl+Shift+A** — selection is captured into Zustand `selection-store`
4. `TerminalPane` reacts to store change, shows the highlight in `HighlightPreview` banner
5. App writes a formatted prompt into the terminal's stdin via the WebSocket:
   ```
   Analyze this conversation excerpt:
   ---
   [highlighted content]
   ---
   [user's additional question if any]
   ```
6. Claude Code responds interactively in the terminal
7. User can continue the conversation naturally in the terminal

## JSONL Import Logic (Critical)

1. **Stream parse** JSONL file line by line (handles 100MB+ files)
2. **Skip** `progress` and `file-history-snapshot` records
3. **Deduplicate assistant messages**: Group consecutive JSONL lines with same `message.id` — first occurrence creates the `messages` row, subsequent lines add `content_blocks`
4. **Match tool results**: User messages containing `tool_result` blocks — link each `tool_result.tool_use_id` to the corresponding `tool_use` content_block
5. **Extract searchable text**: Concatenate all text/thinking content into `content_text` for FTS
6. **Batch inserts** in transactions of 100 records for performance
7. **Subagents**: Import `<session>/subagents/agent-*.jsonl` as linked sub-sessions
8. **File activity extraction**: Parse tool_use blocks for file_path params → insert into `file_activity` table
9. **Error detection**: Scan tool_result blocks for errors → insert into `detected_errors` table

## Implementation Phases

### Phase 1: Foundation
- pnpm monorepo setup (shared/server/client packages)
- SQLite schema + connection with WAL mode (including bookmarks, file_activity, detected_errors tables)
- Shared TypeScript types for JSONL records
- Path encoding/decoding utilities
- Pricing constants for cost calculation

### Phase 2: Scanner + Importer
- Project scanner (reads ~/.claude/projects/ directory)
- Session discovery (parses sessions-index.json + finds JSONL files)
- JSONL streaming parser with deduplication logic
- Import pipeline with progress tracking (SSE)
- File activity extraction during import
- Error detection during import
- Express routes for projects, sessions, scan, import

### Phase 3: Conversation Replay UI (Core)
- Vite + React + Tailwind + Shadcn/ui setup
- Sidebar with project/session navigation
- Virtualized message list (TanStack Virtual)
- Message renderers: UserMessage, AssistantMessage
- ThinkingBlock, ToolUseBlock, CodeBlock components
- Markdown rendering with syntax highlighting
- Content type tag filter toolbar
- Timeline scrubber component
- Smart time gap dividers (#6)

### Phase 4: Terminal Pane + Highlight Workflow
- xterm.js + node-pty integration with WebSocket bridge
- Text selection tracking hook
- Ctrl+Shift+A keyboard shortcut
- Zustand store for cross-pane communication
- HighlightPreview component
- Auto-inject highlighted content into terminal

### Phase 5: Enhanced Features (Batch 1)
- **Inline diff view** (#2) for Edit/Write tool_use blocks
- **Bookmarks & annotations** (#3) — UI, API, timeline markers
- **In-conversation search** (#5) — Ctrl+F with match highlighting and navigation
- **Keyboard navigation** (#9) — j/k, u/a, e, b, Space, shortcuts overlay

### Phase 6: Enhanced Features (Batch 2)
- **Cost & token dashboard** (#1) — stats bar, sparkline, per-message cost
- **Error detection UI** (#4) — red timeline markers, error summary banner, error filter chip
- **File activity sidebar** (#7) — file list, heatmap, click-to-jump
- **Export** (#8) — Markdown/HTML/PDF export with filter-aware scope

### Phase 7: Session Comparison + Polish
- **Session comparison** (#10) — split view, synced scroll, stats comparison
- Pane management (add/remove/resize)
- On-demand session import when user clicks unimported session
- Error handling and loading states
- Performance testing with large sessions (100MB+)

## Verification

1. **Scanner**: Run scan, verify all projects from `~/.claude/projects/` appear in sidebar
2. **Import**: Import a medium session, verify message count matches `sessions-index.json`
3. **Replay**: Open a conversation, verify all message types render correctly (user, assistant, thinking, tool_use, tool_result)
4. **Virtual scroll**: Open the 101MB session (`C--Users-ArnoldLee-Repo-dms/ddec32f1-...`), verify smooth scrolling
5. **Timeline**: Drag scrubber, verify conversation scrolls to correct position
6. **Content filters**: Toggle Thinking OFF, verify thinking blocks disappear, virtual list re-measures
7. **Highlight workflow**: Select text, press Ctrl+Shift+A, verify it appears in terminal pane, Claude Code responds
8. **Time gaps**: Verify gaps >30s show dividers with correct labels
9. **Diff view**: Find an Edit tool_use, expand it, verify side-by-side diff renders correctly
10. **Bookmarks**: Bookmark a message with a note, verify it appears in sidebar and on timeline
11. **Cmd+F search**: Search a term, verify yellow highlights appear, Enter jumps between matches
12. **Keyboard nav**: Press j/k to move between messages, verify focus indicator tracks correctly
13. **Cost dashboard**: Open stats, verify token totals match sum of per-message usage
14. **Error detection**: Open a session with known errors, verify red markers on timeline + error summary
15. **File sidebar**: Open file activity panel, verify files listed with correct action groupings
16. **Export**: Export as Markdown with Thinking filtered out, verify exported file excludes thinking blocks
17. **Session compare**: Open two sessions side-by-side, toggle synced scroll, verify both scroll together
18. **Multi-pane**: Add a third pane, verify layout resizes correctly

## Key Reference Files

- `~/.claude/projects/C--Users-ArnoldLee-Repo-Kohi/sessions-index.json` — sessions-index schema reference
- `~/.claude/projects/C--Users-ArnoldLee-Repo-AI-Workshop/*.jsonl` — JSONL format reference
- `~/.claude/projects/C--Users-ArnoldLee-Repo-Kohi/*/subagents/` — subagent JSONL format
- `~/.claude/projects/C--Users-ArnoldLee-Repo-dms/ddec32f1-*.jsonl` — 101MB file for perf testing
