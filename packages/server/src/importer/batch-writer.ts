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

// ─── Shared block insertion helpers ──────────────────────────────────────────

function insertBlockAndActivity(
  block: ContentBlock,
  blockIdx: number,
  messageId: number,
  sessionId: number,
  sequenceNum: number,
  stmts: PreparedStatements
): void {
  stmts.insertBlock.run(buildBlockParams(messageId, blockIdx, block));

  if (isToolUseBlock(block)) {
    for (const act of extractFileActivity(block as ToolUseBlock)) {
      const fparams: FileActivityInsertParams = [
        sessionId, messageId, act.file_path, act.action, sequenceNum, act.tool_use_id,
      ];
      stmts.insertFileActivity.run(fparams);
    }
  }
}

function insertMessageRow(
  params: MessageInsertParams,
  contentText: string,
  stmts: PreparedStatements
): number {
  const msgResult = stmts.insertMessage.run(params) as { lastInsertRowid: bigint | number };
  const messageId = Number(msgResult.lastInsertRowid);
  if (contentText.length > 0) {
    stmts.insertFts.run([messageId, contentText]);
  }
  return messageId;
}

// ─── User message insertion ───────────────────────────────────────────────────

function buildUserMessageParams(
  rec: JsonlRecord,
  sessionId: number,
  state: BatchState,
  contentText: string,
  contentJson: string
): MessageInsertParams {
  if (!isUserRecord(rec)) throw new Error("Expected user record");
  return [
    sessionId, null, rec.uuid, rec.parentUuid ?? null, "user", "user",
    state.sequenceNum, rec.timestamp, contentText, contentJson,
    null, rec.isSidechain === true ? 1 : 0, rec.cwd ?? null, rec.gitBranch ?? null,
    null, null, null, null,
  ];
}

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
    if (ib.tool_use_id !== null) toolUseIdToBlockId.set(ib.tool_use_id, ib.id);
  }

  for (const block of blocks) {
    if (!isToolResultBlock(block)) continue;
    for (const err of detectErrors(block, 0)) {
      const blockId = toolUseIdToBlockId.get(block.tool_use_id) ?? null;
      stmts.insertError.run([sessionId, messageId, blockId, err.error_type, err.summary, sequenceNum] as ErrorInsertParams);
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
  const blocks: ContentBlock[] = typeof content === "string" ? [] : Array.isArray(content) ? content : [];
  const contentText = typeof content === "string" ? content : extractContentText(blocks);
  const contentJson = JSON.stringify(content);

  state.sequenceNum++;
  const params = buildUserMessageParams(rec, sessionId, state, contentText, contentJson);
  const messageId = insertMessageRow(params, contentText, stmts);

  let blockIdx = 0;
  for (const block of blocks) {
    insertBlockAndActivity(block, blockIdx, messageId, sessionId, state.sequenceNum, stmts);
    blockIdx++;
  }

  insertToolResultErrors(blocks, messageId, sessionId, state.sequenceNum, stmts);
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
          sessionId, messageId, act.file_path, act.action, sequenceNum, act.tool_use_id,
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
    for (const err of detectErrors(block, 0)) {
      const blockId = toolUseBlockIds.get(block.tool_use_id) ?? null;
      stmts.insertError.run([sessionId, messageId, blockId, err.error_type, err.summary, sequenceNum] as ErrorInsertParams);
    }
  }

  for (const retry of detectRetryPatterns(blocks)) {
    const params: ErrorInsertParams = [
      sessionId, messageId, null, "retry",
      `${retry.tool_name} called ${retry.count} times${retry.file_path !== null ? ` on ${retry.file_path}` : ""}`,
      sequenceNum,
    ];
    stmts.insertError.run(params);
  }
}

function buildAssistantMessageParams(
  rec: AssistantRecord,
  sessionId: number,
  state: BatchState,
  contentText: string,
  contentJson: string
): MessageInsertParams {
  const usage = rec.message.usage;
  return [
    sessionId, rec.message.id, rec.uuid, rec.parentUuid ?? null,
    "assistant", "assistant", state.sequenceNum, rec.timestamp,
    contentText, contentJson, rec.message.model ?? null,
    rec.isSidechain === true ? 1 : 0, rec.cwd ?? null, rec.gitBranch ?? null,
    usage?.input_tokens ?? null, usage?.output_tokens ?? null,
    usage?.cache_read_input_tokens ?? null, usage?.cache_creation_input_tokens ?? null,
  ];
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

  state.sequenceNum++;
  const params = buildAssistantMessageParams(rec, sessionId, state, contentText, contentJson);
  const messageId = insertMessageRow(params, contentText, stmts);

  const toolUseBlockIds = insertAssistantBlocksAndActivity(
    messageId, blocks, sessionId, state.sequenceNum, stmts
  );

  insertAssistantErrors(messageId, blocks, sessionId, state.sequenceNum, toolUseBlockIds, stmts);
  state.processedCount++;
}
