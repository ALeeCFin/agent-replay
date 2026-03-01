/**
 * GET /api/sessions/:id/errors — detected errors for a session.
 */
import { Router, type IRouter } from "express";
import { getDb } from "../db/connection.js";
import type { ErrorListResponse, DetectedErrorRecord, ErrorType } from "@claude-replay/shared";

export const errorsRouter: IRouter = Router();

interface ErrorRow {
  id: number;
  session_id: number;
  message_id: number;
  block_id: number | null;
  error_type: string;
  summary: string | null;
  sequence_num: number;
}

errorsRouter.get("/sessions/:id/errors", (req, res) => {
  const db = getDb();
  const sessionId = Number(req.params["id"]);

  if (isNaN(sessionId)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid session id", statusCode: 400 });
    return;
  }

  const rows = db
    .prepare<[number], ErrorRow>(
      `SELECT * FROM detected_errors
       WHERE session_id = ?
       ORDER BY sequence_num ASC`
    )
    .all(sessionId);

  const response: ErrorListResponse = rows.map((r) => ({
    id: r.id,
    session_id: r.session_id,
    message_id: r.message_id,
    block_id: r.block_id,
    error_type: r.error_type as ErrorType,
    summary: r.summary ?? "",
    sequence_num: r.sequence_num,
  } satisfies DetectedErrorRecord));

  res.json(response);
});
