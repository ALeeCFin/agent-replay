/**
 * Session importer — orchestrates JSONL processing, deduplication of assistant
 * messages by message.id, and batched DB inserts.
 *
 * Heavy lifting is delegated to:
 *   batch-writer.ts     — per-message DB writes
 *   content-text.ts     — FTS text extraction
 *   file-activity.ts    — tool_use → file_activity extraction
 *   insert-params.ts    — typed INSERT parameter builders
 *
 * Critical pattern: A single assistant turn spans multiple JSONL lines sharing
 * the same message.id. Each line contributes one or more content blocks.
 */
import { getDb } from "../db/connection.js";
import { parseJsonlFile } from "./jsonl-parser.js";
import {
  writeUserMessage,
  writeAssistantMessage,
  type BatchItem,
  type PreparedStatements,
  type BatchState,
} from "./batch-writer.js";
import type {
  AssistantRecord,
  ContentBlock,
  ImportProgressEvent,
} from "@claude-replay/shared";
import {
  isAssistantRecord,
  isSummaryRecord,
  isUserRecord,
} from "@claude-replay/shared";

const BATCH_SIZE = 100;

// ─── SSE progress emitter ─────────────────────────────────────────────────────

type ProgressCallback = (event: ImportProgressEvent) => void;
const progressListeners: Set<ProgressCallback> = new Set();

export function addProgressListener(cb: ProgressCallback): () => void {
  progressListeners.add(cb);
  return () => { progressListeners.delete(cb); };
}

function emitProgress(event: ImportProgressEvent): void {
  for (const cb of progressListeners) {
    try { cb(event); } catch { /* ignore */ }
  }
}

// ─── Pending assistant accumulator ────────────────────────────────────────────

interface PendingAssistantMessage {
  record: AssistantRecord;
  blocks: ContentBlock[];
}

function mergeAssistantRecord(
  pending: PendingAssistantMessage,
  incoming: AssistantRecord
): void {
  for (const block of incoming.message.content) {
    pending.blocks.push(block);
  }
  if (incoming.message.usage !== undefined) {
    pending.record = {
      ...pending.record,
      message: {
        ...pending.record.message,
        usage: incoming.message.usage,
        model: incoming.message.model ?? pending.record.message.model,
      },
    };
  }
}

// ─── DB statement factory ─────────────────────────────────────────────────────

function buildStatements(db: ReturnType<typeof getDb>): PreparedStatements {
  return {
    insertMessage: db.prepare(`
      INSERT INTO messages
        (session_id, message_api_id, uuid, parent_uuid, type, role, sequence_num,
         timestamp, content_text, content_json, model, is_sidechain, cwd, git_branch,
         input_tokens, output_tokens, cache_read_tokens, cache_creation_tokens)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `),
    insertBlock: db.prepare(`
      INSERT INTO content_blocks
        (message_id, block_index, block_type, text_content, thinking_text,
         tool_name, tool_input_json, tool_use_id, tool_result_content, is_error)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `),
    insertFileActivity: db.prepare(`
      INSERT INTO file_activity
        (session_id, message_id, file_path, action, sequence_num, tool_use_id)
      VALUES (?, ?, ?, ?, ?, ?)
    `),
    insertError: db.prepare(`
      INSERT INTO detected_errors
        (session_id, message_id, block_id, error_type, summary, sequence_num)
      VALUES (?, ?, ?, ?, ?, ?)
    `),
    insertFts: db.prepare(
      "INSERT INTO messages_fts(rowid, content_text) VALUES (?, ?)"
    ),
    selectBlocksForMsg: db.prepare(
      "SELECT id, tool_use_id, block_index FROM content_blocks WHERE message_id = ?"
    ),
    selectBlockByIndex: db.prepare(
      "SELECT id FROM content_blocks WHERE message_id = ? AND block_index = ?"
    ),
  };
}

// ─── Batch flusher ────────────────────────────────────────────────────────────

function buildFlushBatch(
  db: ReturnType<typeof getDb>,
  sessionId: number,
  stmts: PreparedStatements,
  state: BatchState
): (items: BatchItem[]) => void {
  return db.transaction((items: BatchItem[]) => {
    for (const item of items) {
      if (item.type === "user" && isUserRecord(item.record)) {
        writeUserMessage(item.record, sessionId, state, stmts);
      } else if (item.type === "assistant" && item.mergedBlocks !== undefined) {
        writeAssistantMessage(
          item.record as AssistantRecord,
          item.mergedBlocks,
          sessionId,
          state,
          stmts
        );
      }
    }
  });
}

// ─── JSONL file processor ─────────────────────────────────────────────────────

