/**
 * Database query functions for the timeline route.
 */
import { getDb } from "../db/connection.js";
import type { TimelineResponse, TimelineMarker } from "@claude-replay/shared";

interface TimelineRow {
  id: number;
  sequence_num: number;
  type: string;
  timestamp: string;
  has_error: number;
}

export function getTimeline(sessionId: number): TimelineResponse {
  const db = getDb();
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

  return rows.map((r) => ({
    messageId: r.id,
    sequenceNum: r.sequence_num,
    type: r.type as TimelineMarker["type"],
    timestamp: r.timestamp,
    hasError: r.has_error === 1,
  }));
}
