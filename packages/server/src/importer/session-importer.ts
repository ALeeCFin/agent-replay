/**
 * Session importer — processes a JSONL file, deduplicates assistant messages by
 * message.id, inserts messages + content_blocks, extracts file_activity, runs
 * error detection, and populates the FTS index.
 *
 * Critical pattern: A single assistant turn spans multiple JSONL lines that share
 * the same message.id. Each line contributes one or more content blocks.
 */
import { getDb } from "../db/connection.js";
import { parseJsonlFile } from "./jsonl-parser.js";
import { detectErrors, detectRetryPatterns } from "../services/error-detector.js";
import type {
  AssistantRecord,
  ContentBlock,
  JsonlRecord,
  ToolUseBlock,
} from "@claude-replay/shared";
import {
  isAssistantRecord,
  isSummaryRecord,
  isToolUseBlock,
  isToolResultBlock,
  isTextBlock,
  isUserRecord,
} from "@claude-replay/shared";
import type { FileAction } from "@claude-replay/shared";
import type { ImportProgressEvent } from "@claude-replay/shared";

/** How many message inserts to batch in a single transaction */
const BATCH_SIZE = 100;

// ─── SSE progress emitter ─────────────────────────────────────────────────────

type ProgressCallback = (event: ImportProgressEvent) => void;

const progressListeners: Set<ProgressCallback> = new Set();

export function addProgressListener(cb: ProgressCallback): () => void {
  progressListeners.add(cb);
  return () => {
    progressListeners.delete(cb);
  };
}

function emitProgress(event: ImportProgressEvent): void {
  for (const cb of progressListeners) {
    try {
      cb(event);
    } catch {
      // ignore listener errors
    }
  }
}

// ─── File activity extraction ──────────────────────────────────────────────────

interface FileActivityInsert {
  file_path: string;
  action: FileAction;
  tool_use_id: string | null;
}

/**
 * Maps Claude tool names to file activity action types.
 */
const TOOL_ACTION_MAP: Record<string, FileAction> = {
  Read: "read",
  Edit: "edit",
  Write: "write",
  Glob: "glob",
  Grep: "grep",
  Bash: "bash_ref",
  MultiEdit: "edit",
};

/**
 * Extracts file activity records from a tool_use content block.
 * Returns zero or more FileActivityInsert objects.
 */
function extractFileActivity(block: ToolUseBlock): FileActivityInsert[] {
  const action = TOOL_ACTION_MAP[block.name];
  if (action === undefined) {
    return [];
  }

  const input = block.input;
  const results: FileActivityInsert[] = [];

  // Most tools have a direct file_path or path parameter
  if (action !== "bash_ref") {
    const filePath =
      (input["file_path"] as string | undefined) ??
      (input["path"] as string | undefined);
    if (typeof filePath === "string" && filePath.length > 0) {
      results.push({ file_path: filePath, action, tool_use_id: block.id });
    }
  } else {
    // Bash — try to extract file references from the command string
    const command = input["command"] as string | undefined;
    if (typeof command === "string") {
      // Extract file-like tokens (paths that look like they reference files)
      const fileTokens = extractFileRefsFromBash(command);
      for (const fp of fileTokens) {
        results.push({ file_path: fp, action: "bash_ref", tool_use_id: block.id });
      }
    }
  }

  return results;
}

/**
 * Heuristic: extract path-like tokens from a bash command.
 * Only returns tokens that look like relative or absolute file paths.
 */
function extractFileRefsFromBash(command: string): string[] {
  const results: string[] = [];
  // Match tokens that look like paths (contain / or \, or end with common extensions)
  const pathRegex = /(?:^|\s)((?:\.{0,2}\/|[A-Za-z]:[\\/]|\/)[\w./\\-]+|\S+\.(?:ts|js|json|md|txt|py|rs|go|yaml|yml|sh|env|toml|lock))/g;
  let match: RegExpExecArray | null;
  while ((match = pathRegex.exec(command)) !== null) {
    const token = match[1]?.trim();
    if (token !== undefined && token.length > 0) {
      results.push(token);
    }
  }
  return results.slice(0, 10); // Cap to avoid exploding on complex commands
}

// ─── Content text extraction ───────────────────────────────────────────────────

