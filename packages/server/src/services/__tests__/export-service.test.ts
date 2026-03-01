/**
 * Tests for export-generator.ts (markdown and HTML generation).
 */
import { describe, it, expect } from "vitest";
import { generateMarkdown, generateHtml } from "../export-generator.js";
import type { MessageForExport, ContentBlockForExport } from "../export-queries.js";

function makeMsg(overrides: Partial<MessageForExport>): MessageForExport {
  return {
    id: 1,
    type: "user",
    sequence_num: 1,
    timestamp: "2024-01-01T12:00:00Z",
    content_json: null,
    model: null,
    input_tokens: null,
    output_tokens: null,
    ...overrides,
  };
}

function makeBlock(overrides: Partial<ContentBlockForExport>): ContentBlockForExport {
  return {
    message_id: 1,
    block_type: "text",
    text_content: "Some text",
    thinking_text: null,
    tool_name: null,
    tool_input_json: null,
    tool_result_content: null,
    is_error: 0,
    ...overrides,
  };
}

describe("generateMarkdown", () => {
  it("includes session title as H1", () => {
    const md = generateMarkdown([], new Map(), new Set(), false, "My Session");
    expect(md).toContain("# My Session");
  });

  it("renders user message header", () => {
    const msg = makeMsg({ id: 1, type: "user" });
    const blocks = new Map([[1, [makeBlock({ text_content: "Hello there" })]]]);
    const md = generateMarkdown([msg], blocks, new Set(), false, "Session");
    expect(md).toContain("**User:**");
    expect(md).toContain("Hello there");
  });

  it("renders assistant message header", () => {
    const msg = makeMsg({ id: 2, type: "assistant" });
    const blocks = new Map([[2, [makeBlock({ text_content: "Hi there" })]]]);
    const md = generateMarkdown([msg], blocks, new Set(), false, "Session");
    expect(md).toContain("**Assistant:**");
    expect(md).toContain("Hi there");
  });

  it("excludes thinking blocks when in excludeSet", () => {
    const msg = makeMsg({ id: 1, type: "assistant" });
    const blocks = new Map([[1, [
      makeBlock({ block_type: "thinking", thinking_text: "Secret thoughts" }),
    ]]]);
    const md = generateMarkdown([msg], blocks, new Set(["thinking"]), false, "Sess");
    expect(md).not.toContain("Secret thoughts");
  });

  it("includes thinking blocks when not excluded", () => {
    const msg = makeMsg({ id: 1, type: "assistant" });
    const blocks = new Map([[1, [
      makeBlock({ block_type: "thinking", thinking_text: "Deep thoughts" }),
    ]]]);
    const md = generateMarkdown([msg], blocks, new Set(), false, "Sess");
    expect(md).toContain("Deep thoughts");
  });

  it("excludes tool_use blocks when in excludeSet", () => {
    const msg = makeMsg({ id: 1, type: "assistant" });
    const blocks = new Map([[1, [
      makeBlock({ block_type: "tool_use", tool_name: "Bash", tool_input_json: '{"command":"ls"}' }),
    ]]]);
    const md = generateMarkdown([msg], blocks, new Set(["tool_use"]), false, "Sess");
    expect(md).not.toContain("Bash");
  });

  it("includes tool_use blocks when not excluded", () => {
    const msg = makeMsg({ id: 1, type: "assistant" });
    const blocks = new Map([[1, [
      makeBlock({ block_type: "tool_use", tool_name: "Bash", tool_input_json: '{"command":"ls"}' }),
    ]]]);
    const md = generateMarkdown([msg], blocks, new Set(), false, "Sess");
    expect(md).toContain("Bash");
  });

  it("includes metadata (model, timestamp) when includeMetadata=true", () => {
    const msg = makeMsg({ id: 1, type: "assistant", model: "claude-sonnet-4-20250514" });
    const md = generateMarkdown([msg], new Map([[1, []]]), new Set(), true, "Sess");
    expect(md).toContain("claude-sonnet-4-20250514");
  });

  it("omits metadata when includeMetadata=false", () => {
    const msg = makeMsg({ id: 1, type: "assistant", model: "claude-sonnet-4-20250514" });
    const md = generateMarkdown([msg], new Map([[1, []]]), new Set(), false, "Sess");
    expect(md).not.toContain("claude-sonnet-4-20250514");
  });

  it("renders hr separators between messages", () => {
    const msgs = [
      makeMsg({ id: 1, type: "user" }),
      makeMsg({ id: 2, type: "assistant" }),
    ];
    const blocks = new Map([[1, [] as ContentBlockForExport[]], [2, [] as ContentBlockForExport[]]]);
    const md = generateMarkdown(msgs, blocks, new Set(), false, "Sess");
    expect(md).toContain("---");
  });

  it("renders tool_result blocks for user messages", () => {
    const msg = makeMsg({ id: 1, type: "user" });
    const blocks = new Map([[1, [
      makeBlock({ block_type: "tool_result", tool_result_content: "File content here" }),
    ]]]);
    const md = generateMarkdown([msg], blocks, new Set(), false, "Sess");
    expect(md).toContain("File content here");
  });

  it("excludes tool_result blocks when in excludeSet", () => {
    const msg = makeMsg({ id: 1, type: "assistant" });
    const blocks = new Map([[1, [
      makeBlock({ block_type: "tool_result", tool_result_content: "Hidden result" }),
    ]]]);
    const md = generateMarkdown([msg], blocks, new Set(["tool_result"]), false, "Sess");
    expect(md).not.toContain("Hidden result");
  });
});

describe("generateHtml", () => {
  it("returns valid HTML with doctype", () => {
    const html = generateHtml([], new Map(), new Set(), false, "My Export");
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("<html");
    expect(html).toContain("</html>");
  });

  it("includes session title in <title> tag", () => {
    const html = generateHtml([], new Map(), new Set(), false, "Test Export");
    expect(html).toContain("<title>Test Export</title>");
  });

  it("includes message content in body", () => {
    const msg = makeMsg({ id: 1, type: "user" });
    const blocks = new Map([[1, [makeBlock({ text_content: "Unique text content 12345" })]]]);
    const html = generateHtml([msg], blocks, new Set(), false, "Sess");
    expect(html).toContain("Unique text content 12345");
  });

  it("contains embedded CSS", () => {
    const html = generateHtml([], new Map(), new Set(), false, "Sess");
    expect(html).toContain("<style>");
    expect(html).toContain("font-family");
  });

  it("applies exclusion filters same as markdown", () => {
    const msg = makeMsg({ id: 1, type: "assistant" });
    const blocks = new Map([[1, [
      makeBlock({ block_type: "thinking", thinking_text: "Hidden thinking" }),
    ]]]);
    const html = generateHtml([msg], blocks, new Set(["thinking"]), false, "Sess");
    expect(html).not.toContain("Hidden thinking");
  });
});
