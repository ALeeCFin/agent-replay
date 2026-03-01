import { WebSocketServer, WebSocket } from "ws";
import type { IncomingMessage, Server } from "node:http";
import { statSync } from "node:fs";
import { getDb } from "../db/connection.js";
import { terminalManager } from "../services/terminal-manager.js";

// ─── Message Types ─────────────────────────────────────────────────────────────

type WsMessage =
  | { type: "input"; data: string }
  | { type: "resize"; cols: number; rows: number }
  | { type: "init"; projectPath: string };

// ─── Security: project path validation ────────────────────────────────────────

/**
 * Returns the set of known project original_path values from the DB.
 * Extracted as a function so tests can mock getDb without importing the real DB.
 */
export function getKnownProjectPaths(): Set<string> {
  const db = getDb();
  const rows = db
    .prepare<[], { original_path: string }>("SELECT original_path FROM projects")
    .all();
  return new Set(rows.map((r) => r.original_path));
}

/**
 * Validates that `projectPath` is safe to use as a cwd for a terminal session.
 *
 * Two-layer validation:
 *   1. DB check — must be a known project path (listed in `projects.original_path`).
 *   2. Filesystem check — must exist as a directory (guards against stale DB entries).
 *
 * Returns true when the path is safe; false otherwise.
 */
export function isValidProjectPath(projectPath: string): boolean {
  // Reject empty / non-string input
  if (typeof projectPath !== "string" || projectPath.trim() === "") {
    return false;
  }

  // Must be an absolute path (simple guard against relative traversal)
  if (!projectPath.startsWith("/") && !/^[A-Za-z]:[/\\]/.test(projectPath)) {
    return false;
  }

  // Primary check: must be a known project path in the DB
  const knownPaths = getKnownProjectPaths();
  if (!knownPaths.has(projectPath)) {
    return false;
  }

  // Secondary check: must still exist as a directory on disk
  try {
    const stat = statSync(projectPath);
    return stat.isDirectory();
  } catch {
    return false;
  }
}

// ─── Security: origin validation ──────────────────────────────────────────────

/**
 * Returns true when the origin header is from localhost (or absent, which is
 * typical for CLI/native WebSocket clients that don't send an Origin header).
 *
 * Rejects any cross-origin connection from a non-localhost origin so that
 * a malicious web page cannot establish a terminal session via the user's browser.
 */
export function isLocalhostOrigin(req: IncomingMessage): boolean {
  const origin = req.headers["origin"];

  // No origin header — CLI / curl / native WS clients are fine
  if (origin === undefined || origin === "") {
    return true;
  }

  try {
    const url = new URL(origin);
    // url.hostname returns "[::1]" (with brackets) for IPv6 addresses in Node.js
    const host = url.hostname;
    return (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "[::1]" ||
      host === "::1" ||
      host.endsWith(".localhost")
    );
  } catch {
    // Malformed origin header — reject
    return false;
  }
}

// ─── Message parsing ───────────────────────────────────────────────────────────

export function parseWsMessage(raw: string): WsMessage | null {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== "object" || parsed === null || !("type" in parsed)) {
      return null;
    }
    return parsed as WsMessage;
  } catch {
    return null;
  }
}

// ─── Session lifecycle ─────────────────────────────────────────────────────────

function handleInit(
  ws: WebSocket,
  msg: Extract<WsMessage, { type: "init" }>
): string | null {
  if (!isValidProjectPath(msg.projectPath)) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: "error",
          message: `Invalid or unknown project path: ${msg.projectPath}`,
        })
      );
      ws.close();
    }
    return null;
  }

  const session = terminalManager.createSession(msg.projectPath);

  session.ptyProcess.onData((data) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "output", data }));
    }
  });

  session.ptyProcess.onExit(({ exitCode }) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "exit", exitCode }));
      ws.close();
    }
  });

  ws.send(JSON.stringify({ type: "ready", sessionId: session.id }));
  return session.id;
}

export function handleMessage(
  ws: WebSocket,
  raw: string,
  sessionIdRef: { current: string | null }
): void {
  const msg = parseWsMessage(raw);
  if (!msg) return;

  if (msg.type === "init") {
    sessionIdRef.current = handleInit(ws, msg);
    return;
  }

  const id = sessionIdRef.current;
  if (!id) return;

  if (msg.type === "input") {
    terminalManager.write(id, msg.data);
  } else if (msg.type === "resize") {
    terminalManager.resize(id, { cols: msg.cols, rows: msg.rows });
  }
}

// ─── WebSocket server ─────────────────────────────────────────────────────────

export function attachTerminalWebSocket(server: Server): WebSocketServer {
  const wss = new WebSocketServer({ server, path: "/ws" });

  wss.on("connection", (ws: WebSocket, req: IncomingMessage) => {
    // Origin guard — reject non-localhost browser connections
    if (!isLocalhostOrigin(req)) {
      ws.send(
        JSON.stringify({
          type: "error",
          message: "Connection rejected: only localhost origins are permitted.",
        })
      );
      ws.close();
      return;
    }

    const sessionIdRef: { current: string | null } = { current: null };

    ws.on("message", (raw) => {
      handleMessage(ws, raw.toString(), sessionIdRef);
    });

    ws.on("close", () => {
      if (sessionIdRef.current) {
        terminalManager.killSession(sessionIdRef.current);
      }
    });

    ws.on("error", () => {
      if (sessionIdRef.current) {
        terminalManager.killSession(sessionIdRef.current);
      }
    });
  });

  return wss;
}
