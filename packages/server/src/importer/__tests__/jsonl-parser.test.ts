import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { writeFileSync, mkdtempSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { parseJsonlFile } from "../jsonl-parser.js";

let testDir: string;

beforeEach(() => {
  testDir = mkdtempSync(join(tmpdir(), "claude-replay-jsonl-test-"));
});

afterEach(() => {
  if (existsSync(testDir)) {
    rmSync(testDir, { recursive: true, force: true });
  }
});

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const SUMMARY_RECORD = JSON.stringify({
  type: "summary",
  uuid: "sum-uuid-1",
  timestamp: "2024-01-01T00:00:00.000Z",
  summary: "Test session summary",
});

const USER_RECORD = JSON.stringify({
  type: "user",
  uuid: "user-uuid-1",
  parentUuid: null,
  timestamp: "2024-01-01T00:01:00.000Z",
  sessionId: "sess-001",
  message: {
    role: "user",
    content: "Hello, Claude!",
  },
});

const ASSISTANT_RECORD = JSON.stringify({
  type: "assistant",
  uuid: "asst-uuid-1",
  parentUuid: "user-uuid-1",
  timestamp: "2024-01-01T00:01:05.000Z",
  sessionId: "sess-001",
  message: {
    id: "msg-api-001",
    role: "assistant",
    content: [{ type: "text", text: "Hello! How can I help?" }],
    model: "claude-sonnet-4-20250514",
    usage: { input_tokens: 10, output_tokens: 8 },
  },
});

const PROGRESS_RECORD = JSON.stringify({
  type: "progress",
  uuid: "progress-uuid-1",
  timestamp: "2024-01-01T00:01:03.000Z",
  data: "streaming...",
});

const FILE_HISTORY_RECORD = JSON.stringify({
  type: "file-history-snapshot",
  uuid: "fhs-uuid-1",
  timestamp: "2024-01-01T00:02:00.000Z",
  files: [],
});

// ─── Tests ─────────────────────────────────────────────────────────────────────

describe("parseJsonlFile", () => {
  it("yields summary, user, and assistant records", async () => {
    const filePath = join(testDir, "test.jsonl");
    writeFileSync(filePath, [SUMMARY_RECORD, USER_RECORD, ASSISTANT_RECORD].join("\n") + "\n");

    const records = [];
    for await (const record of parseJsonlFile(filePath)) {
      records.push(record);
    }

    expect(records.length).toBe(3);
    expect(records[0]?.type).toBe("summary");
    expect(records[1]?.type).toBe("user");
    expect(records[2]?.type).toBe("assistant");
  });

  it("skips progress records", async () => {
    const filePath = join(testDir, "test.jsonl");
    writeFileSync(filePath, [USER_RECORD, PROGRESS_RECORD, ASSISTANT_RECORD].join("\n") + "\n");

    const records = [];
    for await (const record of parseJsonlFile(filePath)) {
      records.push(record);
    }

    expect(records.length).toBe(2);
    expect(records.every((r) => r.type !== "progress")).toBe(true);
  });

  it("skips file-history-snapshot records", async () => {
    const filePath = join(testDir, "test.jsonl");
    writeFileSync(filePath, [USER_RECORD, FILE_HISTORY_RECORD, ASSISTANT_RECORD].join("\n") + "\n");

    const records = [];
    for await (const record of parseJsonlFile(filePath)) {
      records.push(record);
    }

    expect(records.length).toBe(2);
    expect(records.every((r) => r.type !== "file-history-snapshot")).toBe(true);
  });

  it("handles malformed JSON lines gracefully without throwing", async () => {
    const filePath = join(testDir, "test.jsonl");
    writeFileSync(filePath, [USER_RECORD, "{invalid json{{", ASSISTANT_RECORD].join("\n") + "\n");

    const records = [];
    // Should not throw — collect records directly
    let threw = false;
    try {
      for await (const record of parseJsonlFile(filePath)) {
        records.push(record);
      }
    } catch {
      threw = true;
    }

    expect(threw).toBe(false);
    // Should still yield the 2 valid records (user + assistant), skipping the malformed line
    expect(records.length).toBe(2);
  });

  it("skips blank lines", async () => {
    const filePath = join(testDir, "test.jsonl");
    writeFileSync(filePath, "\n" + USER_RECORD + "\n\n" + ASSISTANT_RECORD + "\n");

    const records = [];
    for await (const record of parseJsonlFile(filePath)) {
      records.push(record);
    }

    expect(records.length).toBe(2);
  });

  it("handles empty file gracefully", async () => {
    const filePath = join(testDir, "empty.jsonl");
    writeFileSync(filePath, "");

    const records = [];
    for await (const record of parseJsonlFile(filePath)) {
      records.push(record);
    }

    expect(records.length).toBe(0);
  });

  it("yields typed user record with correct fields", async () => {
    const filePath = join(testDir, "test.jsonl");
    writeFileSync(filePath, USER_RECORD + "\n");

    const records = [];
    for await (const record of parseJsonlFile(filePath)) {
      records.push(record);
    }

    expect(records.length).toBe(1);
    const record = records[0];
    expect(record?.type).toBe("user");
    if (record?.type === "user") {
      expect(record.uuid).toBe("user-uuid-1");
      expect(record.message.role).toBe("user");
      expect(record.message.content).toBe("Hello, Claude!");
    }
  });

  it("yields typed assistant record with message.id and content blocks", async () => {
    const filePath = join(testDir, "test.jsonl");
    writeFileSync(filePath, ASSISTANT_RECORD + "\n");

    const records = [];
    for await (const record of parseJsonlFile(filePath)) {
      records.push(record);
    }

    expect(records.length).toBe(1);
    const record = records[0];
    expect(record?.type).toBe("assistant");
    if (record?.type === "assistant") {
      expect(record.message.id).toBe("msg-api-001");
      expect(record.message.content.length).toBe(1);
      expect(record.message.content[0]?.type).toBe("text");
    }
  });

  it("handles large files with many records", async () => {
    const filePath = join(testDir, "large.jsonl");
    const lines: string[] = [];
    for (let i = 0; i < 500; i++) {
      lines.push(JSON.stringify({
        type: i % 2 === 0 ? "user" : "assistant",
        uuid: `uuid-${i}`,
        parentUuid: null,
        timestamp: new Date().toISOString(),
        sessionId: "sess-large",
        message: i % 2 === 0
          ? { role: "user", content: `Message ${i}` }
          : { id: `api-${i}`, role: "assistant", content: [{ type: "text", text: `Response ${i}` }] },
      }));
    }
    writeFileSync(filePath, lines.join("\n") + "\n");

    let count = 0;
    for await (const _record of parseJsonlFile(filePath)) {
      count++;
    }

    expect(count).toBe(500);
  });
});
