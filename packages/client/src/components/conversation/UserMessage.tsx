import React, { useState } from "react";
import { ContentTag } from "./ContentTag.js";
import { MarkdownRenderer } from "./MarkdownRenderer.js";
import { useContentFilters } from "../../hooks/useContentFilters.js";
import type { MessageRecord, ContentBlockRecord } from "@claude-replay/shared";

interface UserMessageProps {
  message: MessageRecord;
  searchTerm?: string;
}

export function UserMessage({ message, searchTerm: _searchTerm }: UserMessageProps): React.ReactElement {
  const { isVisible } = useContentFilters();
  const contentText = message.content_text ?? "";

  const toolResults = message.content_blocks.filter(
    (b) => b.block_type === "tool_result"
  );
  const showResults = isVisible("tool_result") && toolResults.length > 0;

  return (
    <div>
      {isVisible("user") && contentText.trim() && (
        <div style={{ display: "flex", alignItems: "flex-start", gap: "8px", marginBottom: "4px" }}>
          <ContentTag type="user" />
          <div
            style={{
              flex: 1,
              fontFamily: "var(--font-body)",
              fontSize: "var(--text-base)",
              lineHeight: 1.65,
              color: "var(--text-primary)",
            }}
          >
            <MarkdownRenderer content={contentText} />
          </div>
        </div>
      )}
      {showResults && toolResults.map((block) => (
        <ToolResultDisplay key={block.id} block={block} />
      ))}
    </div>
  );
}

function ToolResultDisplay({ block }: { block: ContentBlockRecord }): React.ReactElement {
  const [expanded, setExpanded] = useState(false);
  const content = block.tool_result_content ?? "";
  const preview = content.slice(0, 120) + (content.length > 120 ? "..." : "");

  return (
    <div
      style={{
        background: "var(--bg-elevated)",
        border: "1px solid var(--border-subtle)",
        borderLeft: "3px solid var(--color-tool-result)",
        borderRadius: "var(--card-border-radius)",
        margin: "4px 0",
      }}
    >
      <button
        onClick={() => setExpanded((v) => !v)}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          width: "100%",
          padding: "6px 12px",
          background: "none",
          border: "none",
          cursor: "pointer",
          textAlign: "left",
        }}
      >
        <ContentTag type="tool_result" />
        <span
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: "var(--text-xs)",
            color: "var(--text-muted)",
            flex: 1,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {expanded ? "Result" : preview}
        </span>
        {block.is_error === 1 && (
          <span style={{ color: "var(--color-error)", fontSize: "var(--text-xs)" }}>ERROR</span>
        )}
        <span style={{ color: "var(--text-muted)", fontSize: "10px" }}>
          {expanded ? "▲" : "▼"}
        </span>
      </button>
      {expanded && (
        <div
          style={{
            padding: "0 12px 10px",
            fontFamily: "var(--font-mono)",
            fontSize: "var(--text-sm)",
            color: block.is_error === 1 ? "var(--color-error)" : "var(--text-secondary)",
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
            maxHeight: "400px",
            overflowY: "auto",
            lineHeight: 1.5,
          }}
        >
          {content || "(empty)"}
        </div>
      )}
    </div>
  );
}
