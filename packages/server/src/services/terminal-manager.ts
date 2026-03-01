import * as pty from "node-pty";
import { randomUUID } from "node:crypto";

const ALLOWED_BINARY = "claude";

export interface TerminalSession {
  id: string;
  ptyProcess: pty.IPty;
  projectPath: string;
}

export interface ResizeOptions {
  cols: number;
  rows: number;
}

/**
 * Manages node-pty terminal sessions.
 * Only the `claude` binary may be spawned — all other commands are rejected.
 */
export class TerminalManager {
  private sessions = new Map<string, TerminalSession>();

  createSession(projectPath: string): TerminalSession {
    const id = randomUUID();
    const shell = this.resolveClaudeBinary();

    const ptyProcess = pty.spawn(shell, [], {
      name: "xterm-color",
      cols: 80,
      rows: 24,
      cwd: projectPath,
      env: { ...process.env } as Record<string, string>,
    });

    const session: TerminalSession = { id, ptyProcess, projectPath };
    this.sessions.set(id, session);
    return session;
  }

  getSession(id: string): TerminalSession | undefined {
    return this.sessions.get(id);
  }

  write(id: string, data: string): void {
    const session = this.sessions.get(id);
    if (session) {
      session.ptyProcess.write(data);
    }
  }

  resize(id: string, opts: ResizeOptions): void {
    const session = this.sessions.get(id);
    if (session) {
      session.ptyProcess.resize(opts.cols, opts.rows);
    }
  }

  killSession(id: string): void {
    const session = this.sessions.get(id);
    if (session) {
      try {
        session.ptyProcess.kill();
      } catch {
        // Process may already be dead
      }
      this.sessions.delete(id);
    }
  }

  /**
   * Resolves the path to the claude binary.
   * Validates that only the claude binary is allowed.
   */
  private resolveClaudeBinary(): string {
    const binaryPath = process.env["CLAUDE_BINARY_PATH"] ?? ALLOWED_BINARY;
    const basename = binaryPath.split(/[\\/]/).pop() ?? "";

    if (!basename.startsWith(ALLOWED_BINARY)) {
      throw new Error(
        `Security violation: only the '${ALLOWED_BINARY}' binary is allowed, got '${binaryPath}'`
      );
    }

    return binaryPath;
  }
}

export const terminalManager = new TerminalManager();
