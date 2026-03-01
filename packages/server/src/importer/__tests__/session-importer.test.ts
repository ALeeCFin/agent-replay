import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import Database from "better-sqlite3";
import {
  existsSync,
  mkdirSync,
  rmSync,
  mkdtempSync,
  writeFileSync,
  readFileSync,
} from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

// ─── DB helpers ───────────────────────────────────────────────────────────────

function createTestDb(dbPath: string): Database.Database {
  const schemaPath = join(__dirname, "../../db/schema.sql");
  const dir = dirname(dbPath);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(readFileSync(schemaPath, "utf-8"));
  return db;
}

// ─── Fixtures ─────────────────────────────────────────────────────────────────

function makeUserRecord(uuid: string, content: unknown): string {
  return JSON.stringify({
    type: "user",
    uuid,
    parentUuid: null,
    timestamp: new Date().toISOString(),
    sessionId: "sess-test",
    message: { role: "user", content },
  });
}

function makeAssistantRecord(uuid: string, msgId: string, blocks: unknown[], model = "claude-sonnet-4-20250514"): string {
  return JSON.stringify({
    type: "assistant",
    uuid,
    parentUuid: null,
    timestamp: new Date().toISOString(),
    sessionId: "sess-test",
    message: {
      id: msgId,
      role: "assistant",
      content: blocks,
      model,
      usage: { input_tokens: 100, output_tokens: 50 },
    },
  });
}

// ─── Test setup ───────────────────────────────────────────────────────────────

let testDir: string;
let dbPath: string;
let db: Database.Database;

beforeEach(() => {
  testDir = mkdtempSync(join(tmpdir(), "claude-replay-importer-test-"));
  dbPath = join(testDir, "test.db");
  db = createTestDb(dbPath);
  process.env["DB_PATH"] = dbPath;
  vi.resetModules();
});

afterEach(async () => {
  // Close the DB singleton first to release file lock on Windows
  const { dbConnection } = await import("../../db/connection.js");
  dbConnection.close();

  db.close();

  if (existsSync(testDir)) {
    try {
      rmSync(testDir, { recursive: true, force: true });
    } catch {
      // Windows WAL files can be slow to release; ignore cleanup errors
    }
  }
  delete process.env["DB_PATH"];
  vi.resetModules();
});

// ─── Helpers ─────────────────────────────────────────────────────────────────

