# review: terminal-pane
## verdict: CHANGES_REQUESTED
## score: 7
## quality_score: 92
## security: FAIL
## data_safety: PASS
## requirements: PASS
## test_coverage: PASS
## architecture: PASS
## design_system: PASS
## issues:
- SECURITY: `terminal-ws.ts` line 26 passes user-controlled `msg.projectPath` from WebSocket init message directly to `terminalManager.createSession()` as `cwd` with zero validation. A rogue WebSocket client can set the claude CLI working directory to any path on the filesystem. Validate `projectPath` against known project `original_path` values from the DB, or at minimum verify it exists and is a directory.
- SECURITY (minor): `attachTerminalWebSocket` in `terminal-ws.ts` creates `WebSocketServer` without a `verifyClient` callback for origin validation. For a local-only tool this is low risk but should be noted; recommend adding origin check for `localhost`.
- TEST GAP: `terminal-ws.test.ts` re-tests `TerminalManager` methods rather than the actual `attachTerminalWebSocket` bridge function. The 9 WS tests never exercise `handleMessage`, `parseWsMessage`, or the WebSocket close/error cleanup path. Consider testing `attachTerminalWebSocket` with a mock `WebSocketServer` or at least unit-testing `handleMessage`/`parseWsMessage` directly.
