import React, { useState } from "react";
import type { DetectedErrorRecord, ErrorType } from "@claude-replay/shared";
import { getErrorTypeIcon } from "../../hooks/useErrorDetection.js";

interface ErrorSummaryProps {
  errors: DetectedErrorRecord[];
  onJumpToMessage: (messageId: number) => void;
}

const ERROR_TYPE_LABELS: Record<ErrorType, string> = {
  tool_error: "Tool Error",
  bash_nonzero: "Non-zero Exit",
  permission_denied: "Permission Denied",
  retry: "Retry",
};

function ErrorListItem({
  error,
  onJumpToMessage,
}: {
  error: DetectedErrorRecord;
  onJumpToMessage: (id: number) => void;
}) {
  return (
    <div
      className="error-list-item"
      onClick={() => onJumpToMessage(error.message_id)}
      style={{
        padding: "4px 0",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        gap: "8px",
        transition: "color var(--duration-fast) ease",
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === "Enter" && onJumpToMessage(error.message_id)}
    >
      <span
        className="error-type-badge"
        style={{
          font: "500 var(--text-xs) var(--font-mono)",
          padding: "1px 4px",
          background: "#2a1515",
          border: "1px solid var(--color-error)",
          borderRadius: "2px",
          color: "var(--color-error)",
          whiteSpace: "nowrap",
        }}
      >
        {ERROR_TYPE_LABELS[error.error_type] ?? error.error_type}
      </span>
      <span style={{ color: "var(--text-secondary)", font: "400 var(--text-xs) var(--font-body)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {error.summary}
      </span>
      <span style={{ marginLeft: "auto", font: "400 var(--text-xs) var(--font-mono)", color: "var(--text-muted)", flexShrink: 0 }}>
        {getErrorTypeIcon(error.error_type)}
      </span>
    </div>
  );
}

export function ErrorSummary({ errors, onJumpToMessage }: ErrorSummaryProps): React.ReactElement | null {
  const [expanded, setExpanded] = useState(false);

  if (errors.length === 0) return null;

  return (
    <div
      className="error-summary"
      style={{
        background: "#1a1215",
        border: "1px solid #3a1a1a",
        borderLeft: "3px solid var(--color-error)",
        padding: expanded ? "8px 12px" : "4px 12px",
      }}
    >
      <div
        style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}
        onClick={() => setExpanded(!expanded)}
        role="button"
        aria-expanded={expanded}
      >
        <span
          className="error-summary-count"
          style={{ font: "600 var(--text-base) var(--font-display)", color: "var(--color-error)" }}
        >
          {errors.length}
        </span>
        <span style={{ font: "400 var(--text-sm) var(--font-body)", color: "var(--text-secondary)" }}>
          error{errors.length !== 1 ? "s" : ""} detected
        </span>
        <span style={{ marginLeft: "auto", font: "500 var(--text-xs) var(--font-mono)", color: "var(--text-muted)" }}>
          {expanded ? "collapse" : "expand"}
        </span>
      </div>

      {expanded && (
        <div style={{ marginTop: "8px", borderTop: "1px solid #3a1a1a", paddingTop: "8px" }}>
          {errors.map((err) => (
            <ErrorListItem key={err.id} error={err} onJumpToMessage={onJumpToMessage} />
          ))}
        </div>
      )}
    </div>
  );
}