function seedProjectAndSession(jsonlPath: string): number {
  db.prepare(
    "INSERT INTO projects (encoded_path, original_path, display_name, last_modified) VALUES (?, ?, ?, ?)"
  ).run("test-proj", "/test", "Test", new Date().toISOString());

  const projId = (db.prepare("SELECT id FROM projects WHERE encoded_path = 'test-proj'").get() as { id: number }).id;

  db.prepare(
    `INSERT INTO sessions (project_id, session_uuid, jsonl_path, created_at, modified_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(projId, "sess-test", jsonlPath, new Date().toISOString(), new Date().toISOString());

  return (db.prepare("SELECT id FROM sessions WHERE session_uuid = 'sess-test'").get() as { id: number }).id;
}

// ─── Tests ─────────────────────────────────────────────────────────────────────

describe("session-importer", () => {
  it("imports basic user and assistant messages", async () => {
    const jsonlPath = join(testDir, "session.jsonl");
    writeFileSync(
      jsonlPath,
      [
        makeUserRecord("u1", "Hello!"),
        makeAssistantRecord("a1", "msg-1", [{ type: "text", text: "Hi there!" }]),
      ].join("\n") + "\n"
    );

    const sessionId = seedProjectAndSession(jsonlPath);

    const { importSession } = await import("../session-importer.js");
    await importSession(sessionId);

    const messages = db
      .prepare("SELECT * FROM messages WHERE session_id = ? ORDER BY sequence_num ASC")
      .all(sessionId) as Array<{ type: string; sequence_num: number }>;

    expect(messages.length).toBe(2);
    expect(messages[0]?.type).toBe("user");
    expect(messages[1]?.type).toBe("assistant");
    expect(messages[0]?.sequence_num).toBe(1);
    expect(messages[1]?.sequence_num).toBe(2);
  });

  it("deduplicates assistant messages with same message.id", async () => {
    const jsonlPath = join(testDir, "session.jsonl");
    // Two lines with same message.id — should become ONE message row
    const lines = [
      makeAssistantRecord("a1", "msg-dedup", [{ type: "thinking", thinking: "Let me think..." }]),
      makeAssistantRecord("a2", "msg-dedup", [{ type: "text", text: "The answer is 42." }]),
    ];
    writeFileSync(jsonlPath, lines.join("\n") + "\n");

    const sessionId = seedProjectAndSession(jsonlPath);

    const { importSession } = await import("../session-importer.js");
    await importSession(sessionId);

    const messages = db
      .prepare("SELECT * FROM messages WHERE session_id = ?")
      .all(sessionId) as Array<{ id: number; message_api_id: string }>;

    // Only 1 message row despite 2 JSONL lines
    expect(messages.length).toBe(1);
    expect(messages[0]?.message_api_id).toBe("msg-dedup");

    // But 2 content blocks
    const msgId = messages[0]!.id;
    const blocks = db
      .prepare("SELECT * FROM content_blocks WHERE message_id = ? ORDER BY block_index ASC")
      .all(msgId) as Array<{ block_type: string }>;

    expect(blocks.length).toBe(2);
    expect(blocks[0]?.block_type).toBe("thinking");
    expect(blocks[1]?.block_type).toBe("text");
  });

  it("stores content_blocks with correct block_type and block_index", async () => {
    const jsonlPath = join(testDir, "session.jsonl");
    writeFileSync(
      jsonlPath,
      makeAssistantRecord("a1", "msg-blocks", [
        { type: "thinking", thinking: "Plan..." },
        { type: "text", text: "Result." },
        { type: "tool_use", id: "tool-1", name: "Bash", input: { command: "ls" } },
      ]) + "\n"
    );

    const sessionId = seedProjectAndSession(jsonlPath);

    const { importSession } = await import("../session-importer.js");
    await importSession(sessionId);

    const msg = db
      .prepare("SELECT id FROM messages WHERE session_id = ?")
      .get(sessionId) as { id: number };
    const blocks = db
      .prepare("SELECT block_type, block_index, tool_name FROM content_blocks WHERE message_id = ? ORDER BY block_index ASC")
      .all(msg.id) as Array<{ block_type: string; block_index: number; tool_name: string | null }>;

    expect(blocks.length).toBe(3);
    expect(blocks[0]).toMatchObject({ block_type: "thinking", block_index: 0 });
    expect(blocks[1]).toMatchObject({ block_type: "text", block_index: 1 });
    expect(blocks[2]).toMatchObject({ block_type: "tool_use", block_index: 2, tool_name: "Bash" });
  });

  it("sets import_status to complete after successful import", async () => {
    const jsonlPath = join(testDir, "session.jsonl");
    writeFileSync(jsonlPath, makeUserRecord("u1", "Hello") + "\n");

    const sessionId = seedProjectAndSession(jsonlPath);

    const { importSession } = await import("../session-importer.js");
    await importSession(sessionId);

    const session = db
      .prepare("SELECT import_status, message_count FROM sessions WHERE id = ?")
      .get(sessionId) as { import_status: string; message_count: number };

    expect(session.import_status).toBe("complete");
    expect(session.message_count).toBe(1);
  });

  it("sets import_status to error on failure", async () => {
    const sessionId = seedProjectAndSession("/nonexistent/path.jsonl");

    const { importSession } = await import("../session-importer.js");

    await expect(importSession(sessionId)).rejects.toThrow();

    const session = db
      .prepare("SELECT import_status, import_error FROM sessions WHERE id = ?")
      .get(sessionId) as { import_status: string; import_error: string | null };

    expect(session.import_status).toBe("error");
    expect(session.import_error).not.toBeNull();
  });

  it("extracts content_text for FTS indexing", async () => {
    const jsonlPath = join(testDir, "session.jsonl");
    writeFileSync(
      jsonlPath,
      makeAssistantRecord("a1", "msg-fts", [
        { type: "text", text: "unique phrase for FTS testing" },
      ]) + "\n"
    );

    const sessionId = seedProjectAndSession(jsonlPath);

    const { importSession } = await import("../session-importer.js");
    await importSession(sessionId);

    const ftsResult = db
      .prepare("SELECT rowid FROM messages_fts WHERE messages_fts MATCH ?")
      .all("unique") as Array<{ rowid: number }>;

    expect(ftsResult.length).toBeGreaterThan(0);
  });

  it("extracts file_activity from tool_use blocks", async () => {
    const jsonlPath = join(testDir, "session.jsonl");
    writeFileSync(
      jsonlPath,
      makeAssistantRecord("a1", "msg-files", [
        {
          type: "tool_use",
          id: "tool-read-1",
          name: "Read",
          input: { file_path: "/path/to/file.ts" },
        },
        {
          type: "tool_use",
          id: "tool-edit-1",
          name: "Edit",
          input: { file_path: "/path/to/file.ts", old_string: "a", new_string: "b" },
        },
      ]) + "\n"
    );

    const sessionId = seedProjectAndSession(jsonlPath);

    const { importSession } = await import("../session-importer.js");
    await importSession(sessionId);

    const activities = db
      .prepare("SELECT file_path, action FROM file_activity WHERE session_id = ? ORDER BY sequence_num ASC")
      .all(sessionId) as Array<{ file_path: string; action: string }>;

    expect(activities.length).toBe(2);
    expect(activities[0]).toMatchObject({ file_path: "/path/to/file.ts", action: "read" });
    expect(activities[1]).toMatchObject({ file_path: "/path/to/file.ts", action: "edit" });
  });

  it("detects errors in tool_result blocks with is_error=true", async () => {
    const jsonlPath = join(testDir, "session.jsonl");
    writeFileSync(
      jsonlPath,
      JSON.stringify({
        type: "user",
        uuid: "u1",
        parentUuid: null,
        timestamp: new Date().toISOString(),
        sessionId: "sess-test",
        message: {
          role: "user",
          content: [
            {
              type: "tool_result",
              tool_use_id: "tool-err-1",
              content: "Error: something went wrong",
              is_error: true,
            },
          ],
        },
      }) + "\n"
    );

    const sessionId = seedProjectAndSession(jsonlPath);

    const { importSession } = await import("../session-importer.js");
    await importSession(sessionId);

    const errors = db
      .prepare("SELECT * FROM detected_errors WHERE session_id = ?")
      .all(sessionId) as Array<{ error_type: string }>;

    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]?.error_type).toBe("tool_error");
  });

  it("handles summary records and updates session summary", async () => {
    const jsonlPath = join(testDir, "session.jsonl");
    writeFileSync(
      jsonlPath,
      [
        JSON.stringify({
          type: "summary",
          uuid: "sum-1",
          timestamp: new Date().toISOString(),
          summary: "Test session about TypeScript",
        }),
        makeUserRecord("u1", "Hello!"),
      ].join("\n") + "\n"
    );

    const sessionId = seedProjectAndSession(jsonlPath);

    const { importSession } = await import("../session-importer.js");
    await importSession(sessionId);

    const session = db
      .prepare("SELECT summary FROM sessions WHERE id = ?")
      .get(sessionId) as { summary: string | null };

    expect(session.summary).toBe("Test session about TypeScript");
  });

  it("is idempotent — re-importing clears previous data", async () => {
    const jsonlPath = join(testDir, "session.jsonl");
    writeFileSync(jsonlPath, makeUserRecord("u1", "Hello!") + "\n");

    const sessionId = seedProjectAndSession(jsonlPath);

    const { importSession } = await import("../session-importer.js");
    await importSession(sessionId);
    await importSession(sessionId); // Second import

    const messages = db
      .prepare("SELECT COUNT(*) as count FROM messages WHERE session_id = ?")
      .get(sessionId) as { count: number };

    // Should still be 1, not 2
    expect(messages.count).toBe(1);
  });

  it("populates token counts on assistant messages", async () => {
    const jsonlPath = join(testDir, "session.jsonl");
    writeFileSync(
      jsonlPath,
      makeAssistantRecord("a1", "msg-tokens", [{ type: "text", text: "Hello!" }]) + "\n"
    );

    const sessionId = seedProjectAndSession(jsonlPath);

    const { importSession } = await import("../session-importer.js");
    await importSession(sessionId);

    const msg = db
      .prepare("SELECT input_tokens, output_tokens FROM messages WHERE session_id = ?")
      .get(sessionId) as { input_tokens: number; output_tokens: number };

    expect(msg.input_tokens).toBe(100);
    expect(msg.output_tokens).toBe(50);
  });
});
