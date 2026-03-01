/**
 * Stats routes:
 *   GET /api/sessions/:id/stats            — aggregate token/cost stats
 *   GET /api/sessions/:id/stats/per-message — per-message cost array for sparkline
 */
import { Router, type IRouter } from "express";
import { getSessionStats, getPerMessageCost } from "../services/stats-queries.js";

export const statsRouter: IRouter = Router();

// GET /api/sessions/:id/stats
statsRouter.get("/sessions/:id/stats", (req, res) => {
  const sessionId = Number(req.params["id"]);

  if (isNaN(sessionId)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid session id", statusCode: 400 });
    return;
  }

  const response = getSessionStats(sessionId);
  res.json(response);
});

// GET /api/sessions/:id/stats/per-message
statsRouter.get("/sessions/:id/stats/per-message", (req, res) => {
  const sessionId = Number(req.params["id"]);

  if (isNaN(sessionId)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid session id", statusCode: 400 });
    return;
  }

  const response = getPerMessageCost(sessionId);
  res.json(response);
});
