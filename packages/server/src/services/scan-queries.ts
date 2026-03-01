/**
 * Database query functions used by the scan/import routes.
 * All db.prepare() calls for scan/import belong here.
 *
 * getSessionByUuid and getPendingOrErroredSessionIds live in session-queries.ts
 * and are re-exported from here for backward compatibility.
 */
import { getDb } from "../db/connection.js";
import type { ProjectRecord } from "@claude-replay/shared";

// Re-export shared session queries to avoid duplication
export { getSessionByUuid, getPendingOrErroredSessionIds } from "./session-queries.js";

interface ProjectRow {
  id: number;
  encoded_path: string;
  original_path: string;
  display_name: string;
  session_count: number;
  last_modified: string;
  created_at: string;
}

export function listAllProjects(): ProjectRecord[] {
  const db = getDb();
  const rows = db
    .prepare<[], ProjectRow>("SELECT * FROM projects ORDER BY last_modified DESC")
    .all();
  return rows.map((p) => ({
    id: p.id,
    encoded_path: p.encoded_path,
    original_path: p.original_path,
    display_name: p.display_name,
    session_count: p.session_count,
    last_modified: p.last_modified,
    created_at: p.created_at,
  }));
}

export function getSessionAfterImport(sessionId: number): { id: number; import_status: string; message_count: number } | undefined {
  const db = getDb();
  return db
    .prepare<[number], { id: number; import_status: string; message_count: number }>(
      "SELECT id, import_status, message_count FROM sessions WHERE id = ?"
    )
    .get(sessionId);
}
