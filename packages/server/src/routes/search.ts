/**
 * GET /api/search — FTS5 full-text search across all imported messages.
 */
import { Router, type IRouter } from "express";
import { searchMessages } from "../services/search-queries.js";

export const searchRouter: IRouter = Router();

searchRouter.get("/search", (req, res) => {
  const q = (req.query["q"] as string | undefined) ?? "";
  const projectId = req.query["projectId"] !== undefined ? Number(req.query["projectId"]) : undefined;
  const sessionId = req.query["sessionId"] !== undefined ? Number(req.query["sessionId"]) : undefined;
  const limit = Math.min(Number(req.query["limit"] ?? 20), 100);
  const offset = Number(req.query["offset"] ?? 0);

  if (q.trim().length === 0) {
    res.status(400).json({ error: "Bad Request", message: "Query parameter 'q' is required", statusCode: 400 });
    return;
  }

  try {
    const response = searchMessages({ q, projectId, sessionId, limit, offset });
    res.json(response);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("fts5:") || msg.includes("syntax error")) {
      res.status(400).json({ error: "Bad Request", message: `Invalid search query: ${msg}`, statusCode: 400 });
    } else {
      res.status(500).json({ error: "Internal Server Error", message: msg, statusCode: 500 });
    }
  }
});
