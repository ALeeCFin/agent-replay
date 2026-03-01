/**
 * Batch writing module — handles all the DB insert logic for a batch of
 * processed JSONL records. Keeps flushBatch-style logic in focused functions.
 */
import type Database from "better-sqlite3";
import { detectErrors, detectRetryPatterns } from "../services/error-detector.js";
import { extractContentText } from "./content-text.js";
import { extractFileActivity } from "./file-activity.js";
import {
  buildBlockParams,
  type BlockInsertParams,
  type MessageInsertParams,
  type FileActivityInsertParams,
  type ErrorInsertParams,
} from "./insert-params.js";
import type {
  AssistantRecord,
  ContentBlock,
  JsonlRecord,
  ToolUseBlock,
} from "@claude-replay/shared";
import {
  isUserRecord,
  isToolUseBlock,
  isToolResultBlock,
} from "@claude-replay/shared";

export interface BatchItem {
  type: "user" | "assistant";
  record: JsonlRecord;
  mergedBlocks?: ContentBlock[];
}

/** Typed statement runner that accepts a spread of params */
type AnyStatement = Database.Statement<unknown[], unknown>;

export interface PreparedStatements {
  insertMessage: AnyStatement;
  insertBlock: AnyStatement;
  insertFileActivity: AnyStatement;
  insertError: AnyStatement;
  insertFts: AnyStatement;
  selectBlocksForMsg: AnyStatement;
  selectBlockByIndex: AnyStatement;
}

export interface BatchState {
  sequenceNum: number;
  processedCount: number;
}

// ─── User message insertion ───────────────────────────────────────────────────

function insertToolResultErrors(
  blocks: ContentBlock[],
  messageId: number,
  sessionId: number,
  sequenceNum: number,
  stmts: PreparedStatements
): void {
  const hasToolResults = blocks.some(isToolResultBlock);
  if (!hasToolResults) return;

  const insertedBlocks = stmts.selectBlocksForMsg.all(messageId) as Array<{ id: number; tool_use_id: string | null }>;

  const toolUseIdToBlockId = new Map<string, number>();
  for (const ib of insertedBlocks) {
    if (ib.tool_use_id !== null) {
      toolUseIdToBlockId.set(ib.tool_use_id, ib.id);
    }
  }

  for (const block of blocks) {
    if (isToolResultBlock(block)) {
      const errors = detectErrors(block, 0);
      for (const err of errors) {
        const blockId = toolUseIdToBlockId.get(block.tool_use_id) ?? null;
        const params: ErrorInsertParams = [sessionId, messageId, blockId, err.error_type, err.summary, sequenceNum];
        stmts.insertError.run(params);
      }
    }
  }
}

export function writeUserMessage(
  rec: JsonlRecord,
  sessionId: number,
  state: BatchState,
  stmts: PreparedStatements
): void {
  if (!isUserRecord(rec)) return;

  const content = rec.message.content;
  const blocks: ContentBlock[] = typeof content === "string"
    ? []
    : Array.isArray(content) ? content : [];

  const contentText = typeof content === "string" ? content : extractContentText(blocks);
  const contentJson = JSON.stringify(content);

  state.sequenceNum++;
  const params: MessageInsertParams = [
    sessionId,
    null,
    rec.uuid,
    rec.parentUuid ?? null,
    "user",
    "user",
    state.sequenceNum,
    rec.timestamp,
    contentText,
    contentJson,
    null,
    rec.isSidechain === true ? 1 : 0,
    rec.cwd ?? null,
    rec.gitBranch ?? null,
    null, null, null, null,
  ];
  const msgResult = stmts.insertMessage.run(params) as { lastInsertRowid: bigint | number };
  const messageId = Number(msgResult.lastInsertRowid);

  let blockIdx = 0;
  for (const block of blocks) {
    stmts.insertBlock.run(buildBlockParams(messageId, blockIdx, block));

    if (isToolUseBlock(block)) {
      for (const act of extractFileActivity(block as ToolUseBlock)) {
        const fparams: FileActivityInsertParams = [
          sessionId, messageId, act.file_path, act.action, state.sequenceNum, act.tool_use_id
        ];
        stmts.insertFileActivity.run(fparams);
      }
    }
    blockIdx++;
  }

  insertToolResultErrors(blocks, messageId, sessionId, state.sequenceNum, stmts);

  if (contentText.length > 0) {
    stmts.insertFts.run([messageId, contentText]);
  }

  state.processedCount++;
}

