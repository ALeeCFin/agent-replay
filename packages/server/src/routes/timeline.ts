/**
 * GET /api/sessions/:id/timeline — lightweight timeline data for the scrubber.
 */
import { Router, type IRouter } from "express";
import { getDb } from "../db/connection.js";
import type { TimelineResponse, TimelineMarker } from "@claude-replay/shared";

export const timelineRouter: IRouter = Router();

interface TimelineRow {
  id: number;
  sequence_num: number;
  type: string;
  timestamp: string;
  has_error: number;
}

timelineRouter.get("/sessions/:id/timeline", (req, res) => {
  const db = getDb();
  const sessionId = Number(req.params["id"]);

  if (isNaN(sessionId)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid session id", statusCode: 400 });
    return;
  }

  // Join with detected_errors to know which messages have errors
  const rows = db
    .prepare<[number], TimelineRow>(
      `SELECT
         m.id,
         m.sequence_num,
         m.type,
         m.timestamp,
         CASE WHEN de.id IS NOT NULL THEN 1 ELSE 0 END AS has_error
       FROM messages m
       LEFT JOIN detected_errors de ON de.message_id = m.id
       WHERE m.session_id = ?
       GROUP BY m.id
       ORDER BY m.sequence_num ASC`
    )
    .all(sessionId);

  const markers: TimelineResponse = rows.map((r) => ({
    messageId: r.id,
    sequenceNum: r.sequence_num,
    type: r.type as TimelineMarker["type"],
    timestamp: r.timestamp,
    hasError: r.has_error === 1,
  }));

  res.json(markers);
});
