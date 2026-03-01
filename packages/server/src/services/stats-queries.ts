/**
 * Database query functions for the stats routes.
 */
import { getDb } from "../db/connection.js";
import { calculateCost } from "@claude-replay/shared";
import type {
  SessionStatsResponse,
  ModelBreakdown,
  PerMessageCostResponse,
  PerMessageCost,
} from "@claude-replay/shared";

interface MessageStatsRow {
  id: number;
  sequence_num: number;
  timestamp: string;
  model: string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  cache_read_tokens: number | null;
  cache_creation_tokens: number | null;
}

interface TokenAccumulator {
  totalInput: number;
  totalOutput: number;
  totalCacheRead: number;
  totalCacheCreation: number;
  totalCost: number;
}

type ModelMap = Map<string, { messageCount: number; inputTokens: number; outputTokens: number; estimatedCost: number }>;

function fetchAssistantStats(sessionId: number): MessageStatsRow[] {
  const db = getDb();
  return db
    .prepare<[number], MessageStatsRow>(
      `SELECT id, sequence_num, timestamp, model,
              input_tokens, output_tokens, cache_read_tokens, cache_creation_tokens
       FROM messages
       WHERE session_id = ? AND type = 'assistant'
       ORDER BY sequence_num ASC`
    )
    .all(sessionId);
}

function accumTokensForRow(
  row: MessageStatsRow,
  acc: TokenAccumulator,
  modelMap: ModelMap
): void {
  const input = row.input_tokens ?? 0;
  const output = row.output_tokens ?? 0;
  const cacheRead = row.cache_read_tokens ?? 0;
  const cacheCreation = row.cache_creation_tokens ?? 0;
  const model = row.model ?? "unknown";

  acc.totalInput += input;
  acc.totalOutput += output;
  acc.totalCacheRead += cacheRead;
  acc.totalCacheCreation += cacheCreation;

  const cost = calculateCost(model, input, output, cacheRead, cacheCreation);
  acc.totalCost += cost;

  const existing = modelMap.get(model);
  if (existing !== undefined) {
    existing.messageCount++;
    existing.inputTokens += input;
    existing.outputTokens += output;
    existing.estimatedCost += cost;
  } else {
    modelMap.set(model, { messageCount: 1, inputTokens: input, outputTokens: output, estimatedCost: cost });
  }
}

function buildTokenAccumulator(): TokenAccumulator {
  return { totalInput: 0, totalOutput: 0, totalCacheRead: 0, totalCacheCreation: 0, totalCost: 0 };
}

function accumAllRows(rows: MessageStatsRow[]): { acc: TokenAccumulator; modelMap: ModelMap } {
  const acc = buildTokenAccumulator();
  const modelMap: ModelMap = new Map();
  for (const row of rows) {
    accumTokensForRow(row, acc, modelMap);
  }
  return { acc, modelMap };
}

function buildModelBreakdown(modelMap: ModelMap): ModelBreakdown[] {
  return Array.from(modelMap.entries()).map(([model, data]) => ({
    model,
    messageCount: data.messageCount,
    inputTokens: data.inputTokens,
    outputTokens: data.outputTokens,
    estimatedCost: data.estimatedCost,
  }));
}

function fetchSessionMessageCount(sessionId: number): number {
  const db = getDb();
  const row = db
    .prepare<[number], { count: number }>("SELECT COUNT(*) as count FROM messages WHERE session_id = ?")
    .get(sessionId);
  return row?.count ?? 0;
}

export function getSessionStats(sessionId: number): SessionStatsResponse {
  const rows = fetchAssistantStats(sessionId);
  const { acc, modelMap } = accumAllRows(rows);

  const cacheDenominator = acc.totalInput + acc.totalCacheRead;
  const cacheHitRate = cacheDenominator > 0 ? (acc.totalCacheRead / cacheDenominator) * 100 : 0;

  return {
    sessionId,
    totalInputTokens: acc.totalInput,
    totalOutputTokens: acc.totalOutput,
    totalCacheReadTokens: acc.totalCacheRead,
    totalCacheCreationTokens: acc.totalCacheCreation,
    estimatedCostUsd: acc.totalCost,
    cacheHitRate,
    messageCount: fetchSessionMessageCount(sessionId),
    modelBreakdown: buildModelBreakdown(modelMap),
  };
}

export function getPerMessageCost(sessionId: number): PerMessageCostResponse {
  const rows = fetchAssistantStats(sessionId);

  return rows.map((row) => {
    const input = row.input_tokens ?? 0;
    const output = row.output_tokens ?? 0;
    const cacheRead = row.cache_read_tokens ?? 0;
    const cacheCreation = row.cache_creation_tokens ?? 0;
    const model = row.model ?? "unknown";
    const cost = calculateCost(model, input, output, cacheRead, cacheCreation);

    return {
      messageId: row.id,
      sequenceNum: row.sequence_num,
      timestamp: row.timestamp,
      inputTokens: input,
      outputTokens: output,
      cacheReadTokens: cacheRead,
      cacheCreationTokens: cacheCreation,
      estimatedCostUsd: cost,
      model: row.model,
    } satisfies PerMessageCost;
  });
}
