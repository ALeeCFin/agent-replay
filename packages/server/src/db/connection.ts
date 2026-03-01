import Database from "better-sqlite3";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * Returns the path to the SQLite database file.
 * Uses DB_PATH env var if set, otherwise defaults to ./data/claude-replay.db
 * relative to the server's working directory.
 */
function getDbPath(): string {
  return process.env["DB_PATH"] ?? resolve(process.cwd(), "data", "claude-replay.db");
}

/**
 * DB singleton class — holds a single better-sqlite3 connection.
 * Applies WAL mode and foreign keys on creation, runs schema on first launch.
 */
class DatabaseConnection {
  private _db: Database.Database | null = null;

  get db(): Database.Database {
    if (this._db === null) {
      this._db = this.open();
    }
    return this._db;
  }

  private open(): Database.Database {
    const dbPath = getDbPath();

    // Ensure the data directory exists
    const dbDir = dirname(dbPath);
    if (!existsSync(dbDir)) {
      mkdirSync(dbDir, { recursive: true });
    }

    const db = new Database(dbPath);

    // Enable WAL mode for concurrent reads during import
    db.pragma("journal_mode = WAL");
    // Enforce foreign key constraints
    db.pragma("foreign_keys = ON");

    // Run schema on first launch (uses IF NOT EXISTS so it is idempotent)
    this.applySchema(db);

    return db;
  }

  private applySchema(db: Database.Database): void {
    const schemaPath = join(__dirname, "schema.sql");
    const schema = readFileSync(schemaPath, "utf-8");

    // db.exec() handles multi-statement SQL correctly, including statements
    // that span multiple lines and contain inline comments. It runs each
    // statement in sequence without needing manual splitting.
    // WAL mode and foreign_keys are already set via pragma() above.
    db.exec(schema);
  }

  /**
   * Close the connection. Primarily useful in tests.
   */
  close(): void {
    if (this._db !== null) {
      this._db.close();
      this._db = null;
    }
  }
}

// Export the singleton
export const dbConnection = new DatabaseConnection();

/**
 * Convenience getter that returns the live better-sqlite3 instance.
 * All modules should import this rather than constructing their own connection.
 */
export function getDb(): Database.Database {
  return dbConnection.db;
}
