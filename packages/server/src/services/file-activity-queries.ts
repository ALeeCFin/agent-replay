/**
 * Database query functions for file activity.
 */
import { getDb } from "../db/connection.js";
import type { FileActivityResponse, FileActivitySummary, FileAction } from "@claude-replay/shared";

interface FileActivityRow {
  file_path: string;
  action: string;
  message_id: number;
  sequence_num: number;
  tool_use_id: string | null;
}

export function getFileActivity(sessionId: number): FileActivityResponse {
  const db = getDb();
  const rows = db
    .prepare<[number], FileActivityRow>(
      `SELECT fa.file_path, fa.action, fa.message_id, fa.sequence_num, fa.tool_use_id
       FROM file_activity fa
       WHERE fa.session_id = ?
       ORDER BY fa.sequence_num ASC`
    )
    .all(sessionId);

  const fileMap = new Map<string, { actions: FileAction[]; frequency: number; first_message_id: number; first_sequence_num: number }>();

  for (const row of rows) {
    const existing = fileMap.get(row.file_path);
    if (existing !== undefined) {
      existing.actions.push(row.action as FileAction);
      existing.frequency++;
    } else {
      fileMap.set(row.file_path, {
        actions: [row.action as FileAction],
        frequency: 1,
        first_message_id: row.message_id,
        first_sequence_num: row.sequence_num,
      });
    }
  }

  const files: FileActivitySummary[] = Array.from(fileMap.entries())
    .map(([filePath, data]) => ({
      file_path: filePath,
      actions: data.actions,
      frequency: data.frequency,
      first_message_id: data.first_message_id,
      first_sequence_num: data.first_sequence_num,
    }))
    .sort((a, b) => b.frequency - a.frequency);

  return { files, total: files.length };
}
