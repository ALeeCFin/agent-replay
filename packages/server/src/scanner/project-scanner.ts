/**
 * Project scanner — reads ~/.claude/projects/ directory and upserts
 * discovered projects into the database.
 */
import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import type { Dirent } from "node:fs";
import { getDb } from "../db/connection.js";
import { decodeProjectPath, getProjectDisplayName } from "@claude-replay/shared";
import type { ProjectRecord } from "@claude-replay/shared";

/** Returns the ~/.claude/projects/ path. Env var CLAUDE_PROJECTS_DIR overrides it. */
export function getClaudeProjectsDir(): string {
  return process.env["CLAUDE_PROJECTS_DIR"] ?? join(homedir(), ".claude", "projects");
}

interface UpsertProjectRow {
  id: number;
  encoded_path: string;
  original_path: string;
  display_name: string;
  session_count: number;
  last_modified: string;
  created_at: string;
}

/** Returns the mtime ISO string for a directory path, or now on failure. */
function getDirLastModified(fullDirPath: string): string {
  try {
    return statSync(fullDirPath).mtime.toISOString();
  } catch {
    return new Date().toISOString();
  }
}

/** Counts .jsonl files in a directory. Returns 0 on read failure. */
function countJsonlFiles(fullDirPath: string): number {
  try {
    return readdirSync(fullDirPath).filter((f) => f.endsWith(".jsonl")).length;
  } catch {
    return 0;
  }
}

/** Builds the prepared upsert statement for projects. */
function buildProjectUpsert(db: ReturnType<typeof getDb>): ReturnType<typeof db.prepare> {
  return db.prepare(`
    INSERT INTO projects (encoded_path, original_path, display_name, last_modified, session_count)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(encoded_path) DO UPDATE SET
      original_path = excluded.original_path,
      display_name  = excluded.display_name,
      last_modified = excluded.last_modified
  `);
}

/** Upserts a single project directory entry into the projects table. */
function upsertProjectDir(
  upsert: ReturnType<ReturnType<typeof getDb>["prepare"]>,
  projectsDir: string,
  dir: Dirent
): void {
  const encodedPath = dir.name;
  const originalPath = decodeProjectPath(encodedPath);
  const displayName = getProjectDisplayName(encodedPath);
  const fullDirPath = join(projectsDir, encodedPath);
  const lastModified = getDirLastModified(fullDirPath);
  const jsonlCount = countJsonlFiles(fullDirPath);

  upsert.run([encodedPath, originalPath, displayName, lastModified, jsonlCount]);
}

/** Runs upserts for all project directories in a single transaction. */
function upsertAllProjects(
  db: ReturnType<typeof getDb>,
  projectsDir: string,
  dirs: Dirent[]
): void {
  const upsert = buildProjectUpsert(db);
  const runUpserts = db.transaction((projectDirs: Dirent[]) => {
    for (const dir of projectDirs) {
      upsertProjectDir(upsert, projectsDir, dir);
    }
  });
  runUpserts(dirs);
}

/** Reads all project rows from the DB and maps them to ProjectRecord. */
function fetchAllProjectRows(db: ReturnType<typeof getDb>): ProjectRecord[] {
  const rows = db
    .prepare<[], UpsertProjectRow>("SELECT * FROM projects ORDER BY last_modified DESC")
    .all();

  return rows.map((r) => ({
    id: r.id,
    encoded_path: r.encoded_path,
    original_path: r.original_path,
    display_name: r.display_name,
    session_count: r.session_count,
    last_modified: r.last_modified,
    created_at: r.created_at,
  }));
}

/**
 * Scans ~/.claude/projects/ for project directories, upserts each into the
 * projects table, and returns the up-to-date list of project records.
 */
export function scanProjects(): ProjectRecord[] {
  const db = getDb();
  const projectsDir = getClaudeProjectsDir();

  if (!existsSync(projectsDir)) {
    return [];
  }

  const entries = readdirSync(projectsDir, { withFileTypes: true });
  const projectDirs = entries.filter((e) => e.isDirectory());

  upsertAllProjects(db, projectsDir, projectDirs);

  return fetchAllProjectRows(db);
}
