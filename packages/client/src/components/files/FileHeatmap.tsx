import React from "react";
import type { FileAction } from "@claude-replay/shared";

const ACTION_COLORS: Record<FileAction, string> = {
  read: "var(--color-user)",
  edit: "var(--color-tool)",
  write: "var(--color-assistant)",
  bash_ref: "var(--text-muted)",
  glob: "var(--color-thinking)",
  grep: "var(--color-thinking)",
};

interface FileHeatmapProps {
  actions: FileAction[];
  totalMessages: number;
  sequencePositions?: number[];
}

export function FileHeatmap({
  actions,
  totalMessages,
  sequencePositions = [],
}: FileHeatmapProps): React.ReactElement {
  const total = Math.max(totalMessages, 1);

  if (sequencePositions.length === 0) {
    // Fallback: spread evenly across width
    const segmentWidth = 100 / Math.max(actions.length, 1);
    return (
      <div
        className="file-heatmap"
        style={{ height: "3px", borderRadius: "1px", background: "var(--border-subtle)", overflow: "hidden", display: "flex" }}
        aria-hidden="true"
      >
        {actions.map((action, i) => (
          <div
            key={i}
            className="file-heatmap-segment"
            style={{
              width: `${segmentWidth}%`,
              height: "100%",
              background: ACTION_COLORS[action] ?? "var(--text-muted)",
            }}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      className="file-heatmap"
      style={{ height: "3px", borderRadius: "1px", background: "var(--border-subtle)", position: "relative", overflow: "hidden" }}
      aria-hidden="true"
    >
      {sequencePositions.map((seq, i) => {
        const pct = (seq / total) * 100;
        const action = actions[i] ?? "read";
        return (
          <div
            key={i}
            className="file-heatmap-segment"
            style={{
              position: "absolute",
              left: `${pct}%`,
              width: "3px",
              height: "100%",
              background: ACTION_COLORS[action] ?? "var(--text-muted)",
              transform: "translateX(-50%)",
            }}
          />
        );
      })}
    </div>
  );
}
