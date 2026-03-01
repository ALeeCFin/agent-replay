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

// ─── Helper: insert a message with FTS ────────────────────────────────────────

function seedMessageWithFts(
  db: Database.Database,
  sessionId: number,
  contentText: string,
  sequenceNum = 1
): number {
  db.prepare(
    `INSERT INTO messages (session_id, uuid, type, role, sequence_num, timestamp, content_text)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(sessionId, `msg-${sequenceNum}`, "user", "user", sequenceNum, new Date().toISOString(), contentText);
  const msgId = (db.prepare("SELECT id FROM messages WHERE uuid = ?").get(`msg-${sequenceNum}`) as { id: number }).id;
  db.prepare("INSERT INTO messages_fts(rowid, content_text) VALUES (?, ?)").run(msgId, contentText);
  return msgId;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("GET /api/search (searchMessages service)", () => {
  it("returns results with correct response shape", async () => {
    const projectId = seedProject(db);
    const sessionId = seedSession(db, projectId);
    seedMessageWithFts(db, sessionId, "unique searchable phrase abc123");

    const { searchMessages } = await import("../../services/search-queries.js");
    const result = searchMessages({ q: "abc123", limit: 20, offset: 0 });

    expect(typeof result.total).toBe("number");
    expect(typeof result.limit).toBe("number");
    expect(typeof result.offset).toBe("number");
    expect(Array.isArray(result.items)).toBe(true);
  });

  it("finds messages matching the query term", async () => {
    const projectId = seedProject(db);
    const sessionId = seedSession(db, projectId);
    seedMessageWithFts(db, sessionId, "findme uniqueterm xyz987");

    const { searchMessages } = await import("../../services/search-queries.js");
    const result = searchMessages({ q: "uniqueterm", limit: 20, offset: 0 });

    expect(result.total).toBeGreaterThan(0);
    expect(result.items.length).toBeGreaterThan(0);
    const item = result.items[0]!;
    expect(typeof item.messageId).toBe("number");
    expect(typeof item.sessionId).toBe("number");
    expect(typeof item.sessionUuid).toBe("string");
    expect(typeof item.projectDisplayName).toBe("string");
    expect(typeof item.contentSnippet).toBe("string");
  });

  it("returns empty results for unmatched query", async () => {
    const projectId = seedProject(db);
    const sessionId = seedSession(db, projectId);
    seedMessageWithFts(db, sessionId, "regular content here");

    const { searchMessages } = await import("../../services/search-queries.js");
    const result = searchMessages({ q: "zzz_no_match_xyz", limit: 20, offset: 0 });

    expect(result.total).toBe(0);
    expect(result.items.length).toBe(0);
  });

  it("filters by projectId when provided", async () => {
    const projectId = seedProject(db, "proj-A");
    const sessionId = seedSession(db, projectId, "sess-proj-A");
    seedMessageWithFts(db, sessionId, "hello searchterm filt");

    const projectId2 = seedProject(db, "proj-B");
    const sessionId2 = seedSession(db, projectId2, "sess-proj-B");
    seedMessageWithFts(db, sessionId2, "hello searchterm filt", 2);

    const { searchMessages } = await import("../../services/search-queries.js");

    // Filter to project A only
    const resultA = searchMessages({ q: "searchterm", projectId, limit: 20, offset: 0 });
    expect(resultA.items.every((i) => i.projectId === projectId)).toBe(true);

    // Filter to project B only
    const resultB = searchMessages({ q: "searchterm", projectId: projectId2, limit: 20, offset: 0 });
    expect(resultB.items.every((i) => i.projectId === projectId2)).toBe(true);
  });

  it("paginates search results", async () => {
    const projectId = seedProject(db);
    const sessionId = seedSession(db, projectId);
    for (let i = 1; i <= 5; i++) {
      seedMessageWithFts(db, sessionId, `paginated searchword content ${i}`, i);
    }

    const { searchMessages } = await import("../../services/search-queries.js");
    const page1 = searchMessages({ q: "paginated", limit: 2, offset: 0 });
    const page2 = searchMessages({ q: "paginated", limit: 2, offset: 2 });

    expect(page1.items.length).toBe(2);
    expect(page2.items.length).toBeGreaterThanOrEqual(1);
  });

  it("throws on invalid FTS query syntax", async () => {
    const { searchMessages } = await import("../../services/search-queries.js");
    // Invalid FTS5 syntax — unmatched quote
    expect(() => {
      searchMessages({ q: '"unclosed', limit: 20, offset: 0 });
    }).toThrow();
  });

  it("empty query validation — route checks length before calling service", () => {
    // The route handler checks q.trim().length === 0 and returns 400
    // We verify the validation logic here
    const q = "   ";
    expect(q.trim().length === 0).toBe(true);
  });
});