/**
 * Extracts plain text from content blocks for FTS indexing.
 */
function extractContentText(blocks: ContentBlock[]): string {
  const parts: string[] = [];
  for (const block of blocks) {
    if (block.type === "text") {
      parts.push(block.text);
    } else if (block.type === "thinking") {
      parts.push(block.thinking);
    } else if (block.type === "tool_result") {
      if (typeof block.content === "string") {
        parts.push(block.content);
      } else {
        for (const sub of block.content) {
          if (isTextBlock(sub)) {
            parts.push(sub.text);
          }
        }
      }
    }
  }
  return parts.join("\n").trim();
}

// ─── DB lookup helpers ─────────────────────────────────────────────────────────

interface SessionRow {
  id: number;
  project_id: number;
  session_uuid: string;
  jsonl_path: string | null;
  import_status: string;
}

// ─── Main importer ─────────────────────────────────────────────────────────────

/**
 * Imports a session from its JSONL file into the database.
 * This function is idempotent: calling it again on an already-imported session
 * will clear existing data and re-import.
 */
export async function importSession(sessionId: number): Promise<void> {
  const db = getDb();

  // Load session metadata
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

  const sessionUuid = session.session_uuid;
  const jsonlPath = session.jsonl_path;

  // Mark as importing
  db.prepare<[number], void>(
    "UPDATE sessions SET import_status = 'importing', import_error = NULL WHERE id = ?"
  ).run(sessionId);

  emitProgress({
    sessionId,
    sessionUuid,
    status: "importing",
    current: 0,
    total: 0,
    message: "Starting import...",
  });

  try {
    // Clear any existing data for this session (for re-imports)
    db.prepare<[number], void>(
      "DELETE FROM messages WHERE session_id = ?"
    ).run(sessionId);

    await processJsonlFile(sessionId, sessionUuid, jsonlPath);

    // Count final messages and mark complete
    const countRow = db
      .prepare<[number], { count: number }>(
        "SELECT COUNT(*) as count FROM messages WHERE session_id = ?"
      )
      .get(sessionId);
    const messageCount = countRow?.count ?? 0;

    db.prepare<[number, string, number], void>(
      `UPDATE sessions
       SET import_status = 'complete', message_count = ?, imported_at = ?
       WHERE id = ?`
    ).run(messageCount, new Date().toISOString(), sessionId);

    emitProgress({
      sessionId,
      sessionUuid,
      status: "complete",
      current: messageCount,
      total: messageCount,
      message: `Import complete: ${messageCount} messages`,
    });
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);

    db.prepare<[string, number], void>(
      "UPDATE sessions SET import_status = 'error', import_error = ? WHERE id = ?"
    ).run(errorMsg, sessionId);

    emitProgress({
      sessionId,
      sessionUuid,
      status: "error",
      current: 0,
      total: 0,
      message: `Import failed: ${errorMsg}`,
    });

    throw err;
  }
}

// ─── Prepared statement types ──────────────────────────────────────────────────

/** Parameters for inserting a message row. */
type MessageInsertParams = [
  number,       // session_id
  string | null, // message_api_id
  string,       // uuid
  string | null, // parent_uuid
  string,       // type
  string,       // role
  number,       // sequence_num
  string,       // timestamp
  string | null, // content_text
  string | null, // content_json
  string | null, // model
  number,       // is_sidechain
  string | null, // cwd
  string | null, // git_branch
  number | null, // input_tokens
  number | null, // output_tokens
  number | null, // cache_read_tokens
  number | null, // cache_creation_tokens
];

/** Parameters for inserting a content_block row. */
type BlockInsertParams = [
  number,       // message_id
  number,       // block_index
  string,       // block_type
  string | null, // text_content
  string | null, // thinking_text
  string | null, // tool_name
  string | null, // tool_input_json
  string | null, // tool_use_id
  string | null, // tool_result_content
  number,       // is_error
];

/** Parameters for inserting a file_activity row. */
type FileActivityInsertParams = [
  number,       // session_id
  number,       // message_id
  string,       // file_path
  string,       // action
  number,       // sequence_num
  string | null, // tool_use_id
];

