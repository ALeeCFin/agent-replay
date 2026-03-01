import React, { useState, useEffect } from "react";
import { ContentTag } from "./ContentTag.js";
import { CodeBlock } from "./CodeBlock.js";
import { InlineDiffView } from "../diff/InlineDiffView.js";
import { useLayoutStore } from "../../stores/layout-store.js";
import type { ContentBlockRecord } from "@claude-replay/shared";

interface ToolUseBlockProps {
  block: ContentBlockRecord;
  resultBlock?: ContentBlockRecord;
  searchTerm?: string;
}

const DIFF_TOOLS = new Set(["Edit", "Write"]);

export function ToolUseBlock({ block, resultBlock, searchTerm }: ToolUseBlockProps): React.ReactElement {
  const expandAll = useLayoutStore((s) => s.expandAllToolBlocks);
  const [expanded, setExpanded] = useState(false);
  const toolName = block.tool_name ?? "Tool";
  const isDiffTool = DIFF_TOOLS.has(toolName);

  // Sync with expand-all state
  useEffect(() => {
    setExpanded(expandAll);
  }, [expandAll]);

  // Auto-expand if search match inside
  useEffect(() => {
    if (!searchTerm || !block.tool_input_json) return;
    if (block.tool_input_json.toLowerCase().includes(searchTerm.toLowerCase())) {
      setExpanded(true);
    }
  }, [searchTerm, block.tool_input_json]);

  let inputObj: Record<string, unknown> = {};
  if (block.tool_input_json) {
    try {
      inputObj = JSON.parse(block.tool_input_json) as Record<string, unknown>;
    } catch { /* ignore */ }
  }

  const briefSummary = getBriefSummary(toolName, inputObj);

  return (
    <div
      style={{
        background: "#1a1408",
        border: "1px solid var(--border-subtle)",
        borderLeft: "3px solid var(--color-tool)",
        borderRadius: "var(--card-border-radius)",
        margin: "4px 0",
        overflow: "hidden",
      }}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={() => setExpanded((v) => !v)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setExpanded((v) => !v); }}
        data-testid="tool-use-toggle"
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          width: "100%",
          padding: "8px 12px",
          cursor: "pointer",
        }}
      >
        <ContentTag type="tool_use" label={toolName} />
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
          {briefSummary}
        </span>
        {resultBlock?.is_error === 1 && (
          <span style={{ color: "var(--color-error)", fontSize: "var(--text-xs)" }}>ERROR</span>
        )}
        <span style={{ color: "var(--text-muted)", fontSize: "10px" }}>
          {expanded ? "▲" : "▼"}
        </span>
      </div>

      {expanded && (
        <div style={{ padding: "0 12px 12px" }} data-testid="tool-use-expanded">
          {isDiffTool && block.tool_input_json ? (
            <InlineDiffView
              toolName={toolName as "Edit" | "Write"}
              toolInputJson={block.tool_input_json}
            />
          ) : (
            <div style={{ marginBottom: "8px" }}>
              <div style={{
                fontSize: "var(--text-xs)",
                color: "var(--text-muted)",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                marginBottom: "4px",
                fontFamily: "var(--font-body)",
              }}>
                Input
              </div>
              <CodeBlock code={JSON.stringify(inputObj, null, 2)} language="json" />
            </div>
          )}

          {resultBlock && (
            <div style={{ marginTop: "8px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px" }}>
                <ContentTag type="tool_result" />
                {resultBlock.is_error === 1 && (
                  <span style={{ fontSize: "var(--text-xs)", color: "var(--color-error)", fontFamily: "var(--font-body)" }}>
                    Error
                  </span>
                )}
              </div>
              <div
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: "var(--text-sm)",
                  color: resultBlock.is_error === 1 ? "var(--color-error)" : "var(--text-secondary)",
                  background: "var(--color-code-bg)",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: "2px",
                  padding: "8px 12px",
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                  maxHeight: "300px",
                  overflowY: "auto",
                  lineHeight: 1.5,
                }}
              >
                {resultBlock.tool_result_content ?? "(empty result)"}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function getBriefSummary(toolName: string, input: Record<string, unknown>): string {
  const filePath = input["file_path"] ?? input["path"] ?? input["pattern"];
  const cmd = input["command"] ?? input["query"];
  if (filePath) return String(filePath);
  if (cmd) {
    const s = String(cmd);
    return s.slice(0, 60) + (s.length > 60 ? "..." : "");
  }
  return toolName;
}
