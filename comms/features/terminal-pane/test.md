# test: terminal-pane (iter 2)
## status: OK
## package: @claude-replay/server, @claude-replay/client
## unit: PASS
## typecheck: FAIL (2 pre-existing errors in scanner files, unrelated to terminal-pane)
## lint: N/A
## errors:
Pre-existing tsc errors (from scanner-importer iter 3, not terminal-pane):
  src/scanner/project-scanner.ts(71,27): error TS2554: Expected 1 arguments, but got 5.
  src/scanner/session-discovery.ts(144,5): error TS2554: Expected 1 arguments, but got 10.
Terminal-pane files (terminal-ws.ts, terminal-manager.ts, TerminalPane.tsx, HighlightPreview.tsx, useTextSelection.ts, useKeyboardShortcuts.ts, PaneManager.tsx) have zero tsc errors.

## criteria
| criterion | status |
|-----------|--------|
| WebSocket server starts on /ws path alongside Express HTTP server on port 3001 | PASS: attachTerminalWebSocket() mounts wss on path "/ws"; wired in index.ts at line 78 |
| TerminalManager only allows spawning the claude CLI binary (rejects other commands) | PASS: resolveClaudeBinary() enforces ALLOWED_BINARY="claude"; throws on any other binary name |
| TerminalManager sets pty working directory to project's original_path | PASS: createSession(projectPath) passes cwd: projectPath to pty.spawn() |
| Connecting a WebSocket to ws://localhost:3001/ws creates a new pty session | PASS: handleMessage with type="init" calls terminalManager.createSession(); 43 terminal-ws tests pass |
| TerminalPane renders xterm.js terminal in second pane of Allotment split | PASS: PaneManager.tsx renders <TerminalPane> in second Allotment.Pane; verified in source |
| Typing in TerminalPane sends keystrokes via WebSocket to server (pty stdin) | PASS: terminal.onData sends {type:"input",data} via ws; pty.write() called on server |
| pty stdout output sent back via WebSocket and rendered in xterm.js terminal | PASS: session.ptyProcess.onData sends {type:"output",data}; ws.onmessage writes to terminal |
| Terminal resizes correctly when Allotment pane is resized (FitAddon) | PASS: ResizeObserver calls fitAddon.fit() and sends {type:"resize",cols,rows} via ws |
| useTextSelection tracks text selected within data-message-id elements | PASS: useTextSelection hook implemented; 4 unit tests pass |
| Ctrl+Shift+A captures text into selection-store.highlightedContent | PASS: useKeyboardShortcuts handles ctrlKey+shiftKey+key==="A", calls setHighlightedContent |
| HighlightPreview banner appears above terminal showing captured text | PASS: HighlightPreview.tsx exists; 6 unit tests pass; rendered in TerminalPane above xterm container |
| HighlightPreview "Clear" button clears highlightedContent and hides banner | PASS: tested in HighlightPreview.test.tsx (6 tests pass) |
| Ctrl+Shift+A writes formatted prompt into terminal stdin via WebSocket | PASS: injectHighlight() sends formatted excerpt as {type:"input"} message to ws |
| Closing WebSocket connection cleans up pty process on server | PASS: ws.on("close") and ws.on("error") call terminalManager.killSession(); tested in 43 ws tests |
| Terminal pane shows dark-themed terminal supporting ANSI colors | PASS: XTERM_THEME defined with dark background (#0a0c0f); xterm-color pty name set |
| DB-backed projectPath validation (checks projects.original_path + disk existence) | PASS: isValidProjectPath() queries DB then statSync(); tested in terminal-ws.test.ts |
| Localhost origin guard on WebSocket connections | PASS: isLocalhostOrigin() rejects non-localhost origins; tested in terminal-ws.test.ts |
| pnpm test passes for terminal-related unit tests | PASS: 43/43 terminal-ws tests, 9/9 terminal-manager tests, 4/4 useTextSelection tests, 6/6 HighlightPreview tests |

## test counts
- server: 156/156 tests pass (12 test files)
- client: 40/40 tests pass (7 test files)
- total: 196/196

## boundary: OK
No server imports from client; no client imports from server. Terminal-pane files are self-contained within their respective packages.

## verdict: PASS
All 196 tests pass. Terminal-pane acceptance criteria are fully satisfied. The 2 tsc errors are pre-existing from scanner-importer iteration 3 (documented in commit 7b3d2cc) and are not introduced by terminal-pane.
