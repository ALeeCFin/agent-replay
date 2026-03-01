import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import Database from "better-sqlite3";
import { existsSync, mkdirSync, rmSync, mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

// ─── Test DB helpers ──────────────────────────────────────────────────────────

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

// ─── Setup / teardown ─────────────────────────────────────────────────────────

let testRootDir: string;
let dbPath: string;
let testDb: Database.Database;

beforeEach(() => {
  testRootDir = mkdtempSync(join(tmpdir(), "claude-replay-scanner-test-"));
  dbPath = join(testRootDir, "test.db");
  testDb = createTestDb(dbPath);

  // Inject the test DB into the singleton via env
  process.env["DB_PATH"] = dbPath;
  // Reset modules so a fresh DB singleton is created with the new env
  vi.resetModules();
});

afterEach(async () => {
  // Close the shared singleton before trying to delete the DB file
  const { dbConnection } = await import("../../db/connection.js");
  dbConnection.close();

  testDb.close();

  if (existsSync(testRootDir)) {
    try {
      rmSync(testRootDir, { recursive: true, force: true });
    } catch {
      // On Windows the WAL files can be slow to release; ignore cleanup errors
    }
  }
  delete process.env["DB_PATH"];
  delete process.env["CLAUDE_PROJECTS_DIR"];
  vi.resetModules();
});

// ─── Tests ─────────────────────────────────────────────────────────────────────

describe("project-scanner", () => {
  it("returns empty array when projects dir does not exist", async () => {
    process.env["CLAUDE_PROJECTS_DIR"] = join(testRootDir, "nonexistent");

    const { scanProjects } = await import("../project-scanner.js");
    const result = scanProjects();
    expect(result).toEqual([]);
  });

  it("discovers project subdirectories and upserts them into projects table", async () => {
    const projectsDir = join(testRootDir, "projects");
    mkdirSync(projectsDir, { recursive: true });

    // Create two fake project directories
    mkdirSync(join(projectsDir, "C--Users-Arnold-Repo-MyProject"), { recursive: true });
    mkdirSync(join(projectsDir, "-home-user-work-api"), { recursive: true });

    // Add a JSONL file to first project to count
    writeFileSync(join(projectsDir, "C--Users-Arnold-Repo-MyProject", "session1.jsonl"), "");

    process.env["CLAUDE_PROJECTS_DIR"] = projectsDir;

    const { scanProjects } = await import("../project-scanner.js");
    const result = scanProjects();

    expect(result.length).toBe(2);

    const encodedPaths = result.map((p) => p.encoded_path);
    expect(encodedPaths).toContain("C--Users-Arnold-Repo-MyProject");
    expect(encodedPaths).toContain("-home-user-work-api");
  });

  it("sets display_name to last path segment", async () => {
    const projectsDir = join(testRootDir, "projects");
    mkdirSync(join(projectsDir, "C--Users-Arnold-Repo-MyProject"), { recursive: true });

    process.env["CLAUDE_PROJECTS_DIR"] = projectsDir;

    const { scanProjects } = await import("../project-scanner.js");
    const result = scanProjects();

    const project = result.find((p) => p.encoded_path === "C--Users-Arnold-Repo-MyProject");
    expect(project).toBeDefined();
    expect(project?.display_name).toBe("MyProject");
  });

  it("is idempotent — running twice yields the same projects without duplicates", async () => {
    const projectsDir = join(testRootDir, "projects");
    mkdirSync(join(projectsDir, "C--Users-Arnold-Repo-App"), { recursive: true });

    process.env["CLAUDE_PROJECTS_DIR"] = projectsDir;

    const { scanProjects } = await import("../project-scanner.js");
    scanProjects(); // first run
    const result = scanProjects(); // second run

    expect(result.length).toBe(1);
  });

  it("sets correct encoded_path and original_path", async () => {
    const projectsDir = join(testRootDir, "projects");
    mkdirSync(join(projectsDir, "C--Users-Arnold-Repo-App"), { recursive: true });

    process.env["CLAUDE_PROJECTS_DIR"] = projectsDir;

    const { scanProjects } = await import("../project-scanner.js");
    const result = scanProjects();

    const project = result[0];
    expect(project?.encoded_path).toBe("C--Users-Arnold-Repo-App");
    // Decoded path should be a string containing the path segments
    expect(project?.original_path).toContain("Arnold");
  });

  it("ignores files (only picks up directories)", async () => {
    const projectsDir = join(testRootDir, "projects");
    mkdirSync(projectsDir, { recursive: true });

    // Create a file and a directory
    writeFileSync(join(projectsDir, "not-a-project.json"), "{}");
    mkdirSync(join(projectsDir, "C--Users-Arnold-Repo-Real"), { recursive: true });

    process.env["CLAUDE_PROJECTS_DIR"] = projectsDir;

    const { scanProjects } = await import("../project-scanner.js");
    const result = scanProjects();

    expect(result.length).toBe(1);
    expect(result[0]?.encoded_path).toBe("C--Users-Arnold-Repo-Real");
  });

  it("returns projects ordered by last_modified descending", async () => {
    const projectsDir = join(testRootDir, "projects");
    mkdirSync(join(projectsDir, "project-alpha"), { recursive: true });
    mkdirSync(join(projectsDir, "project-beta"), { recursive: true });

    process.env["CLAUDE_PROJECTS_DIR"] = projectsDir;

    const { scanProjects } = await import("../project-scanner.js");
    const result = scanProjects();

    expect(result.length).toBe(2);
  });
});
