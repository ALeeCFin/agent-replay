import React, { useState } from "react";
import { ContentTag } from "./ContentTag.js";
import type { ContentBlockRecord } from "@claude-replay/shared";

interface ThinkingBlockProps {
  block: ContentBlockRecord;
}

export function ThinkingBlock({ block }: ThinkingBlockProps): React.ReactElement {
  const [expanded, setExpanded] = useState(false);
  const text = block.thinking_text ?? "";
  const preview = text.slice(0, 80) + (text.length > 80 ? "..." : "");

  return (
    <div
      style={{
        background: "#13111d",
        border: "1px solid var(--border-subtle)",
        borderLeft: "3px solid var(--color-thinking)",
        borderRadius: "var(--card-border-radius)",
        margin: "4px 0",
        overflow: "hidden",
        opacity: 0.8,
      }}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={() => setExpanded((v) => !v)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setExpanded((v) => !v); }}
        data-testid="thinking-toggle"
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          width: "100%",
          padding: "8px 12px",
          cursor: "pointer",
        }}
      >
        <ContentTag type="thinking" />
        <span
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: "var(--text-xs)",
            color: "var(--text-muted)",
            fontStyle: "italic",
            flex: 1,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {expanded ? "Thinking..." : preview || "Thinking..."}
        </span>
        <span style={{ color: "var(--text-muted)", fontSize: "10px" }}>
          {expanded ? "▲" : "▼"}
        </span>
      </div>
      {expanded && (
        <div
          style={{
            padding: "0 12px 12px",
            fontFamily: "var(--font-mono)",
            fontSize: "var(--text-sm)",
            lineHeight: 1.5,
            color: "var(--text-secondary)",
            fontStyle: "italic",
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
          }}
        >
          {text}
        </div>
      )}
    </div>
  );
}
