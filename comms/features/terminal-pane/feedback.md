# feedback: terminal-pane (iter 1)
## fix:
- SECURITY (critical): Validate `projectPath` in terminal-ws.ts before passing to `createSession()`. Either check against known project `original_path` values from the DB, or at minimum verify it exists as a directory and is not a sensitive system path. Do NOT allow arbitrary user-controlled paths as cwd.
- SECURITY (minor): Add origin validation to WebSocketServer — only allow connections from localhost origins.
- TESTS: Rewrite terminal-ws.test.ts to test the actual WebSocket bridge logic (attachTerminalWebSocket, handleMessage, parseWsMessage, close/error cleanup) instead of duplicating TerminalManager unit tests.
## files:
- packages/server/src/websocket/terminal-ws.ts
- packages/server/src/websocket/__tests__/terminal-ws.test.ts
