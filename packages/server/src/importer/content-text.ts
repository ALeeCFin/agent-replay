/**
 * Extracts plain-text from content blocks for FTS indexing.
 */
import type { ContentBlock } from "@claude-replay/shared";
import { isTextBlock } from "@claude-replay/shared";

export function extractContentText(blocks: ContentBlock[]): string {
  const parts: string[] = [];
  for (const block of blocks) {
    if (block.type === "text") {
      parts.push(block.text);
    } else if (block.type === "thinking") {
      parts.push(block.thinking);
    } else if (block.type === "tool_result") {
      if (typeof block.content === "string") {
        parts.push(block.content);
      } else {
        for (const sub of block.content) {
          if (isTextBlock(sub)) {
            parts.push(sub.text);
          }
        }
      }
    }
  }
  return parts.join("\n").trim();
}
