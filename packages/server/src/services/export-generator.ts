/**
 * Export generators: Markdown and HTML from session conversation data.
 * generateMarkdown is decomposed into small, focused functions.
 */
import type { MessageForExport, ContentBlockForExport } from "./export-queries.js";

// ─── User message rendering ────────────────────────────────────────────────────

function renderUserBlocks(
  blocks: ContentBlockForExport[],
  excludeSet: Set<string>,
  lines: string[]
): void {
  for (const block of blocks) {
    if (block.block_type === "text" && !excludeSet.has("text")) {
      lines.push(block.text_content ?? "", "");
    } else if (block.block_type === "tool_result" && !excludeSet.has("tool_result")) {
      lines.push("> *Tool Result:*", "");
      lines.push("```", block.tool_result_content ?? "", "```", "");
    }
  }
}

function renderUserFallback(contentJson: string | null, lines: string[]): void {
  try {
    const content = JSON.parse(contentJson ?? "null");
    if (typeof content === "string") {
      lines.push(`> ${content}`, "");
    }
  } catch {
    // ignore parse errors
  }
}

function renderUserMessage(
  msg: MessageForExport,
  blocks: ContentBlockForExport[],
  excludeSet: Set<string>,
  includeMetadata: boolean,
  lines: string[]
): void {
  lines.push("---", "", "**User:**", "");
  if (blocks.length > 0) {
    renderUserBlocks(blocks, excludeSet, lines);
  } else {
    renderUserFallback(msg.content_json, lines);
  }
  if (includeMetadata) {
    lines.push(`*${new Date(msg.timestamp).toLocaleString()}*`, "");
  }
}

// ─── Assistant message rendering ──────────────────────────────────────────────

function renderAssistantBlocks(
  blocks: ContentBlockForExport[],
  excludeSet: Set<string>,
  lines: string[]
): void {
  for (const block of blocks) {
    if (block.block_type === "thinking" && !excludeSet.has("thinking")) {
      lines.push("*[Thinking...]*", "");
      lines.push("```", block.thinking_text ?? "", "```", "");
    } else if (block.block_type === "text" && !excludeSet.has("text")) {
      lines.push(block.text_content ?? "", "");
    } else if (block.block_type === "tool_use" && !excludeSet.has("tool_use")) {
      lines.push(`**Tool: ${block.tool_name ?? "unknown"}**`, "");
      if (block.tool_input_json !== null) {
        lines.push("```json", block.tool_input_json, "```", "");
      }
    } else if (block.block_type === "tool_result" && !excludeSet.has("tool_result")) {
      lines.push("*Tool Result:*", "");
      lines.push("```", block.tool_result_content ?? "", "```", "");
    }
  }
}

function renderAssistantTokenMetadata(msg: MessageForExport, lines: string[]): void {
  const tokenInfo: string[] = [];
  if (msg.input_tokens !== null) tokenInfo.push(`in: ${msg.input_tokens}`);
  if (msg.output_tokens !== null) tokenInfo.push(`out: ${msg.output_tokens}`);
  if (tokenInfo.length > 0) {
    lines.push(`*Tokens: ${tokenInfo.join(", ")}*`, "");
  }
  lines.push(`*${new Date(msg.timestamp).toLocaleString()}*`, "");
}

function renderAssistantMessage(
  msg: MessageForExport,
  blocks: ContentBlockForExport[],
  excludeSet: Set<string>,
  includeMetadata: boolean,
  lines: string[]
): void {
  lines.push("---", "", "**Assistant:**", "");
  if (includeMetadata && msg.model !== null) {
    lines.push(`*Model: ${msg.model}*`, "");
  }
  renderAssistantBlocks(blocks, excludeSet, lines);
  if (includeMetadata) {
    renderAssistantTokenMetadata(msg, lines);
  }
}

// ─── Public generators ────────────────────────────────────────────────────────

export function generateMarkdown(
  messages: MessageForExport[],
  blocksByMessage: Map<number, ContentBlockForExport[]>,
  excludeSet: Set<string>,
  includeMetadata: boolean,
  title: string
): string {
  const lines: string[] = [`# ${title}`, ""];

  for (const msg of messages) {
    const blocks = blocksByMessage.get(msg.id) ?? [];
    if (msg.type === "user") {
      renderUserMessage(msg, blocks, excludeSet, includeMetadata, lines);
    } else if (msg.type === "assistant") {
      renderAssistantMessage(msg, blocks, excludeSet, includeMetadata, lines);
    }
  }

  return lines.join("\n");
}

function escapeHtmlAttr(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

function escapeHtmlContent(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function generateHtml(
  messages: MessageForExport[],
  blocksByMessage: Map<number, ContentBlockForExport[]>,
  excludeSet: Set<string>,
  includeMetadata: boolean,
  title: string
): string {
  const md = generateMarkdown(messages, blocksByMessage, excludeSet, includeMetadata, title);
  const escaped = escapeHtmlContent(md);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtmlAttr(title)}</title>
<style>
  body { font-family: 'IBM Plex Sans', sans-serif; max-width: 900px; margin: 40px auto; padding: 0 20px; background: #0c0e12; color: #d4d7de; line-height: 1.65; }
  h1 { color: #fff; border-bottom: 1px solid #282d38; padding-bottom: 12px; }
  pre { background: #0f1116; border: 1px solid #282d38; padding: 12px; border-radius: 2px; overflow-x: auto; font-family: 'JetBrains Mono', monospace; font-size: 13px; }
  code { font-family: 'JetBrains Mono', monospace; font-size: 13px; }
  blockquote { border-left: 3px solid #4a90d9; margin: 0; padding: 8px 16px; background: #181b22; }
  hr { border: none; border-top: 1px solid #282d38; margin: 16px 0; }
  strong { color: #fff; }
  em { color: #8b8f9a; }
</style>
</head>
<body>
<pre style="white-space:pre-wrap;background:transparent;border:none;padding:0;font-family:inherit;font-size:inherit">${escaped}</pre>
</body>
</html>`;
}
