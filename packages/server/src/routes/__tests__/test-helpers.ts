/**
 * Shared test helpers for route handler tests.
 * Creates a test DB, seeds data, and provides a mock request/response pair
 * for testing route handlers without HTTP (no supertest needed).
 */
import Database from "better-sqlite3";
import { existsSync, mkdirSync, readFileSync, rmSync, mkdtempSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import type { Request, Response } from "express";

const __dirname = dirname(fileURLToPath(import.meta.url));

// ─── DB helpers ───────────────────────────────────────────────────────────────

export function createTestDb(dbPath: string): Database.Database {
  const schemaPath = join(__dirname, "../../db/schema.sql");
  const dir = dirname(dbPath);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(readFileSync(schemaPath, "utf-8"));
  return db;
}

export function makeTempDir(): string {
  return mkdtempSync(join(tmpdir(), "claude-replay-routes-test-"));
}

export function cleanupDir(dir: string): void {
  if (existsSync(dir)) {
    try { rmSync(dir, { recursive: true, force: true }); } catch { /* windows */ }
  }
}

// ─── Seed helpers ─────────────────────────────────────────────────────────────

export function seedProject(db: Database.Database, encodedPath = "test-proj"): number {
  db.prepare(
    "INSERT INTO projects (encoded_path, original_path, display_name, last_modified) VALUES (?, ?, ?, ?)"
  ).run(encodedPath, "/test", "Test Project", new Date().toISOString());
  return (db.prepare("SELECT id FROM projects WHERE encoded_path = ?").get(encodedPath) as { id: number }).id;
}

export function seedSession(db: Database.Database, projectId: number, uuid = "sess-test"): number {
  db.prepare(
    `INSERT INTO sessions (project_id, session_uuid, jsonl_path, summary, message_count, created_at, modified_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(projectId, uuid, "/path/to/session.jsonl", "Test session summary", 0, new Date().toISOString(), new Date().toISOString());
  return (db.prepare("SELECT id FROM sessions WHERE session_uuid = ?").get(uuid) as { id: number }).id;
}

export function seedMessage(
  db: Database.Database,
  sessionId: number,
  opts: { type?: string; sequenceNum?: number; uuid?: string } = {}
): number {
  const type = opts.type ?? "user";
  const seq = opts.sequenceNum ?? 1;
  const uuid = opts.uuid ?? `msg-${seq}`;
  db.prepare(
    `INSERT INTO messages (session_id, uuid, type, role, sequence_num, timestamp, content_text)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(sessionId, uuid, type, type, seq, new Date().toISOString(), "Hello world");
  return (db.prepare("SELECT id FROM messages WHERE uuid = ?").get(uuid) as { id: number }).id;
}

// ─── Mock request/response factory ────────────────────────────────────────────

export interface MockResponse {
  statusCode: number;
  body: unknown;
  headers: Record<string, string>;
  res: Response;
}

export function mockReqRes(overrides: {
  params?: Record<string, string>;
  query?: Record<string, string>;
  body?: unknown;
}): { req: Request; mockRes: MockResponse } {
  const mockRes: MockResponse = {
    statusCode: 200,
    body: undefined,
    headers: {},
    res: {} as Response,
  };

  const res = {
    status(code: number) {
      mockRes.statusCode = code;
      return res;
    },
    json(data: unknown) {
      mockRes.body = data;
      return res;
    },
    send(data: unknown) {
      mockRes.body = data;
      return res;
    },
    setHeader(name: string, value: string) {
      mockRes.headers[name.toLowerCase()] = value;
      return res;
    },
    flushHeaders() { return res; },
    write() { return res; },
    on() { return res; },
  } as unknown as Response;

  mockRes.res = res;

  const req = {
    params: overrides.params ?? {},
    query: overrides.query ?? {},
    body: overrides.body ?? {},
  } as unknown as Request;

  return { req, mockRes };
}
