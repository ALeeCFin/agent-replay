/**
 * Bookmarks CRUD routes:
 *   GET    /api/sessions/:id/bookmarks  — list bookmarks for a session
 *   POST   /api/bookmarks              — create bookmark
 *   PATCH  /api/bookmarks/:id          — update note/color
 *   DELETE /api/bookmarks/:id          — delete bookmark
 */
import { Router, type IRouter } from "express";
import {
  listBookmarks,
  createBookmark,
  getBookmarkById,
  updateBookmark,
  deleteBookmark,
} from "../services/bookmark-queries.js";
import type { BookmarkCreateRequest, BookmarkUpdateRequest, BookmarkColor } from "@claude-replay/shared";

export const bookmarksRouter: IRouter = Router();

const VALID_COLORS = new Set<BookmarkColor>(["yellow", "red", "green", "blue"]);

// GET /api/sessions/:id/bookmarks
bookmarksRouter.get("/sessions/:id/bookmarks", (req, res) => {
  const sessionId = Number(req.params["id"]);

  if (isNaN(sessionId)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid session id", statusCode: 400 });
    return;
  }

  res.json(listBookmarks(sessionId));
});

// POST /api/bookmarks
bookmarksRouter.post("/bookmarks", (req, res) => {
  const body = req.body as BookmarkCreateRequest;

  if (!body.sessionId || !body.messageId) {
    res.status(400).json({ error: "Bad Request", message: "sessionId and messageId are required", statusCode: 400 });
    return;
  }

  const color: BookmarkColor = VALID_COLORS.has(body.color as BookmarkColor)
    ? (body.color as BookmarkColor)
    : "yellow";

  const created = createBookmark(
    body.sessionId,
    body.messageId,
    body.messageIdEnd ?? null,
    body.note ?? null,
    color
  );

  if (created === undefined) {
    res.status(500).json({ error: "Internal Server Error", message: "Bookmark not found after insert", statusCode: 500 });
    return;
  }

  res.status(201).json(created);
});

// PATCH /api/bookmarks/:id
bookmarksRouter.patch("/bookmarks/:id", (req, res) => {
  const bookmarkId = Number(req.params["id"]);

  if (isNaN(bookmarkId)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid bookmark id", statusCode: 400 });
    return;
  }

  const existing = getBookmarkById(bookmarkId);
  if (existing === undefined) {
    res.status(404).json({ error: "Not Found", message: "Bookmark not found", statusCode: 404 });
    return;
  }

  const body = req.body as BookmarkUpdateRequest;
  const newNote = body.note !== undefined ? body.note : existing.note;
  const newColor = body.color !== undefined && VALID_COLORS.has(body.color)
    ? body.color
    : existing.color;

  const updated = updateBookmark(bookmarkId, newNote, newColor);
  if (updated === undefined) {
    res.status(500).json({ error: "Internal Server Error", message: "Bookmark not found after update", statusCode: 500 });
    return;
  }

  res.json(updated);
});

// DELETE /api/bookmarks/:id
bookmarksRouter.delete("/bookmarks/:id", (req, res) => {
  const bookmarkId = Number(req.params["id"]);

  if (isNaN(bookmarkId)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid bookmark id", statusCode: 400 });
    return;
  }

  const deleted = deleteBookmark(bookmarkId);
  if (!deleted) {
    res.status(404).json({ error: "Not Found", message: "Bookmark not found", statusCode: 404 });
    return;
  }

  res.status(204).send();
});
