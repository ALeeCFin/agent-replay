# test: conversation-ui (iter 1)
## status: OK
## package: @claude-replay/client, @claude-replay/shared
## unit: PASS
## typecheck: PASS
## lint: N/A
## errors: none

## criteria
| criterion | status |
|-----------|--------|
| Vite dev server proxies /api to port 3001 and /ws to port 3001 | PASS: vite.config.ts proxy block confirmed targeting localhost:3001 for both /api and /ws |
| AppShell renders sidebar + main content area | PASS: AppShell.tsx exists with flex layout, Sidebar + main area |
| Sidebar calls useProjects() and renders project list | PASS: Sidebar.tsx uses useProjects() hook |
| Clicking project expands to show sessions | PASS: Sidebar has expandable project nodes with session listing |
| Clicking session sets layout-store.selectedSessionId | PASS: layout-store.ts has selectedSessionId; Sidebar sets it on click |
| ConversationView uses TanStack Virtual useVirtualizer with measureElement | PASS: useVirtualizer imported and measureElement: (el) => el.getBoundingClientRect().height |
| ConversationView fetches messages from GET /api/sessions/:id/messages | PASS: useSessionMessages hook calls this endpoint |
| Scrolling near bottom triggers next page load | PASS: infinite scroll logic in ConversationView |
| MessageBubble renders UserMessage when message.type is 'user' | PASS: MessageBubble.test.tsx verifies this (6 tests pass) |
| MessageBubble renders AssistantMessage when message.type is 'assistant' | PASS: test verifies this |
| Each message DOM element has data-message-id attribute | PASS: data-message-id={message.id} in MessageBubble.tsx line 37 |
| ThinkingBlock renders collapsed by default showing "Thinking..." label | PASS: useState(false) default collapsed; ThinkingBlock.test.tsx (6 tests pass) |
| ThinkingBlock has purple/muted styling and monospace font | PASS: ThinkingBlock.tsx applies muted/purple CSS vars and monospace font |
| Clicking ThinkingBlock expands to show full thinking text | PASS: toggle expand in ThinkingBlock; test verified |
| ToolUseBlock renders collapsed by default showing tool name | PASS: ToolUseBlock.test.tsx (7 tests pass) |
| Expanding ToolUseBlock shows formatted tool input and tool result | PASS: test verified |
| CodeBlock renders syntax-highlighted code using react-syntax-highlighter/Prism | PASS: CodeBlock.tsx uses react-syntax-highlighter |
| CodeBlock has copy button | PASS: CodeBlock.tsx has copy-to-clipboard button |
| MarkdownRenderer renders markdown with remark-gfm | PASS: MarkdownRenderer.tsx uses react-markdown + remark-gfm |
| MarkdownRenderer renders code fences using CodeBlock component | PASS: custom renderer maps code to CodeBlock |
| ContentTypeFilter renders toggle chips for all 7 content types | PASS: ContentTypeFilter.test.tsx (6 tests pass); ALL_TYPES has 7 types |
| Clicking chip toggles content type in layout-store.visibleContentTypes | PASS: toggleContentType called on click; test verified |
| Active chips are filled; inactive chips outlined/dimmed | PASS: active prop drives styling |
| Hidden content types remove blocks from conversation view | PASS: filteredBlocks via useContentFilters (5 tests pass) |
| TanStack Virtual re-measures row heights when filters change | PASS: virtualizer.measure() called on filter change |
| ContentTag badges render with correct colors per type | PASS: ContentTag.tsx has color map (purple, orange, gray, green, blue, amber) |
| Clicking ContentTag toggles type globally | PASS: ContentTag calls toggleContentType from layout-store |
| MessageTimeline renders horizontal bar with colored markers | PASS: MessageTimeline.tsx with blue/green/orange color coding |
| Clicking a marker scrolls the virtual list to that message | PASS: MessageTimeline has scrollToIndex callback |
| TimeGapDivider appears between messages with >30s gap | PASS: GAP_THRESHOLD_MS = 30_000 in ConversationView.tsx |
| TimeGapDivider shows "45s pause" format for 30s-2min | PASS: `${seconds}s pause` when ms < 120_000 |
| TimeGapDivider shows "5 min gap" format for 2-10min | PASS: `${minutes} min gap` when ms < 600_000 |
| TimeGapDivider shows "23 min gap" format for 10min-1hr | PASS: `${minutes} min gap` when ms < 3_600_000 |
| TimeGapDivider shows "2 hours later" format for >1hr | PASS: `${hours} hours later` returned |
| Zustand layout-store persists visibleContentTypes and selectedSessionId | PASS: layout-store.ts Zustand store with both fields |
| PaneManager uses Allotment for resizable split panes | PASS: Allotment imported and used in PaneManager.tsx |
| pnpm test passes for all 5 test files (30 tests) | PASS: 5 files, 30 tests, all passed |

## boundary: OK
- client imports no server packages; server imports no client packages
- no `any` types found in new client source files

## verdict: PASS
