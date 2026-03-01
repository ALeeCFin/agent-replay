/**
 * Sessions routes:
 *   GET /api/projects/:id/sessions  — paginated session list for a project
 *   GET /api/sessions/:id           — single session detail
 */
import { Router, type IRouter } from "express";
import { getDb } from "../db/connection.js";
import type {
  SessionRecord,
  SessionListResponse,
  SessionDetailResponse,
} from "@claude-replay/shared";

export const sessionsRouter: IRouter = Router();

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

function rowToRecord(r: SessionRow): SessionRecord {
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

// GET /api/projects/:id/sessions
sessionsRouter.get("/projects/:id/sessions", (req, res) => {
  const db = getDb();
  const projectId = Number(req.params["id"]);

  if (isNaN(projectId)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid project id", statusCode: 400 });
    return;
  }

  const limit = Math.min(Number(req.query["limit"] ?? 50), 200);
  const offset = Number(req.query["offset"] ?? 0);
  const sort = (req.query["sort"] as string | undefined) ?? "modified_at";
  const order = (req.query["order"] as string | undefined) === "asc" ? "ASC" : "DESC";

  // Whitelist sortable columns to prevent SQL injection
  const allowedSortCols = new Set(["modified_at", "created_at", "message_count", "summary"]);
  const sortCol = allowedSortCols.has(sort) ? sort : "modified_at";

  const rows = db
    .prepare<[number, number, number], SessionRow>(
      `SELECT * FROM sessions WHERE project_id = ?
       ORDER BY ${sortCol} ${order}
       LIMIT ? OFFSET ?`
    )
    .all(projectId, limit, offset);

  const totalRow = db
    .prepare<[number], { count: number }>(
      "SELECT COUNT(*) as count FROM sessions WHERE project_id = ?"
    )
    .get(projectId);

  const response: SessionListResponse = {
    items: rows.map(rowToRecord),
    total: totalRow?.count ?? 0,
    limit,
    offset,
  };

  res.json(response);
});

// GET /api/sessions/:id
sessionsRouter.get("/sessions/:id", (req, res) => {
  const db = getDb();
  const sessionId = Number(req.params["id"]);

  if (isNaN(sessionId)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid session id", statusCode: 400 });
    return;
  }

  const row = db
    .prepare<[number], SessionRow>("SELECT * FROM sessions WHERE id = ?")
    .get(sessionId);

  if (row === undefined) {
    res.status(404).json({ error: "Not Found", message: "Session not found", statusCode: 404 });
    return;
  }

  const response: SessionDetailResponse = rowToRecord(row);
  res.json(response);
});
