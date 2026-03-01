/**
 * Database query functions for the projects table.
 * All db.prepare() calls for projects belong here.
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

function rowToRecord(r: ProjectRow): ProjectRecord {
  return {
    id: r.id,
    encoded_path: r.encoded_path,
    original_path: r.original_path,
    display_name: r.display_name,
    session_count: r.session_count,
    last_modified: r.last_modified,
    created_at: r.created_at,
  };
}

export function listProjects(): ProjectRecord[] {
  const db = getDb();
  const rows = db
    .prepare<[], ProjectRow>(
      "SELECT id, encoded_path, original_path, display_name, session_count, last_modified, created_at FROM projects ORDER BY last_modified DESC"
    )
    .all();
  return rows.map(rowToRecord);
}
