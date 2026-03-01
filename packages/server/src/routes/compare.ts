/**
 * GET /api/compare?sessionA=:id&sessionB=:id — side-by-side metadata comparison.
 */
import { Router, type IRouter } from "express";
import { getDb } from "../db/connection.js";
import { calculateCost } from "@claude-replay/shared";
import type { CompareResponse, SessionComparisonSide } from "@claude-replay/shared";

export const compareRouter: IRouter = Router();

interface SessionForCompare {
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

function computeSessionStats(sessionId: number) {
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
    .prepare<[number], { count: number }>(
      "SELECT COUNT(*) as count FROM messages WHERE session_id = ?"
    )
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

compareRouter.get("/compare", (req, res) => {
  const db = getDb();
  const sessionAId = Number(req.query["sessionA"]);
  const sessionBId = Number(req.query["sessionB"]);

  if (isNaN(sessionAId) || isNaN(sessionBId)) {
    res.status(400).json({ error: "Bad Request", message: "sessionA and sessionB query params are required", statusCode: 400 });
    return;
  }

  const rowA = db
    .prepare<[number], SessionForCompare>("SELECT * FROM sessions WHERE id = ?")
    .get(sessionAId);

  const rowB = db
    .prepare<[number], SessionForCompare>("SELECT * FROM sessions WHERE id = ?")
    .get(sessionBId);

  if (rowA === undefined || rowB === undefined) {
    res.status(404).json({ error: "Not Found", message: "One or both sessions not found", statusCode: 404 });
    return;
  }

  const statsA = computeSessionStats(sessionAId);
  const statsB = computeSessionStats(sessionBId);

  const toRecord = (r: SessionForCompare) => ({
    id: r.id,
    project_id: r.project_id,
    session_uuid: r.session_uuid,
    jsonl_path: r.jsonl_path,
    summary: r.summary,
    first_prompt: r.first_prompt,
    message_count: r.message_count,
    git_branch: r.git_branch,
    created_at: r.created_at,
    modified_at: r.modified_at,
    import_status: r.import_status as "pending" | "importing" | "complete" | "error",
    import_error: r.import_error,
    file_size_bytes: r.file_size_bytes,
    imported_at: r.imported_at,
  });

  const response: CompareResponse = {
    sessionA: {
      session: toRecord(rowA),
      stats: statsA,
    } satisfies SessionComparisonSide,
    sessionB: {
      session: toRecord(rowB),
      stats: statsB,
    } satisfies SessionComparisonSide,
  };

  res.json(response);
});
