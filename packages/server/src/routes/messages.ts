/**
 * GET /api/sessions/:id/messages  — paginated messages with content_blocks.
 */
import { Router, type IRouter } from "express";
import { getDb } from "../db/connection.js";
import type {
  MessageRecord,
  ContentBlockRecord,
  MessageListResponse,
} from "@claude-replay/shared";

export const messagesRouter: IRouter = Router();

interface MessageRow {
  id: number;
  session_id: number;
  message_api_id: string | null;
  uuid: string;
  parent_uuid: string | null;
  type: string;
  role: string | null;
  sequence_num: number;
  timestamp: string;
  content_text: string | null;
  content_json: string | null;
  model: string | null;
  is_sidechain: number;
  cwd: string | null;
  git_branch: string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  cache_read_tokens: number | null;
  cache_creation_tokens: number | null;
}

interface BlockRow {
  id: number;
  message_id: number;
  block_index: number;
  block_type: string;
  text_content: string | null;
  thinking_text: string | null;
  tool_name: string | null;
  tool_input_json: string | null;
  tool_use_id: string | null;
  tool_result_content: string | null;
  is_error: number;
}

messagesRouter.get("/sessions/:id/messages", (req, res) => {
  const db = getDb();
  const sessionId = Number(req.params["id"]);

  if (isNaN(sessionId)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid session id", statusCode: 400 });
    return;
  }

  const limit = Math.min(Number(req.query["limit"] ?? 50), 200);
  const offset = Number(req.query["offset"] ?? 0);

  const messageRows = db
    .prepare<[number, number, number], MessageRow>(
      `SELECT * FROM messages
       WHERE session_id = ?
       ORDER BY sequence_num ASC
       LIMIT ? OFFSET ?`
    )
    .all(sessionId, limit, offset);

  const totalRow = db
    .prepare<[number], { count: number }>(
      "SELECT COUNT(*) as count FROM messages WHERE session_id = ?"
    )
    .get(sessionId);

  if (messageRows.length === 0) {
    const response: MessageListResponse = {
      items: [],
      total: totalRow?.count ?? 0,
      limit,
      offset,
    };
    res.json(response);
    return;
  }

  // Fetch all blocks for these messages in one query
  const messageIds = messageRows.map((m) => m.id);
  const placeholders = messageIds.map(() => "?").join(",");

  const blockRows = db
    .prepare<number[], BlockRow>(
      `SELECT * FROM content_blocks
       WHERE message_id IN (${placeholders})
       ORDER BY message_id ASC, block_index ASC`
    )
    .all(...messageIds);

  // Group blocks by message_id
  const blocksByMessage = new Map<number, ContentBlockRecord[]>();
  for (const block of blockRows) {
    const existing = blocksByMessage.get(block.message_id);
    const record: ContentBlockRecord = {
      id: block.id,
      message_id: block.message_id,
      block_index: block.block_index,
      block_type: block.block_type as ContentBlockRecord["block_type"],
      text_content: block.text_content,
      thinking_text: block.thinking_text,
      tool_name: block.tool_name,
      tool_input_json: block.tool_input_json,
      tool_use_id: block.tool_use_id,
      tool_result_content: block.tool_result_content,
      is_error: block.is_error,
    };
    if (existing !== undefined) {
      existing.push(record);
    } else {
      blocksByMessage.set(block.message_id, [record]);
    }
  }

  const items: MessageRecord[] = messageRows.map((m) => ({
    id: m.id,
    session_id: m.session_id,
    message_api_id: m.message_api_id,
    uuid: m.uuid,
    parent_uuid: m.parent_uuid,
    type: m.type as "user" | "assistant",
    role: m.role,
    sequence_num: m.sequence_num,
    timestamp: m.timestamp,
    content_text: m.content_text,
    content_json: m.content_json,
    model: m.model,
    is_sidechain: m.is_sidechain,
    cwd: m.cwd,
    git_branch: m.git_branch,
    input_tokens: m.input_tokens,
    output_tokens: m.output_tokens,
    cache_read_tokens: m.cache_read_tokens,
    cache_creation_tokens: m.cache_creation_tokens,
    content_blocks: blocksByMessage.get(m.id) ?? [],
  }));

  const response: MessageListResponse = {
    items,
    total: totalRow?.count ?? 0,
    limit,
    offset,
  };

  res.json(response);
});
