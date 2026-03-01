import React from "react";
import { ThinkingBlock } from "./ThinkingBlock.js";
import { ToolUseBlock } from "./ToolUseBlock.js";
import { MarkdownRenderer } from "./MarkdownRenderer.js";
import { ContentTag } from "./ContentTag.js";
import { useContentFilters } from "../../hooks/useContentFilters.js";
import type { MessageRecord, ContentBlockRecord } from "@claude-replay/shared";

interface AssistantMessageProps {
  message: MessageRecord;
  searchTerm?: string;
}

export function AssistantMessage({ message, searchTerm: _searchTerm }: AssistantMessageProps): React.ReactElement {
  const { isVisible } = useContentFilters();
  const showTokens = isVisible("tokens");

  const blocks = message.content_blocks;
  const toolResultMap = buildToolResultMap(blocks);

  const renderedBlocks = blocks.map((block) => {
    if (block.block_type === "thinking") {
      if (!isVisible("thinking")) return null;
      return <ThinkingBlock key={block.id} block={block} />;
    }
    if (block.block_type === "text") {
      if (!isVisible("text")) return null;
      return (
        <div key={block.id} style={{ display: "flex", gap: "8px", alignItems: "flex-start", margin: "4px 0" }}>
          <ContentTag type="text" />
          <div style={{ flex: 1, fontFamily: "var(--font-body)", fontSize: "var(--text-base)", lineHeight: 1.65 }}>
            <MarkdownRenderer content={block.text_content ?? ""} />
          </div>
        </div>
      );
    }
    if (block.block_type === "tool_use") {
      if (!isVisible("tool_use")) return null;
      const result = block.tool_use_id ? toolResultMap.get(block.tool_use_id) : undefined;
      return <ToolUseBlock key={block.id} block={block} resultBlock={result} />;
    }
    if (block.block_type === "tool_result") {
      return null; // rendered inside ToolUseBlock
    }
    return null;
  });

  return (
    <div>
      {renderedBlocks}
      {showTokens && hasUsage(message) && (
        <TokenFooter message={message} />
      )}
    </div>
  );
}

function buildToolResultMap(
  blocks: ContentBlockRecord[]
): Map<string, ContentBlockRecord> {
  const map = new Map<string, ContentBlockRecord>();
  for (const block of blocks) {
    if (block.block_type === "tool_result" && block.tool_use_id) {
      map.set(block.tool_use_id, block);
    }
  }
  return map;
}

function hasUsage(message: MessageRecord): boolean {
  return (
    message.input_tokens !== null ||
    message.output_tokens !== null
  );
}

function TokenFooter({ message }: { message: MessageRecord }): React.ReactElement {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "12px",
        marginTop: "6px",
        padding: "4px 0",
        borderTop: "1px solid var(--border-subtle)",
      }}
    >
      <ContentTag type="tokens" />
      <span
        style={{
          fontFamily: "var(--font-mono)",
          fontSize: "var(--text-xs)",
          color: "var(--text-muted)",
        }}
      >
        {message.model && <span style={{ marginRight: "8px" }}>{message.model}</span>}
        {message.input_tokens !== null && (
          <span style={{ marginRight: "8px" }}>in: {message.input_tokens.toLocaleString()}</span>
        )}
        {message.output_tokens !== null && (
          <span>out: {message.output_tokens.toLocaleString()}</span>
        )}
        {message.cache_read_tokens !== null && message.cache_read_tokens > 0 && (
          <span style={{ marginLeft: "8px", color: "var(--color-success)" }}>
            cache: {message.cache_read_tokens.toLocaleString()}
          </span>
        )}
      </span>
    </div>
  );
}
