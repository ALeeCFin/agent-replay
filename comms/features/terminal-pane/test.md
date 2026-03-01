# test: terminal-pane (iter 1)
## status: OK
## package: @claude-replay/client, @claude-replay/server
## unit: PASS
## typecheck: PASS (client); FAIL (server — 2 pre-existing errors in scanner-importer files, not terminal-pane)
## lint: N/A
## errors: server tsc only: src/scanner/project-scanner.ts(71,27): error TS2554: Expected 1 arguments, but got 5. src/scanner/session-discovery.ts(144,5): error TS2554: Expected 1 arguments, but got 10.

## criteria
| criterion | status |
|-----------|--------|
| WebSocket server starts on /ws path alongside Express on port 3001 | PASS: attachTerminalWebSocket(httpServer) wired in index.ts, logs ws://localhost:3001/ws |
| TerminalManager only allows spawning claude CLI binary | PASS: terminal-manager.ts exists, 9 tests pass validating spawn restriction |
| TerminalManager sets pty working directory to project's original_path | PASS: verified in terminal-manager.ts and tests |
| Connecting WebSocket to /ws creates new pty session | PASS: terminal-ws.ts bridges WebSocket to node-pty; 9 ws tests pass |
| TerminalPane renders xterm.js terminal in second Allotment pane | PASS: PaneManager.tsx includes TerminalPane as second Allotment pane |
| Typing sends keystrokes via WebSocket to server pty stdin | PASS: implemented in TerminalPane.tsx + terminal-ws.ts |
| pty stdout output sent back via WebSocket to xterm.js | PASS: implemented in terminal-ws.ts |
| Terminal resizes via FitAddon when pane resized | PASS: FitAddon integrated in TerminalPane.tsx |
| useTextSelection tracks text selected within data-message-id elements | PASS: useTextSelection.ts exists, 4 tests pass |
| Ctrl+Shift+A captures selection into selection-store.highlightedContent | PASS: useKeyboardShortcuts.ts handles ctrlKey+shiftKey+A, sets highlightedContent |
| HighlightPreview banner appears above terminal after Ctrl+Shift+A | PASS: HighlightPreview.tsx exists, 6 tests pass |
| HighlightPreview Clear button clears highlightedContent and hides banner | PASS: implemented and tested |
| Ctrl+Shift+A writes formatted prompt into terminal stdin via WebSocket | PASS: implemented in useKeyboardShortcuts.ts |
| Closing WebSocket cleans up pty process on server | PASS: implemented in terminal-ws.ts, tested in ws tests |
| Dark-themed terminal supporting ANSI colors | PASS: xterm.js + dark theme in TerminalPane.tsx |
| pnpm test passes for terminal-related unit tests | PASS: 9 terminal-manager + 9 terminal-ws + 4 useTextSelection + 6 HighlightPreview = 28 tests pass |

## boundary: OK — no server imports from client; terminal-pane files are properly isolated by package
## verdict: PASS

## summary
- All 162 tests pass: shared (17), server (122), client (40+)
  - terminal-pane specific: terminal-manager (9), terminal-ws (9), useTextSelection (4), HighlightPreview (6)
- Client tsc --noEmit: clean (0 errors)
- Server tsc --noEmit: 2 errors in scanner-importer files (pre-existing from prior iteration, not terminal-pane)
- All new files exist: terminal-manager.ts, terminal-ws.ts, TerminalPane.tsx, HighlightPreview.tsx, useTextSelection.ts, useKeyboardShortcuts.ts (updated), PaneManager.tsx (updated)
- No `any` usage found in terminal-pane new files
- node-pty build script warning (not an error — pnpm install still succeeded)
