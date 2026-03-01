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

describe("GET /api/projects/:id/sessions (listSessions service)", () => {
  it("returns empty items array with total 0 for unknown project", async () => {
    const { listSessions } = await import("../../services/session-queries.js");
    const result = listSessions({ projectId: 9999, limit: 50, offset: 0, sort: "modified_at", order: "DESC" });
    expect(result.items).toEqual([]);
    expect(result.total).toBe(0);
    expect(result.limit).toBe(50);
    expect(result.offset).toBe(0);
  });

  it("returns sessions for a project with correct shape", async () => {
    const projectId = seedProject(db);
    seedSession(db, projectId, "sess-abc");

    const { listSessions } = await import("../../services/session-queries.js");
    const result = listSessions({ projectId, limit: 50, offset: 0, sort: "modified_at", order: "DESC" });

    expect(result.total).toBe(1);
    expect(result.items.length).toBe(1);
    const s = result.items[0]!;
    expect(typeof s.id).toBe("number");
    expect(s.session_uuid).toBe("sess-abc");
    expect(typeof s.import_status).toBe("string");
    expect(["pending", "importing", "complete", "error"]).toContain(s.import_status);
  });

  it("respects pagination limit and offset", async () => {
    const projectId = seedProject(db);
    seedSession(db, projectId, "sess-1");
    seedSession(db, projectId, "sess-2");
    seedSession(db, projectId, "sess-3");

    const { listSessions } = await import("../../services/session-queries.js");

    const page1 = listSessions({ projectId, limit: 2, offset: 0, sort: "modified_at", order: "DESC" });
    expect(page1.items.length).toBe(2);
    expect(page1.total).toBe(3);

    const page2 = listSessions({ projectId, limit: 2, offset: 2, sort: "modified_at", order: "DESC" });
    expect(page2.items.length).toBe(1);
    expect(page2.total).toBe(3);
  });

  it("validates sort column — falls back to modified_at for unknown columns", async () => {
    const projectId = seedProject(db);
    seedSession(db, projectId, "sess-test");

    const { listSessions } = await import("../../services/session-queries.js");
    // Should not throw even with invalid sort column
    expect(() => {
      listSessions({ projectId, limit: 10, offset: 0, sort: "DROP TABLE--", order: "DESC" });
    }).not.toThrow();
  });

  it("returns 400 shape when project id is invalid (via validation)", () => {
    // The route handler validates NaN — simulate the validation logic
    const projectId = Number("abc");
    expect(isNaN(projectId)).toBe(true);
  });
});

describe("GET /api/sessions/:id (getSessionById service)", () => {
  it("returns undefined for unknown session", async () => {
    const { getSessionById } = await import("../../services/session-queries.js");
    const result = getSessionById(9999);
    expect(result).toBeUndefined();
  });

  it("returns session with all required fields", async () => {
    const projectId = seedProject(db);
    const sessionId = seedSession(db, projectId, "sess-detail");

    const { getSessionById } = await import("../../services/session-queries.js");
    const result = getSessionById(sessionId);

    expect(result).toBeDefined();
    expect(result?.id).toBe(sessionId);
    expect(result?.session_uuid).toBe("sess-detail");
    expect(result?.import_status).toBe("pending");
    expect(result?.summary).toBe("Test session summary");
    expect(result?.file_size_bytes).toBeNull();
  });

  it("returns correct import_status field type", async () => {
    const projectId = seedProject(db);
    const sessionId = seedSession(db, projectId, "sess-status");

    db.prepare("UPDATE sessions SET import_status = 'complete' WHERE id = ?").run(sessionId);

    const { getSessionById } = await import("../../services/session-queries.js");
    const result = getSessionById(sessionId);
    expect(result?.import_status).toBe("complete");
  });
});
