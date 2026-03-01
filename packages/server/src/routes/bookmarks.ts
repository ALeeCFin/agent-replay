/**
 * Bookmarks CRUD routes:
 *   GET    /api/sessions/:id/bookmarks  — list bookmarks for a session
 *   POST   /api/bookmarks              — create bookmark
 *   PATCH  /api/bookmarks/:id          — update note/color
 *   DELETE /api/bookmarks/:id          — delete bookmark
 */
import { Router, type IRouter } from "express";
import { getDb } from "../db/connection.js";
import type {
  BookmarkRecord,
  BookmarkListResponse,
  BookmarkResponse,
  BookmarkCreateRequest,
  BookmarkUpdateRequest,
  BookmarkColor,
} from "@claude-replay/shared";

export const bookmarksRouter: IRouter = Router();

const VALID_COLORS = new Set<BookmarkColor>(["yellow", "red", "green", "blue"]);

interface BookmarkRow {
  id: number;
  session_id: number;
  message_id: number;
  message_id_end: number | null;
  note: string | null;
  color: string;
  created_at: string;
}

function rowToRecord(r: BookmarkRow): BookmarkRecord {
  return {
    id: r.id,
    session_id: r.session_id,
    message_id: r.message_id,
    message_id_end: r.message_id_end,
    note: r.note,
    color: r.color as BookmarkColor,
    created_at: r.created_at,
  };
}

// GET /api/sessions/:id/bookmarks
bookmarksRouter.get("/sessions/:id/bookmarks", (req, res) => {
  const db = getDb();
  const sessionId = Number(req.params["id"]);

  if (isNaN(sessionId)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid session id", statusCode: 400 });
    return;
  }

  const rows = db
    .prepare<[number], BookmarkRow>(
      `SELECT b.*
       FROM bookmarks b
       JOIN messages m ON b.message_id = m.id
       WHERE b.session_id = ?
       ORDER BY m.sequence_num ASC`
    )
    .all(sessionId);

  const response: BookmarkListResponse = rows.map(rowToRecord);
  res.json(response);
});

// POST /api/bookmarks
bookmarksRouter.post("/bookmarks", (req, res) => {
  const db = getDb();
  const body = req.body as BookmarkCreateRequest;

  if (!body.sessionId || !body.messageId) {
    res.status(400).json({ error: "Bad Request", message: "sessionId and messageId are required", statusCode: 400 });
    return;
  }

  const color: BookmarkColor = VALID_COLORS.has(body.color as BookmarkColor)
    ? (body.color as BookmarkColor)
    : "yellow";

  const result = db
    .prepare<[number, number, number | null, string | null, BookmarkColor], { lastInsertRowid: number }>(
      `INSERT INTO bookmarks (session_id, message_id, message_id_end, note, color)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(
      body.sessionId,
      body.messageId,
      body.messageIdEnd ?? null,
      body.note ?? null,
      color
    );

  const created = db
    .prepare<[number], BookmarkRow>("SELECT * FROM bookmarks WHERE id = ?")
    .get(Number(result.lastInsertRowid));

  if (created === undefined) {
    res.status(500).json({ error: "Internal Server Error", message: "Bookmark not found after insert", statusCode: 500 });
    return;
  }

  const response: BookmarkResponse = rowToRecord(created);
  res.status(201).json(response);
});

// PATCH /api/bookmarks/:id
bookmarksRouter.patch("/bookmarks/:id", (req, res) => {
  const db = getDb();
  const bookmarkId = Number(req.params["id"]);

  if (isNaN(bookmarkId)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid bookmark id", statusCode: 400 });
    return;
  }

  const body = req.body as BookmarkUpdateRequest;

  const existing = db
    .prepare<[number], BookmarkRow>("SELECT * FROM bookmarks WHERE id = ?")
    .get(bookmarkId);

  if (existing === undefined) {
    res.status(404).json({ error: "Not Found", message: "Bookmark not found", statusCode: 404 });
    return;
  }

  const newNote = body.note !== undefined ? body.note : existing.note;
  const newColor = body.color !== undefined && VALID_COLORS.has(body.color)
    ? body.color
    : existing.color as BookmarkColor;

  db.prepare<[string | null, BookmarkColor, number], void>(
    "UPDATE bookmarks SET note = ?, color = ? WHERE id = ?"
  ).run(newNote, newColor, bookmarkId);

  const updated = db
    .prepare<[number], BookmarkRow>("SELECT * FROM bookmarks WHERE id = ?")
    .get(bookmarkId);

  if (updated === undefined) {
    res.status(500).json({ error: "Internal Server Error", message: "Bookmark not found after update", statusCode: 500 });
    return;
  }

  const response: BookmarkResponse = rowToRecord(updated);
  res.json(response);
});

// DELETE /api/bookmarks/:id
bookmarksRouter.delete("/bookmarks/:id", (req, res) => {
  const db = getDb();
  const bookmarkId = Number(req.params["id"]);

  if (isNaN(bookmarkId)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid bookmark id", statusCode: 400 });
    return;
  }

  const existing = db
    .prepare<[number], { id: number }>("SELECT id FROM bookmarks WHERE id = ?")
    .get(bookmarkId);

  if (existing === undefined) {
    res.status(404).json({ error: "Not Found", message: "Bookmark not found", statusCode: 404 });
    return;
  }

  db.prepare<[number], void>("DELETE FROM bookmarks WHERE id = ?").run(bookmarkId);

  res.status(204).send();
});