async function processJsonlFile(
  sessionId: number,
  sessionUuid: string,
  jsonlPath: string
): Promise<BatchState> {
  const db = getDb();
  const stmts = buildStatements(db);
  const state: BatchState = { sequenceNum: 0, processedCount: 0 };
  const flushBatch = buildFlushBatch(db, sessionId, stmts, state);

  const batch: BatchItem[] = [];
  let pendingAssistant: PendingAssistantMessage | null = null;

  function enqueuePending(): void {
    if (pendingAssistant !== null) {
      batch.push({
        type: "assistant",
        record: pendingAssistant.record,
        mergedBlocks: pendingAssistant.blocks,
      });
      pendingAssistant = null;
    }
  }

  function maybeFlush(): void {
    if (batch.length >= BATCH_SIZE) {
      flushBatch(batch.splice(0, BATCH_SIZE));
      emitProgress({
        sessionId,
        sessionUuid,
        status: "importing",
        current: state.processedCount,
        total: 0,
        message: `Imported ${state.processedCount} messages...`,
      });
    }
  }

  for await (const record of parseJsonlFile(jsonlPath)) {
    if (isSummaryRecord(record)) {
      db.prepare<[string, number], void>(
        "UPDATE sessions SET summary = ? WHERE id = ?"
      ).run(record.summary, sessionId);
      continue;
    }

    if (isUserRecord(record)) {
      enqueuePending();
      batch.push({ type: "user", record });
      maybeFlush();
    } else if (isAssistantRecord(record)) {
      const messageId = record.message.id;
      if (pendingAssistant !== null && pendingAssistant.record.message.id === messageId) {
        mergeAssistantRecord(pendingAssistant, record);
      } else {
        enqueuePending();
        maybeFlush();
        pendingAssistant = { record, blocks: [...record.message.content] };
      }
    }
  }

  enqueuePending();
  if (batch.length > 0) {
    flushBatch(batch.splice(0));
  }

  emitProgress({
    sessionId,
    sessionUuid,
    status: "importing",
    current: state.processedCount,
    total: state.processedCount,
    message: `Finalizing ${state.processedCount} messages...`,
  });

  return state;
}

// ─── Session row type ─────────────────────────────────────────────────────────

interface SessionRow {
  id: number;
  project_id: number;
  session_uuid: string;
  jsonl_path: string | null;
  import_status: string;
}

// ─── Main importer ─────────────────────────────────────────────────────────────

export async function importSession(sessionId: number): Promise<void> {
  const db = getDb();

  const session = db
    .prepare<[number], SessionRow>(
      "SELECT id, project_id, session_uuid, jsonl_path, import_status FROM sessions WHERE id = ?"
    )
    .get(sessionId);

  if (session === undefined) {
    throw new Error(`Session ${sessionId} not found`);
  }

  if (session.jsonl_path === null) {
    throw new Error(`Session ${session.session_uuid} has no JSONL file path`);
  }

  const { session_uuid: sessionUuid, jsonl_path: jsonlPath } = session;

  db.prepare<[number], void>(
    "UPDATE sessions SET import_status = 'importing', import_error = NULL WHERE id = ?"
  ).run(sessionId);

  emitProgress({ sessionId, sessionUuid, status: "importing", current: 0, total: 0, message: "Starting import..." });

  try {
    db.prepare<[number], void>("DELETE FROM messages WHERE session_id = ?").run(sessionId);

    const state = await processJsonlFile(sessionId, sessionUuid, jsonlPath);

    const countRow = db
      .prepare<[number], { count: number }>("SELECT COUNT(*) as count FROM messages WHERE session_id = ?")
      .get(sessionId);
    const messageCount = countRow?.count ?? state.processedCount;

    db.prepare<[number, string, number], void>(
      "UPDATE sessions SET import_status = 'complete', message_count = ?, imported_at = ? WHERE id = ?"
    ).run(messageCount, new Date().toISOString(), sessionId);

    emitProgress({ sessionId, sessionUuid, status: "complete", current: messageCount, total: messageCount, message: `Import complete: ${messageCount} messages` });
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    db.prepare<[string, number], void>(
      "UPDATE sessions SET import_status = 'error', import_error = ? WHERE id = ?"
    ).run(errorMsg, sessionId);
    emitProgress({ sessionId, sessionUuid, status: "error", current: 0, total: 0, message: `Import failed: ${errorMsg}` });
    throw err;
  }
}

// ─── Import queue ─────────────────────────────────────────────────────────────

const activeImports = new Set<number>();

export function queueImports(sessionIds: number[]): void {
  void (async () => {
    for (const id of sessionIds) {
      if (activeImports.has(id)) continue;
      activeImports.add(id);
      try {
        await importSession(id);
      } catch (err) {
        console.error(`[session-importer] Import failed for session ${id}:`, err);
      } finally {
        activeImports.delete(id);
      }
    }
  })();
}
