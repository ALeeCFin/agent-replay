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

export function getSessionStats(sessionId: number): SessionStatsResponse {
  const db = getDb();
  const rows = fetchAssistantStats(sessionId);

  let totalInput = 0;
  let totalOutput = 0;
  let totalCacheRead = 0;
  let totalCacheCreation = 0;
  let totalCost = 0;

  const modelMap = new Map<string, { messageCount: number; inputTokens: number; outputTokens: number; estimatedCost: number }>();

  for (const row of rows) {
    const input = row.input_tokens ?? 0;
    const output = row.output_tokens ?? 0;
    const cacheRead = row.cache_read_tokens ?? 0;
    const cacheCreation = row.cache_creation_tokens ?? 0;
    const model = row.model ?? "unknown";

    totalInput += input;
    totalOutput += output;
    totalCacheRead += cacheRead;
    totalCacheCreation += cacheCreation;

    const cost = calculateCost(model, input, output, cacheRead, cacheCreation);
    totalCost += cost;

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

  const cacheDenominator = totalInput + totalCacheRead;
  const cacheHitRate = cacheDenominator > 0 ? (totalCacheRead / cacheDenominator) * 100 : 0;

  const modelBreakdown: ModelBreakdown[] = Array.from(modelMap.entries()).map(([model, data]) => ({
    model,
    messageCount: data.messageCount,
    inputTokens: data.inputTokens,
    outputTokens: data.outputTokens,
    estimatedCost: data.estimatedCost,
  }));

  const messageCount = db
    .prepare<[number], { count: number }>("SELECT COUNT(*) as count FROM messages WHERE session_id = ?")
    .get(sessionId);

  return {
    sessionId,
    totalInputTokens: totalInput,
    totalOutputTokens: totalOutput,
    totalCacheReadTokens: totalCacheRead,
    totalCacheCreationTokens: totalCacheCreation,
    estimatedCostUsd: totalCost,
    cacheHitRate,
    messageCount: messageCount?.count ?? 0,
    modelBreakdown,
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
