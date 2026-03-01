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
  JsonlRecord,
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

// ─── JSONL record handlers ────────────────────────────────────────────────────

function handleSummaryRecord(
  record: Parameters<typeof isSummaryRecord>[0],
  sessionId: number,
  db: ReturnType<typeof getDb>
): void {
  if (!isSummaryRecord(record)) return;
  db.prepare<[string, number], void>(
    "UPDATE sessions SET summary = ? WHERE id = ?"
  ).run(record.summary, sessionId);
}

function enqueuePendingAssistant(
  pending: { current: PendingAssistantMessage | null },
  batch: BatchItem[]
): void {
  if (pending.current === null) return;
  batch.push({ type: "assistant", record: pending.current.record, mergedBlocks: pending.current.blocks });
  pending.current = null;
}

function handleAssistantRecord(
  record: AssistantRecord,
  pending: { current: PendingAssistantMessage | null },
  batch: BatchItem[]
): void {
  const messageId = record.message.id;
  if (pending.current !== null && pending.current.record.message.id === messageId) {
    mergeAssistantRecord(pending.current, record);
  } else {
    enqueuePendingAssistant(pending, batch);
    pending.current = { record, blocks: [...record.message.content] };
  }
}

function maybeBatchFlush(
  batch: BatchItem[],
  flushBatch: (items: BatchItem[]) => void,
  sessionId: number,
  sessionUuid: string,
  state: BatchState
): void {
  if (batch.length < BATCH_SIZE) return;
  flushBatch(batch.splice(0, BATCH_SIZE));
  emitProgress({
    sessionId, sessionUuid, status: "importing",
    current: state.processedCount, total: 0,
    message: `Imported ${state.processedCount} messages...`,
  });
}

// ─── JSONL loop body ──────────────────────────────────────────────────────────

interface LoopContext {
  db: ReturnType<typeof getDb>;
  sessionId: number;
  sessionUuid: string;
  batch: BatchItem[];
  pending: { current: PendingAssistantMessage | null };
  flushBatch: (items: BatchItem[]) => void;
  state: BatchState;
}

function processRecord(
  record: JsonlRecord,
  ctx: LoopContext
): void {
  if (isSummaryRecord(record)) {
    handleSummaryRecord(record, ctx.sessionId, ctx.db);
    return;
  }
  if (isUserRecord(record)) {
    enqueuePendingAssistant(ctx.pending, ctx.batch);
    ctx.batch.push({ type: "user", record });
    maybeBatchFlush(ctx.batch, ctx.flushBatch, ctx.sessionId, ctx.sessionUuid, ctx.state);
    return;
  }
  if (isAssistantRecord(record)) {
    handleAssistantRecord(record, ctx.pending, ctx.batch);
    maybeBatchFlush(ctx.batch, ctx.flushBatch, ctx.sessionId, ctx.sessionUuid, ctx.state);
  }
}

// ─── JSONL file processor ─────────────────────────────────────────────────────

async function drainJsonlFile(jsonlPath: string, ctx: LoopContext): Promise<void> {
  for await (const record of parseJsonlFile(jsonlPath)) {
    processRecord(record, ctx);
  }
  enqueuePendingAssistant(ctx.pending, ctx.batch);
  if (ctx.batch.length > 0) {
    ctx.flushBatch(ctx.batch.splice(0));
  }
}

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
  const pending: { current: PendingAssistantMessage | null } = { current: null };

  await drainJsonlFile(jsonlPath, { db, sessionId, sessionUuid, batch, pending, flushBatch, state });

  emitProgress({
    sessionId, sessionUuid, status: "importing",
    current: state.processedCount, total: state.processedCount,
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

// ─── Import lifecycle helpers ─────────────────────────────────────────────────

function fetchSessionRow(sessionId: number): SessionRow {
  const db = getDb();
  const session = db
    .prepare<[number], SessionRow>(
      "SELECT id, project_id, session_uuid, jsonl_path, import_status FROM sessions WHERE id = ?"
    )
    .get(sessionId);

  if (session === undefined) throw new Error(`Session ${sessionId} not found`);
  if (session.jsonl_path === null) {
    throw new Error(`Session ${session.session_uuid} has no JSONL file path`);
  }
  return session;
}

function markImportStart(sessionId: number, sessionUuid: string): void {
  const db = getDb();
  db.prepare<[number], void>(
    "UPDATE sessions SET import_status = 'importing', import_error = NULL WHERE id = ?"
  ).run(sessionId);
  emitProgress({ sessionId, sessionUuid, status: "importing", current: 0, total: 0, message: "Starting import..." });
}

function finalizeImport(sessionId: number, sessionUuid: string, processedCount: number): void {
  const db = getDb();
  const countRow = db
    .prepare<[number], { count: number }>("SELECT COUNT(*) as count FROM messages WHERE session_id = ?")
    .get(sessionId);
  const messageCount = countRow?.count ?? processedCount;

  db.prepare<[number, string, number], void>(
    "UPDATE sessions SET import_status = 'complete', message_count = ?, imported_at = ? WHERE id = ?"
  ).run(messageCount, new Date().toISOString(), sessionId);

  emitProgress({ sessionId, sessionUuid, status: "complete", current: messageCount, total: messageCount, message: `Import complete: ${messageCount} messages` });
}

function handleImportError(sessionId: number, sessionUuid: string, err: unknown): never {
  const errorMsg = err instanceof Error ? err.message : String(err);
  getDb().prepare<[string, number], void>(
    "UPDATE sessions SET import_status = 'error', import_error = ? WHERE id = ?"
  ).run(errorMsg, sessionId);
  emitProgress({ sessionId, sessionUuid, status: "error", current: 0, total: 0, message: `Import failed: ${errorMsg}` });
  throw err;
}

// ─── Main importer ─────────────────────────────────────────────────────────────

export async function importSession(sessionId: number): Promise<void> {
  const session = fetchSessionRow(sessionId);
  const { session_uuid: sessionUuid, jsonl_path: jsonlPath } = session;

  markImportStart(sessionId, sessionUuid);

  try {
    getDb().prepare<[number], void>("DELETE FROM messages WHERE session_id = ?").run(sessionId);
    const state = await processJsonlFile(sessionId, sessionUuid, jsonlPath!);
    finalizeImport(sessionId, sessionUuid, state.processedCount);
  } catch (err) {
    handleImportError(sessionId, sessionUuid, err);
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
