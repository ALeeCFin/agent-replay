/**
 * GET /api/search — FTS5 full-text search across all imported messages.
 */
import { Router, type IRouter } from "express";
import { getDb } from "../db/connection.js";
import type { SearchResponse, SearchResultItem } from "@claude-replay/shared";

export const searchRouter: IRouter = Router();

interface SearchRow {
  message_id: number;
  session_id: number;
  session_uuid: string;
  session_summary: string | null;
  project_id: number;
  project_display_name: string;
  content_snippet: string;
  timestamp: string;
}

searchRouter.get("/search", (req, res) => {
  const db = getDb();
  const q = (req.query["q"] as string | undefined) ?? "";
  const projectId = req.query["projectId"] !== undefined ? Number(req.query["projectId"]) : undefined;
  const sessionId = req.query["sessionId"] !== undefined ? Number(req.query["sessionId"]) : undefined;
  const limit = Math.min(Number(req.query["limit"] ?? 20), 100);
  const offset = Number(req.query["offset"] ?? 0);

  if (q.trim().length === 0) {
    res.status(400).json({ error: "Bad Request", message: "Query parameter 'q' is required", statusCode: 400 });
    return;
  }

  // Build WHERE clause conditions
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  // FTS query is always first
  params.push(q);

  if (projectId !== undefined && !isNaN(projectId)) {
    conditions.push("p.id = ?");
    params.push(projectId);
  }

  if (sessionId !== undefined && !isNaN(sessionId)) {
    conditions.push("s.id = ?");
    params.push(sessionId);
  }

  const whereClause = conditions.length > 0
    ? "AND " + conditions.join(" AND ")
    : "";

  // Parameterized FTS query — safe because the term is passed as a bound param
  const sql = `
    SELECT
      m.id         AS message_id,
      s.id         AS session_id,
      s.session_uuid,
      s.summary    AS session_summary,
      p.id         AS project_id,
      p.display_name AS project_display_name,
      snippet(messages_fts, 0, '<mark>', '</mark>', '...', 20) AS content_snippet,
      m.timestamp
    FROM messages_fts
    JOIN messages m ON messages_fts.rowid = m.id
    JOIN sessions s ON m.session_id = s.id
    JOIN projects p ON s.project_id = p.id
    WHERE messages_fts MATCH ?
      ${whereClause}
    ORDER BY rank
    LIMIT ? OFFSET ?
  `;

  const countSql = `
    SELECT COUNT(*) AS count
    FROM messages_fts
    JOIN messages m ON messages_fts.rowid = m.id
    JOIN sessions s ON m.session_id = s.id
    JOIN projects p ON s.project_id = p.id
    WHERE messages_fts MATCH ?
      ${whereClause}
  `;

  try {
    const rows = db
      .prepare<(string | number)[], SearchRow>(sql)
      .all(...params, limit, offset);

    const countRow = db
      .prepare<(string | number)[], { count: number }>(countSql)
      .get(...params);

    const items: SearchResultItem[] = rows.map((r) => ({
      messageId: r.message_id,
      sessionId: r.session_id,
      sessionUuid: r.session_uuid,
      sessionSummary: r.session_summary,
      projectId: r.project_id,
      projectDisplayName: r.project_display_name,
      contentSnippet: r.content_snippet,
      timestamp: r.timestamp,
    }));

    const response: SearchResponse = {
      items,
      total: countRow?.count ?? 0,
      limit,
      offset,
    };

    res.json(response);
  } catch (err) {
    // FTS syntax errors are user errors (bad query)
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("fts5:") || msg.includes("syntax error")) {
      res.status(400).json({ error: "Bad Request", message: `Invalid search query: ${msg}`, statusCode: 400 });
    } else {
      res.status(500).json({ error: "Internal Server Error", message: msg, statusCode: 500 });
    }
  }
});
