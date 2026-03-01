/**
 * Streaming JSONL parser — reads a JSONL file line-by-line and yields
 * typed JsonlRecord objects, skipping progress and file-history-snapshot records.
 */
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import type { JsonlRecord } from "@claude-replay/shared";

/**
 * Async generator that parses a JSONL file line by line.
 * - Skips blank lines
 * - Skips records with type="progress" or type="file-history-snapshot"
 * - Handles malformed JSON gracefully (logs warning, continues)
 * - Handles 100MB+ files without loading the whole file into memory
 */
export async function* parseJsonlFile(filePath: string): AsyncGenerator<JsonlRecord> {
  const stream = createReadStream(filePath, { encoding: "utf-8" });
  const rl = createInterface({ input: stream, crlfDelay: Infinity });

  let lineNum = 0;

  for await (const line of rl) {
    lineNum++;
    const trimmed = line.trim();

    if (trimmed.length === 0) {
      continue;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      console.warn(`[jsonl-parser] Malformed JSON at line ${lineNum} in ${filePath} — skipping`);
      continue;
    }

    if (typeof parsed !== "object" || parsed === null || !("type" in parsed)) {
      console.warn(`[jsonl-parser] Record at line ${lineNum} missing "type" field — skipping`);
      continue;
    }

    const record = parsed as { type: unknown } & Record<string, unknown>;

    // Skip records we don't care about
    if (record.type === "progress" || record.type === "file-history-snapshot") {
      continue;
    }

    // Only yield known record types
    if (
      record.type === "summary" ||
      record.type === "user" ||
      record.type === "assistant"
    ) {
      yield record as unknown as JsonlRecord;
    } else {
      // Unknown type — skip silently
      console.warn(`[jsonl-parser] Unknown record type "${String(record.type)}" at line ${lineNum} — skipping`);
    }
  }
}
