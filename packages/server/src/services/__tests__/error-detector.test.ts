import { describe, it, expect } from "vitest";
import { detectErrors, detectRetryPatterns } from "../error-detector.js";
import type { ContentBlock } from "@claude-replay/shared";

// ─── detectErrors tests ───────────────────────────────────────────────────────

describe("detectErrors", () => {
  it("returns empty array for non-tool_result blocks", () => {
    const block: ContentBlock = { type: "text", text: "Hello" };
    expect(detectErrors(block, 0)).toEqual([]);
  });

  it("detects explicit is_error=true on tool_result", () => {
    const block: ContentBlock = {
      type: "tool_result",
      tool_use_id: "tu-1",
      content: "Permission denied: /etc/passwd",
      is_error: true,
    };
    const errors = detectErrors(block, 0);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]?.error_type).toBe("tool_error");
  });

  it("detects 'ENOENT' pattern in bash output", () => {
    const block: ContentBlock = {
      type: "tool_result",
      tool_use_id: "tu-1",
      content: "Error: ENOENT: no such file or directory, open 'missing.ts'",
      is_error: false,
    };
    const errors = detectErrors(block, 0, "Bash");
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]?.error_type).toBe("bash_nonzero");
  });

  it("detects 'Permission denied' pattern in bash output", () => {
    const block: ContentBlock = {
      type: "tool_result",
      tool_use_id: "tu-1",
      content: "bash: /usr/local/bin/script.sh: Permission denied",
      is_error: false,
    };
    const errors = detectErrors(block, 0, "Bash");
    expect(errors.length).toBeGreaterThan(0);
  });

  it("detects 'command not found' pattern in bash output", () => {
    const block: ContentBlock = {
      type: "tool_result",
      tool_use_id: "tu-1",
      content: "node: command not found",
      is_error: false,
    };
    const errors = detectErrors(block, 0, "Bash");
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]?.error_type).toBe("bash_nonzero");
  });

  it("detects 'Error:' pattern in bash output", () => {
    const block: ContentBlock = {
      type: "tool_result",
      tool_use_id: "tu-1",
      content: "Error: Cannot find module './missing'",
      is_error: false,
    };
    const errors = detectErrors(block, 0, "Bash");
    expect(errors.length).toBeGreaterThan(0);
  });

  it("does not detect bash errors for non-bash tools", () => {
    const block: ContentBlock = {
      type: "tool_result",
      tool_use_id: "tu-1",
      content: "Error: ENOENT: no such file",
      is_error: false,
    };
    // Tool name is "Read", not "Bash"
    const errors = detectErrors(block, 0, "Read");
    expect(errors.length).toBe(0);
  });

  it("detects permission denial in content", () => {
    const block: ContentBlock = {
      type: "tool_result",
      tool_use_id: "tu-1",
      content: "Access denied: you don't have permission to read this file",
      is_error: false,
    };
    const errors = detectErrors(block, 0);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]?.error_type).toBe("permission_denied");
  });

  it("returns correct block_index", () => {
    const block: ContentBlock = {
      type: "tool_result",
      tool_use_id: "tu-5",
      content: "some content",
      is_error: true,
    };
    const errors = detectErrors(block, 5);
    expect(errors[0]?.block_index).toBe(5);
  });

  it("handles array content in tool_result", () => {
    const block: ContentBlock = {
      type: "tool_result",
      tool_use_id: "tu-1",
      content: [{ type: "text", text: "ENOENT: no such file" }],
      is_error: false,
    };
    const errors = detectErrors(block, 0, "Bash");
    expect(errors.length).toBeGreaterThan(0);
  });

  it("returns empty for successful tool_result", () => {
    const block: ContentBlock = {
      type: "tool_result",
      tool_use_id: "tu-1",
      content: "File read successfully.\nContent: hello world",
      is_error: false,
    };
    const errors = detectErrors(block, 0, "Bash");
    expect(errors).toEqual([]);
  });
});

// ─── detectRetryPatterns tests ────────────────────────────────────────────────

describe("detectRetryPatterns", () => {
  it("returns empty array when no retries", () => {
    const blocks: ContentBlock[] = [
      { type: "tool_use", id: "t1", name: "Read", input: { file_path: "a.ts" } },
      { type: "tool_use", id: "t2", name: "Edit", input: { file_path: "a.ts" } },
      { type: "tool_use", id: "t3", name: "Bash", input: { command: "ls" } },
    ];
    expect(detectRetryPatterns(blocks)).toEqual([]);
  });

  it("detects 3 consecutive same tool+file as retry", () => {
    const blocks: ContentBlock[] = [
      { type: "tool_use", id: "t1", name: "Bash", input: { command: "ls file.ts" } },
      { type: "tool_use", id: "t2", name: "Bash", input: { command: "ls file.ts" } },
      { type: "tool_use", id: "t3", name: "Bash", input: { command: "ls file.ts" } },
    ];
    const retries = detectRetryPatterns(blocks);
    expect(retries.length).toBe(1);
    expect(retries[0]?.tool_name).toBe("Bash");
    expect(retries[0]?.count).toBe(3);
  });

  it("detects 4 consecutive retries with count=4", () => {
    const blocks: ContentBlock[] = [
      { type: "tool_use", id: "t1", name: "Read", input: { file_path: "src/app.ts" } },
      { type: "tool_use", id: "t2", name: "Read", input: { file_path: "src/app.ts" } },
      { type: "tool_use", id: "t3", name: "Read", input: { file_path: "src/app.ts" } },
      { type: "tool_use", id: "t4", name: "Read", input: { file_path: "src/app.ts" } },
    ];
    const retries = detectRetryPatterns(blocks);
    expect(retries.length).toBe(1);
    expect(retries[0]?.count).toBe(4);
  });

  it("does not flag run of exactly 2 as retry", () => {
    const blocks: ContentBlock[] = [
      { type: "tool_use", id: "t1", name: "Edit", input: { file_path: "a.ts" } },
      { type: "tool_use", id: "t2", name: "Edit", input: { file_path: "a.ts" } },
    ];
    expect(detectRetryPatterns(blocks)).toEqual([]);
  });

  it("treats different file_paths as separate runs", () => {
    const blocks: ContentBlock[] = [
      { type: "tool_use", id: "t1", name: "Read", input: { file_path: "a.ts" } },
      { type: "tool_use", id: "t2", name: "Read", input: { file_path: "a.ts" } },
      { type: "tool_use", id: "t3", name: "Read", input: { file_path: "b.ts" } }, // different file breaks the run
      { type: "tool_use", id: "t4", name: "Read", input: { file_path: "b.ts" } },
    ];
    // No run of 3+, so no retries
    expect(detectRetryPatterns(blocks)).toEqual([]);
  });

  it("ignores non-tool_use blocks", () => {
    const blocks: ContentBlock[] = [
      { type: "tool_use", id: "t1", name: "Bash", input: { command: "npm test" } },
      { type: "text", text: "some output" }, // non-tool_use — should be skipped
      { type: "tool_use", id: "t2", name: "Bash", input: { command: "npm test" } },
      { type: "tool_use", id: "t3", name: "Bash", input: { command: "npm test" } },
    ];
    // The text block is ignored, so the Bash calls are not truly consecutive
    // Tool calls run at indices 0, 2, 3 — the tool-only scan sees 3 consecutive Bash
    const retries = detectRetryPatterns(blocks);
    // detectRetryPatterns only scans tool_use blocks, so 3 Bash calls are consecutive in that view
    expect(retries.length).toBe(1);
  });
});
