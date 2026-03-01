import React from "react";

interface TimeGapDividerProps {
  gapMs: number;
}

function formatGapLabel(ms: number): string {
  const seconds = Math.round(ms / 1000);
  const minutes = Math.round(ms / 60_000);
  const hours = Math.round(ms / 3_600_000);

  if (ms < 120_000) return `${seconds}s pause`;
  if (ms < 600_000) return `${minutes} min gap`;
  if (ms < 3_600_000) return `${minutes} min gap`;
  return `${hours} ${hours === 1 ? "hour" : "hours"} later`;
}

function getGapClass(ms: number): "short" | "medium" | "long" | "very-long" {
  if (ms < 120_000) return "short";
  if (ms < 600_000) return "medium";
  if (ms < 3_600_000) return "long";
  return "very-long";
}

export function TimeGapDivider({ gapMs }: TimeGapDividerProps): React.ReactElement {
  const tier = getGapClass(gapMs);
  const label = formatGapLabel(gapMs);

  const isVeryLong = tier === "very-long";
  const isLong = tier === "long";
  const isMedium = tier === "medium";

  const labelColor = isVeryLong
    ? "var(--text-primary)"
    : isMedium || isLong
    ? "var(--text-secondary)"
    : "var(--text-muted)";

  const fontSize = isVeryLong ? "var(--text-sm)" : "var(--text-xs)";
  const fontWeight = isVeryLong ? 500 : 400;
  const fontFamily = isVeryLong ? "var(--font-display)" : "var(--font-body)";
  const paddingV = isVeryLong ? "12px" : "4px";

  const lineStyle: React.CSSProperties = {
    flex: 1,
    height: 0,
    borderTop: isVeryLong
      ? "2px solid var(--text-muted)"
      : isLong
      ? "1px dashed var(--text-muted)"
      : isMedium
      ? "1px solid var(--border-default)"
      : "1px solid var(--border-subtle)",
  };

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "8px",
        padding: `${paddingV} 16px`,
        color: labelColor,
        fontSize,
        fontWeight,
        fontFamily,
        lineHeight: 1.0,
      }}
    >
      <div style={lineStyle} />
      <span style={{ whiteSpace: "nowrap" }}>{label}</span>
      <div style={lineStyle} />
    </div>
  );
}
