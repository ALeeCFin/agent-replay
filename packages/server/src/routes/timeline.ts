/**
 * GET /api/sessions/:id/timeline — lightweight timeline data for the scrubber.
 */
import { Router, type IRouter } from "express";
import { getTimeline } from "../services/timeline-queries.js";

export const timelineRouter: IRouter = Router();

timelineRouter.get("/sessions/:id/timeline", (req, res) => {
  const sessionId = Number(req.params["id"]);

  if (isNaN(sessionId)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid session id", statusCode: 400 });
    return;
  }

  const markers = getTimeline(sessionId);
  res.json(markers);
});
