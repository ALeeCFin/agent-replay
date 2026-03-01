/**
 * Database query functions used by the scan/import routes.
 * All db.prepare() calls for scan/import belong here.
 */
import { getDb } from "../db/connection.js";
import type { ProjectRecord } from "@claude-replay/shared";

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

export function getPendingOrErroredSessionIds(): number[] {
  const db = getDb();
  const rows = db
    .prepare<[], { id: number }>(
      "SELECT id FROM sessions WHERE import_status = 'pending' OR import_status = 'error'"
    )
    .all();
  return rows.map((r) => r.id);
}

export function getSessionByUuid(uuid: string): { id: number } | undefined {
  const db = getDb();
  return db
    .prepare<[string], { id: number }>("SELECT id FROM sessions WHERE session_uuid = ?")
    .get(uuid);
}

export function getSessionAfterImport(sessionId: number): { id: number; import_status: string; message_count: number } | undefined {
  const db = getDb();
  return db
    .prepare<[number], { id: number; import_status: string; message_count: number }>(
      "SELECT id, import_status, message_count FROM sessions WHERE id = ?"
    )
    .get(sessionId);
}
