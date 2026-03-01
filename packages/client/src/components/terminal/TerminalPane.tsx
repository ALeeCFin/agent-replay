import React, { useEffect, useRef, useCallback } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import "@xterm/xterm/css/xterm.css";
import { HighlightPreview } from "./HighlightPreview.js";
import { useSelectionStore } from "../../stores/selection-store.js";

const WS_URL = "ws://localhost:3001/ws";

const XTERM_THEME = {
  background: "#0a0c0f",
  foreground: "#c8ccd4",
  cursor: "#5b9bf7",
  cursorAccent: "#0a0c0f",
  selectionBackground: "#2a4a7a",
  black: "#282d38",
  red: "#d94452",
  green: "#3fbc73",
  yellow: "#d4a240",
  blue: "#4a90d9",
  magenta: "#7c6fad",
  cyan: "#56b6c2",
  white: "#c8ccd4",
  brightBlack: "#505461",
  brightRed: "#d94452",
  brightGreen: "#3fbc73",
  brightYellow: "#d4a240",
  brightBlue: "#5b9bf7",
  brightMagenta: "#7c6fad",
  brightCyan: "#56b6c2",
  brightWhite: "#d4d7de",
};

function createTerminal(): { terminal: Terminal; fitAddon: FitAddon } {
  const terminal = new Terminal({
    theme: XTERM_THEME,
    fontFamily: "JetBrains Mono, monospace",
    fontSize: 13,
    lineHeight: 1.4,
    cursorBlink: true,
    allowTransparency: false,
    scrollback: 5000,
  });

  const fitAddon = new FitAddon();
  terminal.loadAddon(fitAddon);
  terminal.loadAddon(new WebLinksAddon());

  return { terminal, fitAddon };
}

interface WsServerMessage {
  type: "output" | "ready" | "exit";
  data?: string;
  sessionId?: string;
  exitCode?: number;
}

interface TerminalPaneProps {
  /** Working directory for the claude CLI process. Defaults to user home or root. */
  projectPath?: string;
}

export function TerminalPane({ projectPath = "/" }: TerminalPaneProps): React.ReactElement {
  const containerRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const highlightedContent = useSelectionStore((s) => s.highlightedContent);
  const pendingInjectRef = useRef<string | null>(null);

  const sendToWs = useCallback((payload: object) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  const injectHighlight = useCallback(
    (content: string) => {
      const formatted = `\r\nAnalyze this conversation excerpt:\r\n---\r\n${content}\r\n---\r\n`;
      sendToWs({ type: "input", data: formatted });
    },
    [sendToWs]
  );

  // Inject when highlightedContent changes (set by Ctrl+Shift+A)
  useEffect(() => {
    if (!highlightedContent) return;
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      injectHighlight(highlightedContent);
    } else {
      // Queue for when WS connects
      pendingInjectRef.current = highlightedContent;
    }
  }, [highlightedContent, injectHighlight]);

  useEffect(() => {
    if (!containerRef.current) return;

    const { terminal, fitAddon } = createTerminal();
    terminalRef.current = terminal;
    fitAddonRef.current = fitAddon;

    terminal.open(containerRef.current);
    fitAddon.fit();

    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: "init", projectPath }));
    };

    ws.onmessage = (event: MessageEvent) => {
      const msg = JSON.parse(event.data as string) as WsServerMessage;
      if (msg.type === "output" && msg.data) {
        terminal.write(msg.data);
      } else if (msg.type === "ready" && pendingInjectRef.current) {
        injectHighlight(pendingInjectRef.current);
        pendingInjectRef.current = null;
      }
    };

    ws.onclose = () => {
      terminal.writeln("\r\n\x1b[90m[Connection closed]\x1b[0m");
    };

    terminal.onData((data) => {
      sendToWs({ type: "input", data });
    });

    const observer = new ResizeObserver(() => {
      fitAddon.fit();
      const dims = fitAddon.proposeDimensions();
      if (dims) {
        sendToWs({ type: "resize", cols: dims.cols, rows: dims.rows });
      }
    });

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => {
      observer.disconnect();
      ws.close();
      terminal.dispose();
      terminalRef.current = null;
      fitAddonRef.current = null;
      wsRef.current = null;
    };
  }, [projectPath, sendToWs, injectHighlight]);

  return (
    <div
      className="terminal-pane"
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        background: "#0a0c0f",
        fontFamily: "var(--font-mono)",
        overflow: "hidden",
      }}
    >
      <HighlightPreview />
      <div
        ref={containerRef}
        style={{
          flex: 1,
          overflow: "hidden",
          padding: "4px",
        }}
        aria-label="Claude Code terminal"
      />
    </div>
  );
}
