/**
 * GET /api/sessions/:id/messages  — paginated messages with content_blocks.
 */
import { Router, type IRouter } from "express";
import { listMessages } from "../services/message-queries.js";

export const messagesRouter: IRouter = Router();

messagesRouter.get("/sessions/:id/messages", (req, res) => {
  const sessionId = Number(req.params["id"]);

  if (isNaN(sessionId)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid session id", statusCode: 400 });
    return;
  }

  const limit = Math.min(Number(req.query["limit"] ?? 50), 200);
  const offset = Number(req.query["offset"] ?? 0);

  const response = listMessages(sessionId, limit, offset);
  res.json(response);
});
