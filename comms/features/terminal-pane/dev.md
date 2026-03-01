# dev: terminal-pane (iter 2)
## files
- packages/server/src/websocket/terminal-ws.ts (modified)
- packages/server/src/websocket/__tests__/terminal-ws.test.ts (rewritten)
## notes: Applied all three feedback fixes — DB-backed projectPath validation (checks `projects.original_path` + disk existence), localhost origin guard on WebSocket connections, and a full rewrite of terminal-ws.test.ts to test the actual bridge logic (parseWsMessage, isValidProjectPath, isLocalhostOrigin, handleMessage, close/error cleanup, pty onData/onExit callbacks).
## status: done (43/43 tests pass, 156/156 total server tests pass)
