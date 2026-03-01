/**
 * Database query functions for detected_errors.
 */
import { getDb } from "../db/connection.js";
import type { ErrorListResponse, DetectedErrorRecord, ErrorType } from "@claude-replay/shared";

interface ErrorRow {
  id: number;
  session_id: number;
  message_id: number;
  block_id: number | null;
  error_type: string;
  summary: string | null;
  sequence_num: number;
}

export function getDetectedErrors(sessionId: number): ErrorListResponse {
  const db = getDb();
  const rows = db
    .prepare<[number], ErrorRow>(
      `SELECT * FROM detected_errors
       WHERE session_id = ?
       ORDER BY sequence_num ASC`
    )
    .all(sessionId);

  return rows.map((r) => ({
    id: r.id,
    session_id: r.session_id,
    message_id: r.message_id,
    block_id: r.block_id,
    error_type: r.error_type as ErrorType,
    summary: r.summary ?? "",
    sequence_num: r.sequence_num,
  } satisfies DetectedErrorRecord));
}
