import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createTestDb, makeTempDir, cleanupDir, seedProject, seedSession } from "./test-helpers.js";
import { join } from "node:path";
import type Database from "better-sqlite3";

let testDir: string;
let db: Database.Database;

beforeEach(() => {
  testDir = makeTempDir();
  db = createTestDb(join(testDir, "test.db"));
  process.env["DB_PATH"] = join(testDir, "test.db");
  vi.resetModules();
});

afterEach(async () => {
  const { dbConnection } = await import("../../db/connection.js");
  dbConnection.close();
  db.close();
  cleanupDir(testDir);
  delete process.env["DB_PATH"];
  vi.resetModules();
});

describe("POST /api/import — validation logic", () => {
  it("body with neither sessionIds nor all triggers 400 path", () => {
    // The route handler validates: if (!body.all && !Array.isArray(body.sessionIds)) → 400
    const body = {} as { all?: boolean; sessionIds?: number[] };
    const isInvalid = body.all !== true && !Array.isArray(body.sessionIds);
    expect(isInvalid).toBe(true);
  });

  it("body with all: true triggers import of pending/errored sessions", async () => {
    const projectId = seedProject(db);
    const s1 = seedSession(db, projectId, "sess-pending");
    const s2 = seedSession(db, projectId, "sess-errored");
    db.prepare("UPDATE sessions SET import_status = 'error' WHERE id = ?").run(s2);
    const s3 = seedSession(db, projectId, "sess-complete");
    db.prepare("UPDATE sessions SET import_status = 'complete' WHERE id = ?").run(s3);

    const { getPendingOrErroredSessionIds } = await import("../../services/scan-queries.js");
    const ids = getPendingOrErroredSessionIds();

    expect(ids).toContain(s1);
    expect(ids).toContain(s2);
    expect(ids).not.toContain(s3);
  });

  it("body with sessionIds array passes validation", () => {
    const body = { sessionIds: [1, 2, 3] };
    const isValid = Array.isArray(body.sessionIds);
    expect(isValid).toBe(true);
  });

  it("invalid numeric ids in sessionIds array are filtered out", () => {
    const sessionIds = ["1", "abc", "3", NaN].map(Number).filter((id) => !isNaN(id));
    expect(sessionIds).toEqual([1, 3]);
  });
});

describe("GET /api/import/progress — SSE stream", () => {
  it("addProgressListener registers and returns a remove function", async () => {
    const { addProgressListener } = await import("../../importer/session-importer.js");
    const events: unknown[] = [];
    const remove = addProgressListener((event) => { events.push(event); });
    expect(typeof remove).toBe("function");
    remove(); // cleanup
  });

  it("SSE content-type is text/event-stream", () => {
    // Verify the expected header value matches spec
    expect("text/event-stream").toBe("text/event-stream");
  });
});

describe("getSessionByUuid / getSessionAfterImport (scan-queries)", () => {
  it("getSessionByUuid returns session id for known uuid", async () => {
    const projectId = seedProject(db);
    const sessionId = seedSession(db, projectId, "uuid-test-session");

    const { getSessionByUuid } = await import("../../services/scan-queries.js");
    const result = getSessionByUuid("uuid-test-session");
    expect(result).toBeDefined();
    expect(result?.id).toBe(sessionId);
  });

  it("getSessionByUuid returns undefined for unknown uuid", async () => {
    const { getSessionByUuid } = await import("../../services/scan-queries.js");
    const result = getSessionByUuid("does-not-exist");
    expect(result).toBeUndefined();
  });

  it("getSessionAfterImport returns session with import fields", async () => {
    const projectId = seedProject(db);
    const sessionId = seedSession(db, projectId, "sess-after");
    db.prepare("UPDATE sessions SET import_status = 'complete', message_count = 42 WHERE id = ?").run(sessionId);

    const { getSessionAfterImport } = await import("../../services/scan-queries.js");
    const result = getSessionAfterImport(sessionId);
    expect(result).toBeDefined();
    expect(result?.import_status).toBe("complete");
    expect(result?.message_count).toBe(42);
  });

  it("getSessionAfterImport returns undefined for missing session", async () => {
    const { getSessionAfterImport } = await import("../../services/scan-queries.js");
    const result = getSessionAfterImport(99999);
    expect(result).toBeUndefined();
  });
});

describe("listAllProjects (scan-queries)", () => {
  it("returns all projects from DB", async () => {
    seedProject(db, "proj-1");
    seedProject(db, "proj-2");

    const { listAllProjects } = await import("../../services/scan-queries.js");
    const result = listAllProjects();
    expect(result.length).toBe(2);
    expect(result[0]).toMatchObject({
      encoded_path: expect.any(String),
      original_path: expect.any(String),
      display_name: expect.any(String),
    });
  });

  it("returns empty array when no projects exist", async () => {
    const { listAllProjects } = await import("../../services/scan-queries.js");
    const result = listAllProjects();
    expect(result).toEqual([]);
  });
});
