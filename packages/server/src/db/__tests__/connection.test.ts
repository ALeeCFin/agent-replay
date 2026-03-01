import { describe, it, expect, beforeEach, afterEach } from "vitest";
import Database from "better-sqlite3";
import { existsSync, mkdirSync, rmSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * Creates an isolated temp-file database for each test.
 * Does NOT use the shared singleton so tests are independent.
 */
function createTestDb(dbPath: string): Database.Database {
  const schemaPath = join(__dirname, "..", "schema.sql");
  const dir = dirname(dbPath);

  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }

  const db = new Database(dbPath);
  // Set pragmas directly via the Database API (not in a transaction)
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  applySchema(db, schemaPath);

  return db;
}

/**
 * Apply schema.sql to a database instance using db.exec() for correct
 * multi-statement handling (preserves comments, newlines, inline comments).
 */
function applySchema(db: Database.Database, schemaPath: string): void {
  const schema = readFileSync(schemaPath, "utf-8");
  db.exec(schema);
}

describe("Database connection", () => {
  let testDir: string;
  let dbPath: string;
  let db: Database.Database;

  beforeEach(() => {
    testDir = join(tmpdir(), `claude-replay-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    dbPath = join(testDir, "test.db");
    db = createTestDb(dbPath);
  });

  afterEach(() => {
    db.close();
    if (existsSync(testDir)) {
      rmSync(testDir, { recursive: true, force: true });
    }
  });

  it("creates the SQLite file at the configured path", () => {
    expect(existsSync(dbPath)).toBe(true);
  });

  it("sets WAL journal mode", () => {
    const result = db.pragma("journal_mode", { simple: true });
    expect(result).toBe("wal");
  });

  it("enforces foreign key constraints (pragma returns 1)", () => {
    const result = db.pragma("foreign_keys", { simple: true });
    expect(result).toBe(1);
  });

  describe("schema tables", () => {
    function tableExists(tableName: string): boolean {
      const row = db
        .prepare(
          "SELECT name FROM sqlite_master WHERE type='table' AND name=?"
        )
        .get(tableName) as { name: string } | undefined;
      return row !== undefined;
    }

    it("creates the projects table", () => {
      expect(tableExists("projects")).toBe(true);
    });

    it("creates the sessions table", () => {
      expect(tableExists("sessions")).toBe(true);
    });

    it("creates the messages table", () => {
      expect(tableExists("messages")).toBe(true);
    });

    it("creates the content_blocks table", () => {
      expect(tableExists("content_blocks")).toBe(true);
    });

    it("creates the bookmarks table", () => {
      expect(tableExists("bookmarks")).toBe(true);
    });

    it("creates the file_activity table", () => {
      expect(tableExists("file_activity")).toBe(true);
    });

    it("creates the detected_errors table", () => {
      expect(tableExists("detected_errors")).toBe(true);
    });

    it("all 7 required tables exist", () => {
      const requiredTables = [
        "projects",
        "sessions",
        "messages",
        "content_blocks",
        "bookmarks",
        "file_activity",
        "detected_errors",
      ];
      for (const table of requiredTables) {
        expect(tableExists(table), `Expected table '${table}' to exist`).toBe(true);
      }
    });
  });

  describe("FTS5 virtual table", () => {
    it("creates the messages_fts virtual table", () => {
      const row = db
        .prepare(
          "SELECT name FROM sqlite_master WHERE type='table' AND name='messages_fts'"
        )
        .get() as { name: string } | undefined;
      expect(row).toBeDefined();
      expect(row?.name).toBe("messages_fts");
    });

    it("messages_fts is queryable after inserting data", () => {
      // Insert prerequisite records (FK chain: project -> session -> message)
      db.prepare(
        `INSERT INTO projects (encoded_path, original_path, display_name, last_modified)
         VALUES (?, ?, ?, ?)`
      ).run("test-path", "/test/path", "TestProject", new Date().toISOString());

      const project = db
        .prepare("SELECT id FROM projects WHERE encoded_path = ?")
        .get("test-path") as { id: number };

      db.prepare(
        `INSERT INTO sessions (project_id, session_uuid, created_at, modified_at)
         VALUES (?, ?, ?, ?)`
      ).run(project.id, "test-uuid-fts", new Date().toISOString(), new Date().toISOString());

      const session = db
        .prepare("SELECT id FROM sessions WHERE session_uuid = ?")
        .get("test-uuid-fts") as { id: number };

      const content = "hello world unique test phrase";
      db.prepare(
        `INSERT INTO messages (session_id, uuid, type, sequence_num, timestamp, content_text)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(session.id, "msg-uuid-fts", "user", 1, new Date().toISOString(), content);

      const msgRow = db
        .prepare("SELECT id FROM messages WHERE uuid = ?")
        .get("msg-uuid-fts") as { id: number };

      // Populate the FTS index manually (content= tables require explicit population)
      db.prepare(
        "INSERT INTO messages_fts(rowid, content_text) VALUES (?, ?)"
      ).run(msgRow.id, content);

      // Query FTS
      const results = db
        .prepare("SELECT rowid FROM messages_fts WHERE messages_fts MATCH ?")
        .all("hello") as { rowid: number }[];
      expect(results.length).toBeGreaterThan(0);
      expect(results[0]?.rowid).toBe(msgRow.id);
    });
  });

  describe("indexes", () => {
    function indexExists(indexName: string): boolean {
      const row = db
        .prepare(
          "SELECT name FROM sqlite_master WHERE type='index' AND name=?"
        )
        .get(indexName) as { name: string } | undefined;
      return row !== undefined;
    }

    it("creates idx_messages_session", () => {
      expect(indexExists("idx_messages_session")).toBe(true);
    });

    it("creates idx_messages_api_id", () => {
      expect(indexExists("idx_messages_api_id")).toBe(true);
    });

    it("creates idx_blocks_message", () => {
      expect(indexExists("idx_blocks_message")).toBe(true);
    });

    it("creates idx_blocks_tool_use_id", () => {
      expect(indexExists("idx_blocks_tool_use_id")).toBe(true);
    });

    it("creates idx_bookmarks_session", () => {
      expect(indexExists("idx_bookmarks_session")).toBe(true);
    });

    it("creates idx_file_activity_session", () => {
      expect(indexExists("idx_file_activity_session")).toBe(true);
    });

    it("creates idx_file_activity_path", () => {
      expect(indexExists("idx_file_activity_path")).toBe(true);
    });

    it("creates idx_errors_session", () => {
      expect(indexExists("idx_errors_session")).toBe(true);
    });

    it("all 8 required indexes exist", () => {
      const required = [
        "idx_messages_session",
        "idx_messages_api_id",
        "idx_blocks_message",
        "idx_blocks_tool_use_id",
        "idx_bookmarks_session",
        "idx_file_activity_session",
        "idx_file_activity_path",
        "idx_errors_session",
      ];
      for (const idx of required) {
        expect(indexExists(idx), `Expected index '${idx}' to exist`).toBe(true);
      }
    });
  });

  describe("schema idempotency", () => {
    it("applying schema twice does not throw (IF NOT EXISTS guards)", () => {
      const schemaPath = join(__dirname, "..", "schema.sql");
      expect(() => {
        applySchema(db, schemaPath);
      }).not.toThrow();
    });
  });
});
