/**
 * Database query functions for the messages and content_blocks tables.
 * All db.prepare() calls for messages belong here.
 */
import { getDb } from "../db/connection.js";
import type {
  MessageRecord,
  ContentBlockRecord,
  MessageListResponse,
} from "@claude-replay/shared";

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

function blockRowToRecord(block: BlockRow): ContentBlockRecord {
  return {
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
}

function messageRowToRecord(m: MessageRow, blocks: ContentBlockRecord[]): MessageRecord {
  return {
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
    content_blocks: blocks,
  };
}

function fetchBlocksForMessages(messageIds: number[]): Map<number, ContentBlockRecord[]> {
  const db = getDb();
  const placeholders = messageIds.map(() => "?").join(",");
  const blockRows = db
    .prepare<number[], BlockRow>(
      `SELECT * FROM content_blocks
       WHERE message_id IN (${placeholders})
       ORDER BY message_id ASC, block_index ASC`
    )
    .all(...messageIds);

  const byMessage = new Map<number, ContentBlockRecord[]>();
  for (const block of blockRows) {
    const existing = byMessage.get(block.message_id);
    const record = blockRowToRecord(block);
    if (existing !== undefined) {
      existing.push(record);
    } else {
      byMessage.set(block.message_id, [record]);
    }
  }
  return byMessage;
}

export function listMessages(sessionId: number, limit: number, offset: number): MessageListResponse {
  const db = getDb();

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
    return { items: [], total: totalRow?.count ?? 0, limit, offset };
  }

  const messageIds = messageRows.map((m) => m.id);
  const blocksByMessage = fetchBlocksForMessages(messageIds);

  const items = messageRows.map((m) =>
    messageRowToRecord(m, blocksByMessage.get(m.id) ?? [])
  );

  return { items, total: totalRow?.count ?? 0, limit, offset };
}
