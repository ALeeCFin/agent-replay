/**
 * GET /api/sessions/:id/files — file activity summary for a session.
 */
import { Router, type IRouter } from "express";
import { getFileActivity } from "../services/file-activity-queries.js";

export const filesRouter: IRouter = Router();

filesRouter.get("/sessions/:id/files", (req, res) => {
  const sessionId = Number(req.params["id"]);

  if (isNaN(sessionId)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid session id", statusCode: 400 });
    return;
  }

  const response = getFileActivity(sessionId);
  res.json(response);
});
