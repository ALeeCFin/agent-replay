# Component Architecture

The React client is organized into feature-based directories with a clear component hierarchy.

## Component Tree

```mermaid
graph TD
    App["App.tsx<br/>QueryClientProvider"]
    AppShell["AppShell<br/>Flex layout"]
    Sidebar["Sidebar<br/>Project/session nav"]
    PaneManager["PaneManager<br/>Allotment splits"]
    ConvView["ConversationView<br/>Virtual message list"]
    TermPane["TerminalPane<br/>xterm.js"]
    SessionCompare["SessionCompare<br/>Compare mode"]

    App --> AppShell
    AppShell --> Sidebar
    AppShell --> PaneManager
    PaneManager -->|"Primary pane"| ConvView
    PaneManager -->|"Terminal pane"| TermPane
    PaneManager -->|"Compare mode"| SessionCompare

    subgraph ConversationChildren["ConversationView Children"]
        Timeline["MessageTimeline<br/>Scrubber bar"]
        Stats["SessionStats<br/>CostDashboard"]
        Filter["ContentTypeFilter<br/>Tag chips"]
        ErrorSum["ErrorSummary<br/>Error banner"]
        ConvSearch["ConversationSearch<br/>Floating search"]
        MsgBubble["MessageBubble<br/>Per-message wrapper"]
        BookPanel["BookmarksList<br/>Side panel"]
        FilePanel["FileActivitySidebar<br/>File panel"]
        ShortOvl["ShortcutsOverlay<br/>Modal"]
        ExpDlg["ExportDialog<br/>Modal"]
    end

    ConvView --> Timeline
    ConvView --> Stats
    ConvView --> Filter
    ConvView --> ErrorSum
    ConvView --> ConvSearch
    ConvView --> MsgBubble
    ConvView --> BookPanel
    ConvView --> FilePanel
    ConvView --> ShortOvl
    ConvView --> ExpDlg

    subgraph MessageChildren["MessageBubble Children"]
        UserMsg["UserMessage"]
        AsstMsg["AssistantMessage"]
        ThinkBlk["ThinkingBlock"]
        ToolBlk["ToolUseBlock"]
        CodeBlk["CodeBlock"]
        DiffView["InlineDiffView"]
        MarkdownR["MarkdownRenderer"]
        BookBtn["BookmarkButton"]
        ContentTag["ContentTag"]
    end

    MsgBubble --> UserMsg
    MsgBubble --> AsstMsg
    MsgBubble --> BookBtn
    AsstMsg --> ThinkBlk
    AsstMsg --> ToolBlk
    AsstMsg --> CodeBlk
    AsstMsg --> MarkdownR
    AsstMsg --> ContentTag
    ToolBlk --> DiffView

    subgraph CompareChildren["SessionCompare Children"]
        CompStats["CompareStatsBar"]
        SyncScroll["SyncedScrollView"]
        PickDlg["SessionPickerDialog"]
    end

    SessionCompare --> CompStats
    SessionCompare --> SyncScroll
    SyncScroll -->|"Side A"| ConvView
    SyncScroll -->|"Side B"| ConvView
    SessionCompare --> PickDlg

    subgraph TerminalChildren["TerminalPane Children"]
        HighPrev["HighlightPreview"]
    end

    TermPane --> HighPrev

    style App fill:#1a1d24,stroke:#3fbc73,color:#c8ccd4
    style ConvView fill:#1a1d24,stroke:#4a90d9,color:#c8ccd4
    style TermPane fill:#1a1d24,stroke:#d94452,color:#c8ccd4
    style SessionCompare fill:#1a1d24,stroke:#d4a240,color:#c8ccd4
```

## State Management Map

### Zustand Stores

The application uses two Zustand stores:

**`layout-store.ts`** -- UI layout and filter state:

