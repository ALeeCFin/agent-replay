/**
 * GET /api/sessions/:id/export — export session as markdown, HTML, or PDF.
 */
import { Router, type IRouter } from "express";
import { getDb } from "../db/connection.js";
// ExportFormat type is used for reference only in this route


export const exportRouter: IRouter = Router();

interface MessageForExport {
  id: number;
  type: string;
  sequence_num: number;
  timestamp: string;
  model: string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  content_json: string | null;
}

interface ContentBlockForExport {
  block_type: string;
  text_content: string | null;
  thinking_text: string | null;
  tool_name: string | null;
  tool_input_json: string | null;
  tool_result_content: string | null;
  is_error: number;
  message_id: number;
}

exportRouter.get("/sessions/:id/export", (req, res) => {
  const db = getDb();
  const sessionId = Number(req.params["id"]);

  if (isNaN(sessionId)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid session id", statusCode: 400 });
    return;
  }

  const format = (req.query["format"] as string | undefined) ?? "md";
  if (!["md", "html", "pdf"].includes(format)) {
    res.status(400).json({ error: "Bad Request", message: "format must be md, html, or pdf", statusCode: 400 });
    return;
  }

  const filtersParam = (req.query["filters"] as string | undefined) ?? "";
  const excludeSet = new Set(filtersParam.split(",").map((s) => s.trim()).filter(Boolean));
  const includeMetadata = req.query["includeMetadata"] === "true";

  // Fetch session info
  const session = db
    .prepare<[number], { summary: string | null; session_uuid: string }>(
      "SELECT summary, session_uuid FROM sessions WHERE id = ?"
    )
    .get(sessionId);

  if (session === undefined) {
    res.status(404).json({ error: "Not Found", message: "Session not found", statusCode: 404 });
    return;
  }

  // Fetch messages
  const messages = db
    .prepare<[number], MessageForExport>(
      `SELECT id, type, sequence_num, timestamp, model, input_tokens, output_tokens, content_json
       FROM messages WHERE session_id = ? ORDER BY sequence_num ASC`
    )
    .all(sessionId);

  // Fetch all blocks for these messages
  const messageIds = messages.map((m) => m.id);
  let blocksByMessage = new Map<number, ContentBlockForExport[]>();

  if (messageIds.length > 0) {
    const placeholders = messageIds.map(() => "?").join(",");
    const blocks = db
      .prepare<number[], ContentBlockForExport>(
        `SELECT block_type, text_content, thinking_text, tool_name, tool_input_json,
                tool_result_content, is_error, message_id
         FROM content_blocks WHERE message_id IN (${placeholders})
         ORDER BY message_id ASC, block_index ASC`
      )
      .all(...messageIds);

    for (const block of blocks) {
      const existing = blocksByMessage.get(block.message_id);
      if (existing !== undefined) {
        existing.push(block);
      } else {
        blocksByMessage.set(block.message_id, [block]);
      }
    }
  }

  const title = session.summary ?? `Session ${session.session_uuid.slice(0, 8)}`;

  if (format === "md") {
    const md = generateMarkdown(messages, blocksByMessage, excludeSet, includeMetadata, title);
    const filename = `${title.replace(/[^a-z0-9]/gi, "-").toLowerCase().slice(0, 50)}.md`;
    res.setHeader("Content-Type", "text/markdown; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(md);
  } else if (format === "html") {
    const html = generateHtml(messages, blocksByMessage, excludeSet, includeMetadata, title);
    const filename = `${title.replace(/[^a-z0-9]/gi, "-").toLowerCase().slice(0, 50)}.html`;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(html);
  } else {
    // PDF — generate HTML then convert (puppeteer optional dependency)
    res.status(501).json({
      error: "Not Implemented",
      message: "PDF export requires puppeteer — use format=html instead",
      statusCode: 501,
    });
  }
});

function generateMarkdown(
  messages: MessageForExport[],
  blocksByMessage: Map<number, ContentBlockForExport[]>,
  excludeSet: Set<string>,
  includeMetadata: boolean,
  title: string
): string {
  const lines: string[] = [];
  lines.push(`# ${title}`, "");

  for (const msg of messages) {
    if (msg.type === "user") {
      lines.push("---", "");
      lines.push("**User:**", "");

      const blocks = blocksByMessage.get(msg.id) ?? [];
      if (blocks.length > 0) {
        for (const block of blocks) {
          if (block.block_type === "text" && !excludeSet.has("text")) {
            lines.push(block.text_content ?? "", "");
          } else if (block.block_type === "tool_result" && !excludeSet.has("tool_result")) {
            lines.push("> *Tool Result:*", "");
            lines.push("```", block.tool_result_content ?? "", "```", "");
          }
        }
      } else {
        // Fallback: try content_json
        try {
          const content = JSON.parse(msg.content_json ?? "null");
          if (typeof content === "string") {
            lines.push(`> ${content}`, "");
          }
        } catch {
          // ignore
        }
      }

      if (includeMetadata) {
        lines.push(`*${new Date(msg.timestamp).toLocaleString()}*`, "");
      }
    } else if (msg.type === "assistant") {
      lines.push("---", "");
      lines.push("**Assistant:**", "");

      if (includeMetadata && msg.model !== null) {
        lines.push(`*Model: ${msg.model}*`, "");
      }

      const blocks = blocksByMessage.get(msg.id) ?? [];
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

      if (includeMetadata) {
        const tokenInfo: string[] = [];
        if (msg.input_tokens !== null) tokenInfo.push(`in: ${msg.input_tokens}`);
        if (msg.output_tokens !== null) tokenInfo.push(`out: ${msg.output_tokens}`);
        if (tokenInfo.length > 0) {
          lines.push(`*Tokens: ${tokenInfo.join(", ")}*`, "");
        }
        lines.push(`*${new Date(msg.timestamp).toLocaleString()}*`, "");
      }
    }
  }

  return lines.join("\n");
}

function generateHtml(
  messages: MessageForExport[],
  blocksByMessage: Map<number, ContentBlockForExport[]>,
  excludeSet: Set<string>,
  includeMetadata: boolean,
  title: string
): string {
  const md = generateMarkdown(messages, blocksByMessage, excludeSet, includeMetadata, title);
  // Escape HTML entities in the markdown content for embedding in HTML
  const escaped = md
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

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

function escapeHtmlAttr(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}
