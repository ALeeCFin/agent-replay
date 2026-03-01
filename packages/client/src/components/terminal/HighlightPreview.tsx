import React from "react";
import { useSelectionStore } from "../../stores/selection-store.js";

/**
 * Banner displayed above the terminal showing highlighted conversation text.
 * Visible only when highlightedContent is non-empty.
 */
export function HighlightPreview(): React.ReactElement | null {
  const highlightedContent = useSelectionStore((s) => s.highlightedContent);
  const clearSelection = useSelectionStore((s) => s.clearSelection);

  if (!highlightedContent) return null;

  return (
    <div
      style={{
        background: "var(--bg-elevated)",
        borderBottom: "1px solid var(--color-tool)",
        padding: "8px 12px",
        fontFamily: "var(--font-mono)",
        fontSize: "var(--text-sm)",
        lineHeight: "1.4",
        color: "var(--text-secondary)",
        maxHeight: "80px",
        overflowY: "auto",
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
        gap: "4px",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "8px",
        }}
      >
        <span
          style={{
            fontFamily: "var(--font-display)",
            fontSize: "var(--text-xs)",
            fontWeight: 500,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            color: "var(--color-tool)",
          }}
        >
          Staged Context
        </span>
        <button
          onClick={clearSelection}
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            color: "var(--text-muted)",
            fontFamily: "var(--font-mono)",
            fontSize: "var(--text-xs)",
            padding: "0 4px",
            lineHeight: 1,
          }}
          title="Clear staged context"
          aria-label="Clear staged context"
        >
          Clear
        </button>
      </div>
      <div
        style={{
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
          overflowY: "auto",
          maxHeight: "48px",
        }}
      >
        {highlightedContent}
      </div>
    </div>
  );
}