// ─── Assistant message insertion ──────────────────────────────────────────────

function insertAssistantBlocksAndActivity(
  messageId: number,
  blocks: ContentBlock[],
  sessionId: number,
  sequenceNum: number,
  stmts: PreparedStatements
): Map<string, number> {
  const toolUseBlockIds = new Map<string, number>();
  let blockIdx = 0;

  for (const block of blocks) {
    const bparams: BlockInsertParams = buildBlockParams(messageId, blockIdx, block);
    stmts.insertBlock.run(bparams);

    if (isToolUseBlock(block)) {
      const lastBlock = stmts.selectBlockByIndex.get([messageId, blockIdx]) as { id: number } | undefined;
      if (lastBlock !== undefined) {
        toolUseBlockIds.set((block as ToolUseBlock).id, lastBlock.id);
      }

      for (const act of extractFileActivity(block as ToolUseBlock)) {
        const fparams: FileActivityInsertParams = [
          sessionId, messageId, act.file_path, act.action, sequenceNum, act.tool_use_id
        ];
        stmts.insertFileActivity.run(fparams);
      }
    }

    blockIdx++;
  }

  return toolUseBlockIds;
}

function insertAssistantErrors(
  messageId: number,
  blocks: ContentBlock[],
  sessionId: number,
  sequenceNum: number,
  toolUseBlockIds: Map<string, number>,
  stmts: PreparedStatements
): void {
  for (const block of blocks) {
    if (!isToolResultBlock(block)) continue;

    const errors = detectErrors(block, 0);
    for (const err of errors) {
      const blockId = toolUseBlockIds.get(block.tool_use_id) ?? null;
      const params: ErrorInsertParams = [sessionId, messageId, blockId, err.error_type, err.summary, sequenceNum];
      stmts.insertError.run(params);
    }
  }

  const retries = detectRetryPatterns(blocks);
  for (const retry of retries) {
    const params: ErrorInsertParams = [
      sessionId,
      messageId,
      null,
      "retry",
      `${retry.tool_name} called ${retry.count} times${retry.file_path !== null ? ` on ${retry.file_path}` : ""}`,
      sequenceNum,
    ];
    stmts.insertError.run(params);
  }
}

export function writeAssistantMessage(
  rec: AssistantRecord,
  blocks: ContentBlock[],
  sessionId: number,
  state: BatchState,
  stmts: PreparedStatements
): void {
  const contentText = extractContentText(blocks);
  const contentJson = JSON.stringify(blocks);
  const usage = rec.message.usage;

  state.sequenceNum++;
  const params: MessageInsertParams = [
    sessionId,
    rec.message.id,
    rec.uuid,
    rec.parentUuid ?? null,
    "assistant",
    "assistant",
    state.sequenceNum,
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
    usage?.cache_creation_input_tokens ?? null,
  ];
  const msgResult = stmts.insertMessage.run(params) as { lastInsertRowid: bigint | number };
  const messageId = Number(msgResult.lastInsertRowid);

  const toolUseBlockIds = insertAssistantBlocksAndActivity(
    messageId, blocks, sessionId, state.sequenceNum, stmts
  );

  insertAssistantErrors(
    messageId, blocks, sessionId, state.sequenceNum, toolUseBlockIds, stmts
  );

  if (contentText.length > 0) {
    stmts.insertFts.run([messageId, contentText]);
  }

  state.processedCount++;
}
