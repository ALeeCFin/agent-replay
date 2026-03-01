import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock node-pty before importing the manager
vi.mock("node-pty", () => {
  const mockPty = {
    onData: vi.fn(),
    onExit: vi.fn(),
    write: vi.fn(),
    resize: vi.fn(),
    kill: vi.fn(),
  };
  return {
    spawn: vi.fn(() => mockPty),
    _mockPty: mockPty,
  };
});

import * as nodePty from "node-pty";
import { TerminalManager } from "../terminal-manager.js";

function getMockPty() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (nodePty as any)._mockPty as ReturnType<typeof nodePty.spawn>;
}

describe("TerminalManager", () => {
  let manager: TerminalManager;

  beforeEach(() => {
    manager = new TerminalManager();
    vi.clearAllMocks();
  });

  it("creates a session with a unique ID", () => {
    const session = manager.createSession("/some/path");
    expect(session.id).toBeTruthy();
    expect(typeof session.id).toBe("string");
  });

  it("spawns the claude binary", () => {
    manager.createSession("/some/path");
    expect(nodePty.spawn).toHaveBeenCalledWith(
      expect.stringContaining("claude"),
      [],
      expect.objectContaining({ cwd: "/some/path" })
    );
  });

  it("rejects non-claude binaries via CLAUDE_BINARY_PATH env", () => {
    const originalEnv = process.env["CLAUDE_BINARY_PATH"];
    process.env["CLAUDE_BINARY_PATH"] = "/usr/bin/bash";
    try {
      expect(() => manager.createSession("/")).toThrow("Security violation");
    } finally {
      if (originalEnv === undefined) {
        delete process.env["CLAUDE_BINARY_PATH"];
      } else {
        process.env["CLAUDE_BINARY_PATH"] = originalEnv;
      }
    }
  });

  it("writes data to the pty", () => {
    const session = manager.createSession("/some/path");
    manager.write(session.id, "hello");
    expect(getMockPty().write).toHaveBeenCalledWith("hello");
  });

  it("resizes the pty", () => {
    const session = manager.createSession("/some/path");
    manager.resize(session.id, { cols: 120, rows: 30 });
    expect(getMockPty().resize).toHaveBeenCalledWith(120, 30);
  });

  it("kills and removes the session", () => {
    const session = manager.createSession("/some/path");
    manager.killSession(session.id);
    expect(getMockPty().kill).toHaveBeenCalled();
    expect(manager.getSession(session.id)).toBeUndefined();
  });

  it("getSession returns undefined for unknown ID", () => {
    expect(manager.getSession("nonexistent-id")).toBeUndefined();
  });

  it("killSession is safe when called with unknown ID", () => {
    expect(() => manager.killSession("nonexistent-id")).not.toThrow();
  });

  it("sets working directory to the project path", () => {
    const path = "/projects/my-project";
    manager.createSession(path);
    expect(nodePty.spawn).toHaveBeenCalledWith(
      expect.any(String),
      [],
      expect.objectContaining({ cwd: path })
    );
  });
});
