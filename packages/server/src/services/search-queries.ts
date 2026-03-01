/**
 * Database query functions for FTS5 full-text search.
 * All db.prepare() calls for search belong here.
 */
import { getDb } from "../db/connection.js";
import type { SearchResponse, SearchResultItem } from "@claude-replay/shared";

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

export interface SearchParams {
  q: string;
  projectId?: number;
  sessionId?: number;
  limit: number;
  offset: number;
}

export function searchMessages(params: SearchParams): SearchResponse {
  const db = getDb();
  const { q, projectId, sessionId, limit, offset } = params;

  const conditions: string[] = [];
  const filterParams: (string | number)[] = [];

  if (projectId !== undefined && !isNaN(projectId)) {
    conditions.push("p.id = ?");
    filterParams.push(projectId);
  }

  if (sessionId !== undefined && !isNaN(sessionId)) {
    conditions.push("s.id = ?");
    filterParams.push(sessionId);
  }

  const whereClause = conditions.length > 0 ? "AND " + conditions.join(" AND ") : "";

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

  const allParams: (string | number)[] = [q, ...filterParams];

  const rows = db
    .prepare<(string | number)[], SearchRow>(sql)
    .all(...allParams, limit, offset);

  const countRow = db
    .prepare<(string | number)[], { count: number }>(countSql)
    .get(...allParams);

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

  return { items, total: countRow?.count ?? 0, limit, offset };
}
