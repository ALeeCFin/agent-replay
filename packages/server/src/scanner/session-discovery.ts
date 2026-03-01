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

  // Scan the directory for a file matching the UUID pattern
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

  const entries: SessionIndexEntry[] = [];
  const indexPath = join(projectDir, "sessions-index.json");

  if (existsSync(indexPath)) {
    try {
      const raw = readFileSync(indexPath, "utf-8");
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (typeof item === "object" && item !== null && "sessionId" in item) {
            entries.push(item as SessionIndexEntry);
          }
        }
      }
    } catch (err) {
      console.warn(`[session-discovery] Failed to parse sessions-index.json for ${encodedPath}:`, err);
    }
  }

  // If no index or empty, fall back to scanning .jsonl files
  if (entries.length === 0) {
    try {
      const files = readdirSync(projectDir);
      for (const file of files) {
        if (!file.endsWith(".jsonl")) continue;
        const uuid = file.replace(/\.jsonl$/, "");
        entries.push({
          sessionId: uuid,
          created: undefined,
          modified: undefined,
        });
      }
    } catch {
      // nothing to scan
    }
  }

  const upsert = db.prepare<
    [number, string, string | null, string | null, string | null, number, string | null, string, string, number | null],
    void
  >(`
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

  const now = new Date().toISOString();

  const runUpserts = db.transaction((sessionEntries: SessionIndexEntry[]) => {
    for (const entry of sessionEntries) {
      const uuid = entry.sessionId;
      const jsonlPath = resolveJsonlPath(projectDir, uuid);

      let fileSizeBytes: number | null = null;
      if (jsonlPath !== null) {
        try {
          const stat = statSync(jsonlPath);
          fileSizeBytes = stat.size;
        } catch {
          fileSizeBytes = null;
        }
      }

      const createdAt = entry.created ?? now;
      const modifiedAt = entry.modified ?? now;
      const messageCount = entry.messageCount ?? 0;

      upsert.run(
        projectId,
        uuid,
        jsonlPath,
        entry.summary ?? null,
        entry.firstPrompt ?? null,
        messageCount,
        entry.gitBranch ?? null,
        createdAt,
        modifiedAt,
        fileSizeBytes
      );
    }
  });

  runUpserts(entries);

  // Update project session_count
  db.prepare<[number, number], void>(
    `UPDATE projects SET session_count = (
       SELECT COUNT(*) FROM sessions WHERE project_id = ?
     ) WHERE id = ?`
  ).run(projectId, projectId);

  // Return the refreshed session list for this project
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