| Field | Type | Used By |
|-------|------|---------|
| `selectedSessionId` | `number \| null` | Sidebar, PaneManager, ConversationView |
| `sidebarOpen` | `boolean` | AppShell |
| `visibleContentTypes` | `Set<ContentType>` | ContentTypeFilter, MessageBubble |
| `focusedMessageIndex` | `number` | useKeyboardShortcuts, MessageBubble |
| `bookmarksPanelOpen` | `boolean` | ConversationView |
| `shortcutsOverlayOpen` | `boolean` | ConversationView, useKeyboardShortcuts |
| `expandAllToolBlocks` | `boolean` | ToolUseBlock |
| `costDashboardOpen` | `boolean` | SessionStats |
| `fileActivitySidebarOpen` | `boolean` | ConversationView |
| `exportDialogOpen` | `boolean` | ConversationView |
| `errorsOnlyFilter` | `boolean` | ConversationView |
| `compareMode` | `boolean` | PaneManager |
| `compareSessionIds` | `[number, number] \| null` | SessionCompare |
| `extraPanes` | `ExtraPaneConfig[]` | PaneManager |

**`selection-store.ts`** -- Cross-pane text selection:

| Field | Type | Used By |
|-------|------|---------|
| `selectedText` | `string` | useTextSelection, useKeyboardShortcuts |
| `selectedMessageIds` | `number[]` | useTextSelection |
| `highlightedContent` | `string` | TerminalPane, HighlightPreview |

### TanStack Query

Server data is managed by TanStack Query via custom hooks in `api/hooks.ts`:

| Hook | Endpoint | Cache Key |
|------|----------|-----------|
| `useProjects()` | GET /api/projects | `["projects"]` |
| `useProjectSessions(id)` | GET /api/projects/:id/sessions | `["sessions", id]` |
| `useSession(id)` | GET /api/sessions/:id | `["session", id]` |
| `useSessionMessages(id)` | GET /api/sessions/:id/messages | `["messages", id]` |
| `useTimeline(id)` | GET /api/sessions/:id/timeline | `["timeline", id]` |
| `useSearch(query)` | GET /api/search | `["search", query]` |
| `useBookmarks(id)` | GET /api/sessions/:id/bookmarks | `["bookmarks", id]` |
| `useSessionStats(id)` | GET /api/sessions/:id/stats | `["stats", id]` |
| `usePerMessageCost(id)` | GET /api/sessions/:id/stats/per-message | `["stats-per-message", id]` |
| `useSessionErrors(id)` | GET /api/sessions/:id/errors | `["errors", id]` |
| `useFileActivity(id)` | GET /api/sessions/:id/files | `["files", id]` |
| `useCompare(a, b)` | GET /api/compare | `["compare", a, b]` |

Mutations for bookmarks (create, update, delete) and on-demand import invalidate their respective query keys on success.

## Key Hooks

| Hook | File | Responsibility |
|------|------|---------------|
| `useKeyboardShortcuts` | `hooks/useKeyboardShortcuts.ts` | Registers all keyboard shortcuts, manages focus navigation, dispatches global actions (Ctrl+Shift+A, Ctrl+D, etc.) |
| `useTextSelection` | `hooks/useTextSelection.ts` | Tracks browser Selection API events, extracts selected text and associated message IDs, writes to selection-store |
| `useConversationSearch` | `hooks/useConversationSearch.ts` | Manages in-conversation search state, debounced matching, match navigation, scroll-to-match |
| `useContentFilters` | `hooks/useContentFilters.ts` | Reads and toggles the `visibleContentTypes` set in layout-store |
| `useErrorDetection` | `hooks/useErrorDetection.ts` | Fetches detected errors for a session, provides error list and error message ID set |

## Virtual Scroll Architecture

The conversation uses `@tanstack/react-virtual` with dynamic row heights:

1. `ConversationView` builds a flat `RowItem[]` array containing both message items and time gap dividers
2. `useVirtualizer` is configured with `estimateSize: () => 120` and `overscan: 5`
3. Each rendered row uses `ref={virtualizer.measureElement}` for actual height measurement
4. When the user scrolls near the bottom (within 10 items), `useInfiniteQuery` fetches the next page of 50 messages
5. After content type filter changes, `virtualizer.measure()` is called to re-measure all visible rows
6. Scroll-to operations use `virtualizer.scrollToIndex(idx, { align: "center", behavior: "smooth" })`
