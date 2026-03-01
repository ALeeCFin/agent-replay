import React, { useState } from "react";
import ReactDiffViewer, { DiffMethod } from "react-diff-viewer-continued";

const DIFF_STYLES = {
  variables: {
    dark: {
      diffViewerBackground: "#0f1116",
      diffViewerColor: "#d4d7de",
      addedBackground: "#1a2e1a",
      addedColor: "#d4d7de",
      removedBackground: "#2e1a1a",
      removedColor: "#d4d7de",
      wordAddedBackground: "#2a4a2a",
      wordRemovedBackground: "#4a2a2a",
      addedGutterBackground: "#2a4a2a",
      removedGutterBackground: "#4a2a2a",
      gutterBackground: "#12151a",
      gutterBackgroundDark: "#0c0e12",
      highlightBackground: "#1e222b",
      highlightGutterBackground: "#1c2029",
      codeFoldGutterBackground: "#12151a",
      codeFoldBackground: "#12151a",
      emptyLineBackground: "#0f1116",
      gutterColor: "#505461",
      addedGutterColor: "#3fbc73",
      removedGutterColor: "#d94452",
      codeFoldContentColor: "#505461",
      diffViewerTitleBackground: "#12151a",
      diffViewerTitleColor: "#8b8f9a",
      diffViewerTitleBorderColor: "#282d38",
    },
  },
};

function detectLanguage(filePath: string): string {
  const ext = filePath.split(".").pop()?.toLowerCase() ?? "";
  const langMap: Record<string, string> = {
    ts: "typescript", tsx: "typescript", js: "javascript", jsx: "javascript",
    py: "python", rb: "ruby", go: "go", rs: "rust", java: "java",
    c: "c", cpp: "cpp", cs: "csharp", php: "php", sh: "bash",
    json: "json", yaml: "yaml", yml: "yaml", md: "markdown",
    html: "html", css: "css", sql: "sql", toml: "toml",
  };
  return langMap[ext] ?? "text";
}

interface InlineDiffViewProps {
  toolName: "Edit" | "Write";
  toolInputJson: string;
}

export function InlineDiffView({ toolName, toolInputJson }: InlineDiffViewProps): React.ReactElement {
  const [splitView, setSplitView] = useState(true);

  let oldString = "";
  let newString = "";
  let filePath = "";

  try {
    const input = JSON.parse(toolInputJson) as Record<string, unknown>;
    filePath = String(input["file_path"] ?? input["path"] ?? "");
    if (toolName === "Edit") {
      oldString = String(input["old_string"] ?? "");
      newString = String(input["new_string"] ?? "");
    } else {
      oldString = "";
      newString = String(input["content"] ?? input["new_content"] ?? "");
    }
  } catch {
    return <div style={{ color: "var(--color-error)", fontSize: "var(--text-sm)" }}>Failed to parse diff input</div>;
  }

  const language = detectLanguage(filePath);

  return (
    <div style={{ border: "1px solid var(--border-default)", borderRadius: "2px", overflow: "hidden" }}>
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "4px 10px",
        background: "var(--bg-secondary)",
        borderBottom: "1px solid var(--border-default)",
      }}>
        <span style={{ fontFamily: "var(--font-mono)", fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>
          {filePath || "diff"} ({language})
        </span>
        <button
          onClick={() => setSplitView((v) => !v)}
          style={{
            background: "transparent",
            border: "1px solid var(--border-default)",
            borderRadius: "2px",
            padding: "2px 8px",
            fontSize: "var(--text-xs)",
            fontFamily: "var(--font-mono)",
            color: "var(--text-secondary)",
            cursor: "pointer",
          }}
        >
          {splitView ? "Unified" : "Split"}
        </button>
      </div>
      <div style={{ fontSize: "var(--text-sm)", fontFamily: "var(--font-mono)", overflowX: "auto" }}>
        <ReactDiffViewer
          oldValue={oldString}
          newValue={newString}
          splitView={splitView}
          compareMethod={DiffMethod.WORDS}
          useDarkTheme
          styles={DIFF_STYLES}
          leftTitle={toolName === "Edit" ? "Before" : undefined}
          rightTitle={toolName === "Edit" ? "After" : "New file"}
          hideLineNumbers={false}
        />
      </div>
    </div>
  );
}
