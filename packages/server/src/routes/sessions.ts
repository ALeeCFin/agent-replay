/**
 * Sessions routes:
 *   GET /api/projects/:id/sessions  — paginated session list for a project
 *   GET /api/sessions/:id           — single session detail
 */
import { Router, type IRouter } from "express";
import { listSessions, getSessionById } from "../services/session-queries.js";

export const sessionsRouter: IRouter = Router();

// GET /api/projects/:id/sessions
sessionsRouter.get("/projects/:id/sessions", (req, res) => {
  const projectId = Number(req.params["id"]);

  if (isNaN(projectId)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid project id", statusCode: 400 });
    return;
  }

  const limit = Math.min(Number(req.query["limit"] ?? 50), 200);
  const offset = Number(req.query["offset"] ?? 0);
  const sort = (req.query["sort"] as string | undefined) ?? "modified_at";
  const order = (req.query["order"] as string | undefined) === "asc" ? "ASC" : "DESC";

  const response = listSessions({ projectId, limit, offset, sort, order });
  res.json(response);
});

// GET /api/sessions/:id
sessionsRouter.get("/sessions/:id", (req, res) => {
  const sessionId = Number(req.params["id"]);

  if (isNaN(sessionId)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid session id", statusCode: 400 });
    return;
  }

  const record = getSessionById(sessionId);

  if (record === undefined) {
    res.status(404).json({ error: "Not Found", message: "Session not found", statusCode: 404 });
    return;
  }

  res.json(record);
});
