/**
 * Database query functions for bookmarks.
 */
import { getDb } from "../db/connection.js";
import type {
  BookmarkRecord,
  BookmarkListResponse,
  BookmarkColor,
} from "@claude-replay/shared";

interface BookmarkRow {
  id: number;
  session_id: number;
  message_id: number;
  message_id_end: number | null;
  note: string | null;
  color: string;
  created_at: string;
}

export function rowToBookmarkRecord(r: BookmarkRow): BookmarkRecord {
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

export function listBookmarks(sessionId: number): BookmarkListResponse {
  const db = getDb();
  const rows = db
    .prepare<[number], BookmarkRow>(
      `SELECT b.*
       FROM bookmarks b
       JOIN messages m ON b.message_id = m.id
       WHERE b.session_id = ?
       ORDER BY m.sequence_num ASC`
    )
    .all(sessionId);
  return rows.map(rowToBookmarkRecord);
}

export function createBookmark(
  sessionId: number,
  messageId: number,
  messageIdEnd: number | null,
  note: string | null,
  color: BookmarkColor
): BookmarkRecord | undefined {
  const db = getDb();
  const result = db
    .prepare<[number, number, number | null, string | null, BookmarkColor], { lastInsertRowid: number }>(
      `INSERT INTO bookmarks (session_id, message_id, message_id_end, note, color)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(sessionId, messageId, messageIdEnd, note, color);

  const created = db
    .prepare<[number], BookmarkRow>("SELECT * FROM bookmarks WHERE id = ?")
    .get(Number(result.lastInsertRowid));

  return created !== undefined ? rowToBookmarkRecord(created) : undefined;
}

export function getBookmarkById(bookmarkId: number): BookmarkRecord | undefined {
  const db = getDb();
  const row = db
    .prepare<[number], BookmarkRow>("SELECT * FROM bookmarks WHERE id = ?")
    .get(bookmarkId);
  return row !== undefined ? rowToBookmarkRecord(row) : undefined;
}

export function updateBookmark(
  bookmarkId: number,
  note: string | null,
  color: BookmarkColor
): BookmarkRecord | undefined {
  const db = getDb();
  db.prepare<[string | null, BookmarkColor, number], void>(
    "UPDATE bookmarks SET note = ?, color = ? WHERE id = ?"
  ).run(note, color, bookmarkId);
  return getBookmarkById(bookmarkId);
}

export function deleteBookmark(bookmarkId: number): boolean {
  const db = getDb();
  const existing = db
    .prepare<[number], { id: number }>("SELECT id FROM bookmarks WHERE id = ?")
    .get(bookmarkId);
  if (existing === undefined) return false;
  db.prepare<[number], void>("DELETE FROM bookmarks WHERE id = ?").run(bookmarkId);
  return true;
}
