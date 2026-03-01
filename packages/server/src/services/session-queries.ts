/**
 * Database query functions for the sessions table.
 * All db.prepare() calls for sessions belong here.
 */
import { getDb } from "../db/connection.js";
import type { SessionRecord, SessionListResponse } from "@claude-replay/shared";

interface SessionRow {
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

export function rowToSessionRecord(r: SessionRow): SessionRecord {
  return {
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
  };
}

/** Allowed sort columns — whitelist to prevent SQL injection */
const ALLOWED_SORT_COLS = new Set(["modified_at", "created_at", "message_count", "summary"]);

export interface ListSessionsParams {
  projectId: number;
  limit: number;
  offset: number;
  sort: string;
  order: "ASC" | "DESC";
}

export function listSessions(params: ListSessionsParams): SessionListResponse {
  const db = getDb();
  const sortCol = ALLOWED_SORT_COLS.has(params.sort) ? params.sort : "modified_at";

  const rows = db
    .prepare<[number, number, number], SessionRow>(
      `SELECT * FROM sessions WHERE project_id = ?
       ORDER BY ${sortCol} ${params.order}
       LIMIT ? OFFSET ?`
    )
    .all(params.projectId, params.limit, params.offset);

  const totalRow = db
    .prepare<[number], { count: number }>(
      "SELECT COUNT(*) as count FROM sessions WHERE project_id = ?"
    )
    .get(params.projectId);

  return {
    items: rows.map(rowToSessionRecord),
    total: totalRow?.count ?? 0,
    limit: params.limit,
    offset: params.offset,
  };
}

export function getSessionById(sessionId: number): SessionRecord | undefined {
  const db = getDb();
  const row = db
    .prepare<[number], SessionRow>("SELECT * FROM sessions WHERE id = ?")
    .get(sessionId);
  return row !== undefined ? rowToSessionRecord(row) : undefined;
}

export function getSessionByUuid(uuid: string): { id: number } | undefined {
  const db = getDb();
  return db
    .prepare<[string], { id: number }>("SELECT id FROM sessions WHERE session_uuid = ?")
    .get(uuid);
}

export function getPendingOrErroredSessionIds(): number[] {
  const db = getDb();
  const rows = db
    .prepare<[], { id: number }>(
      "SELECT id FROM sessions WHERE import_status = 'pending' OR import_status = 'error'"
    )
    .all();
  return rows.map((r) => r.id);
}

export function getSessionAfterImport(sessionId: number): { id: number; import_status: string; message_count: number } | undefined {
  const db = getDb();
  return db
    .prepare<[number], { id: number; import_status: string; message_count: number }>(
      "SELECT id, import_status, message_count FROM sessions WHERE id = ?"
    )
    .get(sessionId);
}