/** Parameters for inserting a detected_error row. */
type ErrorInsertParams = [
  number,       // session_id
  number,       // message_id
  number | null, // block_id
  string,       // error_type
  string,       // summary
  number,       // sequence_num
];

// ─── Grouping & batch processing ───────────────────────────────────────────────

interface PendingAssistantMessage {
  record: AssistantRecord;
  blocks: ContentBlock[];
}

interface BatchItem {
  type: "user" | "assistant";
  record: JsonlRecord;
  /** Merged content blocks for assistant messages */
  mergedBlocks?: ContentBlock[];
}

/**
 * Processes the JSONL file line by line, groups assistant messages by message.id,
 * and batches DB inserts.
 */
async function processJsonlFile(
  sessionId: number,
  sessionUuid: string,
  jsonlPath: string
): Promise<void> {
  const db = getDb();

  const insertMessage = db.prepare<MessageInsertParams, { lastInsertRowid: number }>(`
    INSERT INTO messages
      (session_id, message_api_id, uuid, parent_uuid, type, role, sequence_num,
       timestamp, content_text, content_json, model, is_sidechain, cwd, git_branch,
       input_tokens, output_tokens, cache_read_tokens, cache_creation_tokens)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertBlock = db.prepare<BlockInsertParams, void>(`
    INSERT INTO content_blocks
      (message_id, block_index, block_type, text_content, thinking_text,
       tool_name, tool_input_json, tool_use_id, tool_result_content, is_error)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertFileActivity = db.prepare<FileActivityInsertParams, void>(`
    INSERT INTO file_activity
      (session_id, message_id, file_path, action, sequence_num, tool_use_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertError = db.prepare<ErrorInsertParams, void>(`
    INSERT INTO detected_errors
      (session_id, message_id, block_id, error_type, summary, sequence_num)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertFts = db.prepare<[number, string], void>(
    "INSERT INTO messages_fts(rowid, content_text) VALUES (?, ?)"
  );

  // Batch of resolved messages ready for DB insertion
  const batch: BatchItem[] = [];

  // Tracks the current pending assistant message being accumulated
  let pendingAssistant: PendingAssistantMessage | null = null;

  let sequenceNum = 0;
  let processedCount = 0;

  const flushBatch = db.transaction((items: BatchItem[]) => {
    for (const item of items) {
      if (item.type === "user" && isUserRecord(item.record)) {
        const rec = item.record;
        const content = rec.message.content;
        const blocks: ContentBlock[] = typeof content === "string"
          ? []
          : Array.isArray(content) ? content : [];

        const contentText = typeof content === "string"
          ? content
          : extractContentText(blocks);
        const contentJson = JSON.stringify(content);

        sequenceNum++;
        const msgResult = insertMessage.run(
          sessionId,
          null, // user messages don't have a message_api_id
          rec.uuid,
          rec.parentUuid ?? null,
          "user",
          "user",
          sequenceNum,
          rec.timestamp,
          contentText,
          contentJson,
          null, // no model for user messages
          rec.isSidechain === true ? 1 : 0,
          rec.cwd ?? null,
          rec.gitBranch ?? null,
          null, null, null, null
        );

        const messageId = Number(msgResult.lastInsertRowid);

        // Insert content blocks for user message
        let blockIdx = 0;
        for (const block of blocks) {
          const params = buildBlockParams(messageId, blockIdx, block);
          insertBlock.run(...params);

          // File activity for tool_use blocks in user messages (rare but possible)
          if (isToolUseBlock(block)) {
            const activities = extractFileActivity(block);
            for (const act of activities) {
              insertFileActivity.run(
                sessionId, messageId, act.file_path, act.action, sequenceNum, act.tool_use_id
              );
            }
          }

          blockIdx++;
        }

        // Insert tool_result errors
        const toolUseIdToBlockId = new Map<string, number>();
        // We need block IDs to link errors — re-query for the blocks we just inserted
        // (only if there are tool_result blocks with errors to check)
        const hasToolResults = blocks.some(isToolResultBlock);
        if (hasToolResults) {
          const insertedBlocks = db
            .prepare<[number], { id: number; tool_use_id: string | null; block_index: number }>(
              "SELECT id, tool_use_id, block_index FROM content_blocks WHERE message_id = ?"
            )
            .all(messageId);
          for (const ib of insertedBlocks) {
            if (ib.tool_use_id !== null) {
              toolUseIdToBlockId.set(ib.tool_use_id, ib.id);
            }
          }
        }

        // Error detection on tool_result blocks
        let blockIdxForError = 0;
        for (const block of blocks) {
          if (isToolResultBlock(block)) {
            const errors = detectErrors(block, blockIdxForError);
            for (const err of errors) {
              const blockId = toolUseIdToBlockId.get(block.tool_use_id) ?? null;
              insertError.run(
                sessionId, messageId, blockId, err.error_type, err.summary, sequenceNum
              );
            }
          }
          blockIdxForError++;
        }

        // FTS
        if (contentText.length > 0) {
          insertFts.run(messageId, contentText);
        }

        processedCount++;

      } else if (item.type === "assistant" && item.mergedBlocks !== undefined) {
        // This is a fully-merged assistant message
        const rec = item.record as AssistantRecord;
        const blocks = item.mergedBlocks;

        const contentText = extractContentText(blocks);
        const contentJson = JSON.stringify(blocks);
        const usage = rec.message.usage;

        sequenceNum++;
        const msgResult = insertMessage.run(
          sessionId,
          rec.message.id,
          rec.uuid,
          rec.parentUuid ?? null,
          "assistant",
          "assistant",
          sequenceNum,
          rec.timestamp,
          contentText,
          contentJson,
          rec.message.model ?? null,
          rec.isSidechain === true ? 1 : 0,
          rec.cwd ?? null,
          rec.gitBranch ?? null,
          usage?.input_tokens ?? null,
          usage?.output_tokens ?? null,
          usage?.cache_read_input_tokens ?? null,
          usage?.cache_creation_input_tokens ?? null
        );

        const messageId = Number(msgResult.lastInsertRowid);

        // Insert content blocks
        let blockIdx = 0;
        const toolUseBlockIds = new Map<string, number>(); // tool_use_id -> block DB id

        for (const block of blocks) {
          const params = buildBlockParams(messageId, blockIdx, block);
          insertBlock.run(...params);

          if (isToolUseBlock(block)) {
            // Get the last inserted block's rowid to store for error linking
            const lastBlock = db
              .prepare<[number, number], { id: number }>(
                "SELECT id FROM content_blocks WHERE message_id = ? AND block_index = ?"
              )
              .get(messageId, blockIdx);
            if (lastBlock !== undefined) {
              toolUseBlockIds.set(block.id, lastBlock.id);
            }

            // File activity extraction
            const activities = extractFileActivity(block);
            for (const act of activities) {
              insertFileActivity.run(
                sessionId, messageId, act.file_path, act.action, sequenceNum, act.tool_use_id
              );
            }
          }

          blockIdx++;
        }

        // Error detection on tool_result blocks within assistant messages
        let blockIdxForError = 0;
        for (const block of blocks) {
          if (isToolResultBlock(block)) {
            const toolUseBlock = blocks.find(
              (b) => isToolUseBlock(b) && b.id === block.tool_use_id
            );
            const toolName = isToolUseBlock(toolUseBlock ?? {} as ContentBlock)
              ? (toolUseBlock as ToolUseBlock).name
              : undefined;

            const errors = detectErrors(block, blockIdxForError, toolName);
            for (const err of errors) {
              const blockId = toolUseBlockIds.get(block.tool_use_id) ?? null;
              insertError.run(
                sessionId, messageId, blockId, err.error_type, err.summary, sequenceNum
              );
            }
          }
          blockIdxForError++;
        }

        // Retry pattern detection across all tool_use blocks in this message
        const retries = detectRetryPatterns(blocks);
        for (const retry of retries) {
          insertError.run(
            sessionId,
            messageId,
            null,
            "retry",
            `${retry.tool_name} called ${retry.count} times${retry.file_path !== null ? ` on ${retry.file_path}` : ""}`,
            sequenceNum
          );
        }

        // FTS
        if (contentText.length > 0) {
          insertFts.run(messageId, contentText);
        }

        processedCount++;
      }
    }
  });

  // Generator loop — accumulate records and flush in batches
  for await (const record of parseJsonlFile(jsonlPath)) {
    if (isSummaryRecord(record)) {
      // Update session summary if we see a summary record
      db.prepare<[string, number], void>(
        "UPDATE sessions SET summary = ? WHERE id = ?"
      ).run(record.summary, sessionId);
      continue;
    }

    if (isUserRecord(record)) {
      // Flush any pending assistant message first
      if (pendingAssistant !== null) {
        batch.push({
          type: "assistant",
          record: pendingAssistant.record,
          mergedBlocks: pendingAssistant.blocks,
        });
        pendingAssistant = null;
      }

      batch.push({ type: "user", record });

      if (batch.length >= BATCH_SIZE) {
        flushBatch(batch.splice(0, BATCH_SIZE));
        emitProgress({
          sessionId,
          sessionUuid,
          status: "importing",
          current: processedCount,
          total: 0,
          message: `Imported ${processedCount} messages...`,
        });
      }

    } else if (isAssistantRecord(record)) {
      const messageId = record.message.id;

      if (pendingAssistant !== null && pendingAssistant.record.message.id === messageId) {
        // Same message.id — merge content blocks
        for (const block of record.message.content) {
          pendingAssistant.blocks.push(block);
        }
        // Merge usage from later lines (they tend to be more complete)
        if (record.message.usage !== undefined) {
          pendingAssistant.record = {
            ...pendingAssistant.record,
            message: {
              ...pendingAssistant.record.message,
              usage: record.message.usage,
              model: record.message.model ?? pendingAssistant.record.message.model,
            },
          };
        }
      } else {
        // New message.id — flush any previous pending assistant
        if (pendingAssistant !== null) {
          batch.push({
            type: "assistant",
            record: pendingAssistant.record,
            mergedBlocks: pendingAssistant.blocks,
          });
          pendingAssistant = null;

          if (batch.length >= BATCH_SIZE) {
            flushBatch(batch.splice(0, BATCH_SIZE));
            emitProgress({
              sessionId,
              sessionUuid,
              status: "importing",
              current: processedCount,
              total: 0,
              message: `Imported ${processedCount} messages...`,
            });
          }
        }

        pendingAssistant = {
          record,
          blocks: [...record.message.content],
        };
      }
    }
  }

  // Flush remaining pending assistant message
  if (pendingAssistant !== null) {
    batch.push({
      type: "assistant",
      record: pendingAssistant.record,
      mergedBlocks: pendingAssistant.blocks,
    });
    pendingAssistant = null;
  }

  // Flush remaining batch
  if (batch.length > 0) {
    flushBatch(batch.splice(0));
  }

  emitProgress({
    sessionId,
    sessionUuid,
    status: "importing",
    current: processedCount,
    total: processedCount,
    message: `Finalizing ${processedCount} messages...`,
  });
}

// ─── Block parameter builder ───────────────────────────────────────────────────

function buildBlockParams(
  messageId: number,
  blockIdx: number,
  block: ContentBlock
): BlockInsertParams {
  switch (block.type) {
    case "thinking":
      return [messageId, blockIdx, "thinking", null, block.thinking, null, null, null, null, 0];

    case "text":
      return [messageId, blockIdx, "text", block.text, null, null, null, null, null, 0];

    case "tool_use":
      return [
        messageId,
        blockIdx,
        "tool_use",
        null,
        null,
        block.name,
        JSON.stringify(block.input),
        block.id,
        null,
        0,
      ];

    case "tool_result": {
      const resultContent = typeof block.content === "string"
        ? block.content
        : JSON.stringify(block.content);
      return [
        messageId,
        blockIdx,
        "tool_result",
        null,
        null,
        null,
        null,
        block.tool_use_id,
        resultContent,
        block.is_error === true ? 1 : 0,
      ];
    }
  }
}

// ─── Import queue ─────────────────────────────────────────────────────────────

/** In-flight import session IDs to prevent double-importing */
const activeImports = new Set<number>();

/**
 * Queues multiple sessions for import. Runs imports sequentially.
 * Returns immediately — progress is reported via SSE.
 */
export function queueImports(sessionIds: number[]): void {
  void (async () => {
    for (const id of sessionIds) {
      if (activeImports.has(id)) {
        continue;
      }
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
