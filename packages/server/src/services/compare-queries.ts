/**
 * Database query functions for session comparison.
 */
import { getDb } from "../db/connection.js";
import { calculateCost } from "@claude-replay/shared";
import type { SessionRecord, SessionStatsResponse } from "@claude-replay/shared";
import { rowToSessionRecord } from "./session-queries.js";

interface SessionRow {
  id: number;
  project_id: number;
  session_uuid: string;
  jsonl_path: string | null;
  summary: string | null;
  first_prompt: string | null;
  message_count: number;
  git_branch: string | null;
  created_at: string;
  modified_at: string;
  import_status: string;
  import_error: string | null;
  file_size_bytes: number | null;
  imported_at: string | null;
}

interface MessageStatsRow {
  model: string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  cache_read_tokens: number | null;
  cache_creation_tokens: number | null;
}

export function getSessionForCompare(sessionId: number): SessionRecord | undefined {
  const db = getDb();
  const row = db
    .prepare<[number], SessionRow>("SELECT * FROM sessions WHERE id = ?")
    .get(sessionId);
  return row !== undefined ? rowToSessionRecord(row) : undefined;
}

export function computeSessionStats(sessionId: number): SessionStatsResponse {
  const db = getDb();

  const rows = db
    .prepare<[number], MessageStatsRow>(
      `SELECT model, input_tokens, output_tokens, cache_read_tokens, cache_creation_tokens
       FROM messages WHERE session_id = ? AND type = 'assistant'`
    )
    .all(sessionId);

  let totalInput = 0;
  let totalOutput = 0;
  let totalCacheRead = 0;
  let totalCacheCreation = 0;
  let totalCost = 0;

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
    totalCost += calculateCost(model, input, output, cacheRead, cacheCreation);
  }

  const cacheDenominator = totalInput + totalCacheRead;
  const cacheHitRate = cacheDenominator > 0 ? (totalCacheRead / cacheDenominator) * 100 : 0;

  const msgCount = db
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
    messageCount: msgCount?.count ?? 0,
    modelBreakdown: [],
  };
}
