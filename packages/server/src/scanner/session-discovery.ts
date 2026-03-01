/**
 * Session discovery — parses sessions-index.json from a project directory
 * and upserts discovered sessions into the database.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { getDb } from "../db/connection.js";
import { getClaudeProjectsDir } from "./project-scanner.js";
import type { SessionRecord } from "@claude-replay/shared";

/** Shape of a single entry in sessions-index.json */
interface SessionIndexEntry {
  sessionId: string;
  fullPath?: string;
  summary?: string;
  firstPrompt?: string;
  messageCount?: number;
  created?: string;
  modified?: string;
  gitBranch?: string;
  projectPath?: string;
}

interface UpsertSessionRow {
  id: number;
  project_id: number;
  session_uuid: string;
  jsonl_path: string | null;
  summary: string | null;
  first_prompt: string | null;
  message_count: number;
  git_branch: string | null;
  created_at: string;
  modified_at: string;
  import_status: string;
  import_error: string | null;
  file_size_bytes: number | null;
  imported_at: string | null;
}

/**
 * Resolves the path to a JSONL file for a given session UUID within a project
 * directory. Returns null if no file is found.
 */
function resolveJsonlPath(projectDir: string, sessionUuid: string): string | null {
  const directPath = join(projectDir, `${sessionUuid}.jsonl`);
  if (existsSync(directPath)) {
    return directPath;
  }

  try {
    const files = readdirSync(projectDir);
    const match = files.find(
      (f) => f.startsWith(sessionUuid) && f.endsWith(".jsonl")
    );
    if (match !== undefined) {
      return join(projectDir, match);
    }
  } catch {
    // directory not readable
  }

  return null;
}

/** Parses sessions-index.json and returns valid entries. Returns empty array on error or absence. */
function parseIndexFile(indexPath: string, encodedPath: string): SessionIndexEntry[] {
  if (!existsSync(indexPath)) {
    return [];
  }

  try {
    const raw = readFileSync(indexPath, "utf-8");
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const result: SessionIndexEntry[] = [];
    for (const item of parsed) {
      if (typeof item === "object" && item !== null && "sessionId" in item) {
        result.push(item as SessionIndexEntry);
      }
    }
    return result;
  } catch (err) {
    console.warn(`[session-discovery] Failed to parse sessions-index.json for ${encodedPath}:`, err);
    return [];
  }
}

/** Scans a project directory for .jsonl files as a fallback when no index exists. */
function scanFallbackEntries(projectDir: string): SessionIndexEntry[] {
  try {
    const files = readdirSync(projectDir);
    return files
      .filter((f) => f.endsWith(".jsonl"))
      .map((file) => ({ sessionId: file.replace(/\.jsonl$/, "") }));
  } catch {
    return [];
  }
}

/** Returns the file size in bytes for a path, or null if unavailable. */
function getFileSizeBytes(filePath: string): number | null {
  try {
    return statSync(filePath).size;
  } catch {
    return null;
  }
}

/** Builds the prepared upsert statement for sessions. */
function buildSessionUpsert(db: ReturnType<typeof getDb>): ReturnType<typeof db.prepare> {
  return db.prepare(`
    INSERT INTO sessions
      (project_id, session_uuid, jsonl_path, summary, first_prompt,
       message_count, git_branch, created_at, modified_at, file_size_bytes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(session_uuid) DO UPDATE SET
      jsonl_path    = excluded.jsonl_path,
      summary       = excluded.summary,
      first_prompt  = excluded.first_prompt,
      message_count = excluded.message_count,
      git_branch    = excluded.git_branch,
      modified_at   = excluded.modified_at,
      file_size_bytes = excluded.file_size_bytes
  `);
}

/** Runs upsert for a single session entry. */
function upsertSessionEntry(
  upsert: ReturnType<ReturnType<typeof getDb>["prepare"]>,
  projectId: number,
  projectDir: string,
  entry: SessionIndexEntry,
  now: string
): void {
  const jsonlPath = resolveJsonlPath(projectDir, entry.sessionId);
  const fileSizeBytes = jsonlPath !== null ? getFileSizeBytes(jsonlPath) : null;
  const createdAt = entry.created ?? now;
  const modifiedAt = entry.modified ?? now;

  upsert.run([
    projectId,
    entry.sessionId,
    jsonlPath,
    entry.summary ?? null,
    entry.firstPrompt ?? null,
    entry.messageCount ?? 0,
    entry.gitBranch ?? null,
    createdAt,
    modifiedAt,
    fileSizeBytes,
  ]);
}

/** Runs all session upserts within a single transaction. */
function upsertAllSessions(
  db: ReturnType<typeof getDb>,
  projectId: number,
  projectDir: string,
  entries: SessionIndexEntry[]
): void {
  const upsert = buildSessionUpsert(db);
  const now = new Date().toISOString();

  const runUpserts = db.transaction((sessionEntries: SessionIndexEntry[]) => {
    for (const entry of sessionEntries) {
      upsertSessionEntry(upsert, projectId, projectDir, entry, now);
    }
  });

  runUpserts(entries);
}

/** Updates the project's session_count to reflect the current sessions table. */
function refreshProjectSessionCount(db: ReturnType<typeof getDb>, projectId: number): void {
  db.prepare<[number, number], void>(
    `UPDATE projects SET session_count = (
       SELECT COUNT(*) FROM sessions WHERE project_id = ?
     ) WHERE id = ?`
  ).run(projectId, projectId);
}

/** Fetches all sessions for a project and maps them to SessionRecord. */
function fetchProjectSessions(db: ReturnType<typeof getDb>, projectId: number): SessionRecord[] {
  const rows = db
    .prepare<[number], UpsertSessionRow>(
      "SELECT * FROM sessions WHERE project_id = ? ORDER BY modified_at DESC"
    )
    .all(projectId);

  return rows.map((r) => ({
    id: r.id,
    project_id: r.project_id,
    session_uuid: r.session_uuid,
    jsonl_path: r.jsonl_path,
    summary: r.summary,
    first_prompt: r.first_prompt,
    message_count: r.message_count,
    git_branch: r.git_branch,
    created_at: r.created_at,
    modified_at: r.modified_at,
    import_status: r.import_status as SessionRecord["import_status"],
    import_error: r.import_error,
    file_size_bytes: r.file_size_bytes,
    imported_at: r.imported_at,
  }));
}

/**
 * Discovers all sessions for a project by reading sessions-index.json.
 * Falls back to scanning .jsonl files directly if the index is absent.
 * Upserts discovered sessions into the DB and returns them.
 */
export function discoverSessions(
  projectId: number,
  encodedPath: string
): SessionRecord[] {
  const db = getDb();
  const projectDir = join(getClaudeProjectsDir(), encodedPath);

  if (!existsSync(projectDir)) {
    return [];
  }

  const indexPath = join(projectDir, "sessions-index.json");
  let entries = parseIndexFile(indexPath, encodedPath);

  if (entries.length === 0) {
    entries = scanFallbackEntries(projectDir);
  }

  upsertAllSessions(db, projectId, projectDir, entries);
  refreshProjectSessionCount(db, projectId);

  return fetchProjectSessions(db, projectId);
}
