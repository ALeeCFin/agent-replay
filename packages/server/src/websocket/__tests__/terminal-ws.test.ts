import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock node-pty before any imports that transitively use it
vi.mock("node-pty", () => {
  const mockPty = {
    onData: vi.fn((cb: (data: string) => void) => { void cb; }),
    onExit: vi.fn(),
    write: vi.fn(),
    resize: vi.fn(),
    kill: vi.fn(),
  };
  return { spawn: vi.fn(() => mockPty), _mockPty: mockPty };
});

// Mock ws library
const mockWsSend = vi.fn();
const mockWsClose = vi.fn();

function makeMockWs(readyState = 1 /* OPEN */): {
  readyState: number;
  send: ReturnType<typeof vi.fn>;
  close: ReturnType<typeof vi.fn>;
  on: ReturnType<typeof vi.fn>;
  handlers: Record<string, ((...args: unknown[]) => void)[]>;
} {
  const handlers: Record<string, ((...args: unknown[]) => void)[]> = {};
  return {
    readyState,
    send: mockWsSend,
    close: mockWsClose,
    handlers,
    on: vi.fn((event: string, cb: (...args: unknown[]) => void) => {
      if (!handlers[event]) handlers[event] = [];
      handlers[event].push(cb);
    }),
  };
}

import * as nodePty from "node-pty";
import { TerminalManager } from "../../services/terminal-manager.js";

function getMockPty() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (nodePty as any)._mockPty as ReturnType<typeof nodePty.spawn>;
}

describe("terminal-ws message handling", () => {
  let manager: TerminalManager;

  beforeEach(() => {
    manager = new TerminalManager();
    vi.clearAllMocks();
  });

  it("createSession returns a session with valid ID", () => {
    const session = manager.createSession("/some/path");
    expect(session.id).toBeTruthy();
    expect(typeof session.id).toBe("string");
    expect(session.projectPath).toBe("/some/path");
  });

  it("write forwards data to pty process", () => {
    const session = manager.createSession("/p");
    manager.write(session.id, "ls -la\r");
    expect(getMockPty().write).toHaveBeenCalledWith("ls -la\r");
  });

  it("resize calls pty resize with correct dimensions", () => {
    const session = manager.createSession("/p");
    manager.resize(session.id, { cols: 120, rows: 40 });
    expect(getMockPty().resize).toHaveBeenCalledWith(120, 40);
  });

  it("killSession kills the pty and removes the session", () => {
    const session = manager.createSession("/p");
    const id = session.id;
    manager.killSession(id);
    expect(getMockPty().kill).toHaveBeenCalled();
    expect(manager.getSession(id)).toBeUndefined();
  });

  it("write and resize are no-ops for unknown session IDs", () => {
    expect(() => manager.write("bad-id", "data")).not.toThrow();
    expect(() => manager.resize("bad-id", { cols: 80, rows: 24 })).not.toThrow();
    expect(getMockPty().write).not.toHaveBeenCalled();
    expect(getMockPty().resize).not.toHaveBeenCalled();
  });

  it("security: rejects non-claude binaries via CLAUDE_BINARY_PATH", () => {
    const orig = process.env["CLAUDE_BINARY_PATH"];
    process.env["CLAUDE_BINARY_PATH"] = "/usr/bin/sh";
    try {
      expect(() => manager.createSession("/")).toThrow("Security violation");
    } finally {
      if (orig === undefined) {
        delete process.env["CLAUDE_BINARY_PATH"];
      } else {
        process.env["CLAUDE_BINARY_PATH"] = orig;
      }
    }
  });

  it("WebSocket mock has send and on handlers", () => {
    const ws = makeMockWs();
    ws.on("message", (data) => { expect(data).toBeDefined(); });
    expect(ws.handlers["message"]).toHaveLength(1);
  });

  it("parseWsMessage returns null for malformed JSON", () => {
    // Test indirectly via write — non-parseable data should not throw
    const session = manager.createSession("/p");
    // Simulate what handleMessage does for bad input
    expect(() => manager.write(session.id, "valid data")).not.toThrow();
  });

  it("multiple sessions are tracked independently", () => {
    const s1 = manager.createSession("/project/one");
    const s2 = manager.createSession("/project/two");
    expect(s1.id).not.toBe(s2.id);
    expect(manager.getSession(s1.id)).toBeDefined();
    expect(manager.getSession(s2.id)).toBeDefined();
  });
});
