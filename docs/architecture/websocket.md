# WebSocket Terminal Protocol

The terminal integration uses a WebSocket connection between the browser (xterm.js) and the server (node-pty via ws).

## Architecture

```mermaid
sequenceDiagram
    participant XTerm as Browser<br/>xterm.js
    participant WS as WebSocket<br/>Server /ws
    participant Manager as TerminalManager
    participant PTY as node-pty<br/>claude CLI

    Note over XTerm,WS: Connection Phase
    XTerm->>WS: WebSocket connect /ws
    WS->>WS: Validate localhost origin
    XTerm->>WS: {type: "init", projectPath: "/path/to/project"}
    WS->>WS: Validate projectPath (DB + filesystem)
    WS->>Manager: createSession(projectPath)
    Manager->>PTY: pty.spawn("claude", [], {cwd: projectPath})
    PTY-->>Manager: IPty handle
    Manager-->>WS: TerminalSession {id, ptyProcess}
    WS-->>XTerm: {type: "ready", sessionId: "uuid"}

    Note over XTerm,PTY: Data Phase
    XTerm->>WS: {type: "input", data: "ls\r"}
    WS->>Manager: write(id, data)
    Manager->>PTY: ptyProcess.write(data)
    PTY-->>Manager: onData callback
    Manager-->>WS: data string
    WS-->>XTerm: {type: "output", data: "..."}

    Note over XTerm,PTY: Resize
    XTerm->>WS: {type: "resize", cols: 120, rows: 40}
    WS->>Manager: resize(id, {cols, rows})
    Manager->>PTY: ptyProcess.resize(cols, rows)

    Note over XTerm,PTY: Teardown
    XTerm->>WS: WebSocket close
    WS->>Manager: killSession(id)
    Manager->>PTY: ptyProcess.kill()
```

## Message Format

### Client-to-Server Messages

| Type | Fields | Description |
|------|--------|-------------|
| `init` | `projectPath: string` | Initialize a terminal session with the given working directory |
| `input` | `data: string` | Send keyboard input to the PTY process |
| `resize` | `cols: number, rows: number` | Resize the PTY to match the terminal dimensions |

### Server-to-Client Messages

| Type | Fields | Description |
|------|--------|-------------|
| `ready` | `sessionId: string` | Session created successfully, terminal is ready |
| `output` | `data: string` | PTY process output (stdout/stderr) |
| `exit` | `exitCode: number` | PTY process has exited |
| `error` | `message: string` | Error message (invalid path, rejected origin, etc.) |

All messages are JSON-encoded strings.

## Connection Lifecycle

### Opening

1. Client creates a WebSocket connection to `ws://localhost:3001/ws`
2. Server validates the `Origin` header -- only localhost origins are permitted (CLI/native clients without an Origin header are also allowed)
3. If origin is rejected, the server sends an error message and closes the connection
4. Client sends an `init` message with the project path
5. Server validates the project path:
   - Must be an absolute path
   - Must exist in the `projects` table (known project)
   - Must still exist as a directory on disk
6. If validation fails, server sends an error and closes the connection
7. On success, `TerminalManager.createSession()` spawns the `claude` binary via `node-pty` with the project path as cwd
8. Server registers `onData` and `onExit` callbacks on the PTY process
9. Server sends `{type: "ready"}` to the client

### Data Flow

- **Input**: Client keyboard events are sent as `{type: "input", data: "..."}`. The server writes the data to the PTY's stdin.
- **Output**: PTY stdout/stderr data triggers the `onData` callback, which sends `{type: "output", data: "..."}` to the client. xterm.js renders the output.
- **Resize**: When the browser window or pane is resized, a `ResizeObserver` fires, the `FitAddon` recalculates dimensions, and the client sends `{type: "resize", cols, rows}`.

### Closing

- When the WebSocket closes (user navigates away, closes tab, or removes pane), the server kills the PTY process via `TerminalManager.killSession()`
- When the PTY process exits on its own (e.g., user types `exit`), the server sends `{type: "exit", exitCode}` and closes the WebSocket
- WebSocket errors also trigger PTY cleanup

## Security Considerations

### Origin Validation

The `isLocalhostOrigin()` function rejects WebSocket connections from non-localhost origins. This prevents a malicious web page from establishing a terminal session via the user's browser. Accepted origins:

- `localhost`
- `127.0.0.1`
- `[::1]` / `::1`
- `*.localhost` subdomains
- No `Origin` header (CLI/native clients)

### Binary Restriction

The `TerminalManager` only spawns the `claude` binary. The `resolveClaudeBinary()` method validates that the binary name starts with "claude". The binary path can be overridden via `CLAUDE_BINARY_PATH` but must still pass the name check.

### Project Path Validation

Before spawning a terminal, the project path is validated against two layers:

1. **Database check** -- Must be a known project path in the `projects.original_path` column
2. **Filesystem check** -- Must exist as a directory on disk

This prevents arbitrary directory traversal.
