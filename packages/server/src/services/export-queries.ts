/**
 * Database query functions for the export route.
 * All db.prepare() calls for export belong here.
 */
import { getDb } from "../db/connection.js";

export interface MessageForExport {
  id: number;
  type: string;
  sequence_num: number;
  timestamp: string;
  model: string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  content_json: string | null;
}

export interface ContentBlockForExport {
  block_type: string;
  text_content: string | null;
  thinking_text: string | null;
  tool_name: string | null;
  tool_input_json: string | null;
  tool_result_content: string | null;
  is_error: number;
  message_id: number;
}

export interface ExportData {
  title: string;
  messages: MessageForExport[];
  blocksByMessage: Map<number, ContentBlockForExport[]>;
}

export function getExportData(sessionId: number): ExportData | undefined {
  const db = getDb();

  const session = db
    .prepare<[number], { summary: string | null; session_uuid: string }>(
      "SELECT summary, session_uuid FROM sessions WHERE id = ?"
    )
    .get(sessionId);

  if (session === undefined) {
    return undefined;
  }

  const messages = db
    .prepare<[number], MessageForExport>(
      `SELECT id, type, sequence_num, timestamp, model, input_tokens, output_tokens, content_json
       FROM messages WHERE session_id = ? ORDER BY sequence_num ASC`
    )
    .all(sessionId);

  const blocksByMessage = new Map<number, ContentBlockForExport[]>();

  if (messages.length > 0) {
    const messageIds = messages.map((m) => m.id);
    const placeholders = messageIds.map(() => "?").join(",");
    const blocks = db
      .prepare<number[], ContentBlockForExport>(
        `SELECT block_type, text_content, thinking_text, tool_name, tool_input_json,
                tool_result_content, is_error, message_id
         FROM content_blocks WHERE message_id IN (${placeholders})
         ORDER BY message_id ASC, block_index ASC`
      )
      .all(...messageIds);

    for (const block of blocks) {
      const existing = blocksByMessage.get(block.message_id);
      if (existing !== undefined) {
        existing.push(block);
      } else {
        blocksByMessage.set(block.message_id, [block]);
      }
    }
  }

  const title = session.summary ?? `Session ${session.session_uuid.slice(0, 8)}`;
  return { title, messages, blocksByMessage };
}
