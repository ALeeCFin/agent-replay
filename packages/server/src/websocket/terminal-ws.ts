import { WebSocketServer, WebSocket } from "ws";
import type { IncomingMessage, Server } from "node:http";
import { terminalManager } from "../services/terminal-manager.js";

type WsMessage =
  | { type: "input"; data: string }
  | { type: "resize"; cols: number; rows: number }
  | { type: "init"; projectPath: string };

function parseWsMessage(raw: string): WsMessage | null {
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

function handleInit(
  ws: WebSocket,
  msg: Extract<WsMessage, { type: "init" }>
): string {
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

function handleMessage(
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

export function attachTerminalWebSocket(server: Server): WebSocketServer {
  const wss = new WebSocketServer({ server, path: "/ws" });

  wss.on("connection", (ws: WebSocket, _req: IncomingMessage) => {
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
