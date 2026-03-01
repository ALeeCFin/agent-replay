import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createTestDb, makeTempDir, cleanupDir, seedProject, seedSession, seedMessage } from "./test-helpers.js";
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

describe("GET /api/sessions/:id/messages (listMessages service)", () => {
  it("returns empty items with total 0 for unknown session", async () => {
    const { listMessages } = await import("../../services/message-queries.js");
    const result = listMessages(9999, 50, 0);
    expect(result.items).toEqual([]);
    expect(result.total).toBe(0);
    expect(result.limit).toBe(50);
    expect(result.offset).toBe(0);
  });

  it("returns messages with content_blocks array", async () => {
    const projectId = seedProject(db);
    const sessionId = seedSession(db, projectId);
    seedMessage(db, sessionId, { type: "user", sequenceNum: 1 });

    const { listMessages } = await import("../../services/message-queries.js");
    const result = listMessages(sessionId, 50, 0);

    expect(result.total).toBe(1);
    expect(result.items.length).toBe(1);
    const msg = result.items[0]!;
    expect(msg.type).toBe("user");
    expect(Array.isArray(msg.content_blocks)).toBe(true);
  });

  it("returns messages ordered by sequence_num ascending", async () => {
    const projectId = seedProject(db);
    const sessionId = seedSession(db, projectId);
    seedMessage(db, sessionId, { type: "user", sequenceNum: 1, uuid: "m1" });
    seedMessage(db, sessionId, { type: "assistant", sequenceNum: 2, uuid: "m2" });
    seedMessage(db, sessionId, { type: "user", sequenceNum: 3, uuid: "m3" });

    const { listMessages } = await import("../../services/message-queries.js");
    const result = listMessages(sessionId, 50, 0);

    expect(result.items.length).toBe(3);
    expect(result.items[0]?.sequence_num).toBe(1);
    expect(result.items[1]?.sequence_num).toBe(2);
    expect(result.items[2]?.sequence_num).toBe(3);
  });

  it("paginates correctly — page 1 and page 2", async () => {
    const projectId = seedProject(db);
    const sessionId = seedSession(db, projectId);
    for (let i = 1; i <= 5; i++) {
      seedMessage(db, sessionId, { type: "user", sequenceNum: i, uuid: `msg-${i}` });
    }

    const { listMessages } = await import("../../services/message-queries.js");

    const page1 = listMessages(sessionId, 3, 0);
    expect(page1.items.length).toBe(3);
    expect(page1.total).toBe(5);

    const page2 = listMessages(sessionId, 3, 3);
    expect(page2.items.length).toBe(2);
    expect(page2.total).toBe(5);
  });

  it("includes content_blocks joined to each message", async () => {
    const projectId = seedProject(db);
    const sessionId = seedSession(db, projectId);
    const messageId = seedMessage(db, sessionId, { type: "assistant", sequenceNum: 1 });

    // Insert a content block
    db.prepare(
      `INSERT INTO content_blocks (message_id, block_index, block_type, text_content)
       VALUES (?, ?, ?, ?)`
    ).run(messageId, 0, "text", "Hello from block");

    const { listMessages } = await import("../../services/message-queries.js");
    const result = listMessages(sessionId, 50, 0);

    expect(result.items.length).toBe(1);
    const blocks = result.items[0]?.content_blocks ?? [];
    expect(blocks.length).toBe(1);
    expect(blocks[0]?.block_type).toBe("text");
    expect(blocks[0]?.text_content).toBe("Hello from block");
  });

  it("message record has all required fields", async () => {
    const projectId = seedProject(db);
    const sessionId = seedSession(db, projectId);
    seedMessage(db, sessionId, { type: "user", sequenceNum: 1 });

    const { listMessages } = await import("../../services/message-queries.js");
    const result = listMessages(sessionId, 50, 0);
    const msg = result.items[0]!;

    // Check required fields exist with correct types
    expect(typeof msg.id).toBe("number");
    expect(typeof msg.session_id).toBe("number");
    expect(typeof msg.uuid).toBe("string");
    expect(typeof msg.sequence_num).toBe("number");
    expect(typeof msg.timestamp).toBe("string");
    expect(msg.type === "user" || msg.type === "assistant").toBe(true);
  });
});
