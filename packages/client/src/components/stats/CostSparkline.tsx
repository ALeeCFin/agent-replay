import React, { useMemo } from "react";
import type { PerMessageCost } from "@claude-replay/shared";

interface CostSparklineProps {
  data: PerMessageCost[];
  onJumpToMessage: (messageId: number) => void;
  width?: number;
  height?: number;
}

function buildPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return "";
  const [first, ...rest] = points;
  return [`M ${first.x} ${first.y}`, ...rest.map((p) => `L ${p.x} ${p.y}`)].join(" ");
}

function buildFillPath(points: Array<{ x: number; y: number }>, svgH: number): string {
  if (points.length === 0) return "";
  const line = buildPath(points);
  const last = points[points.length - 1];
  const first = points[0];
  return `${line} L ${last.x} ${svgH} L ${first.x} ${svgH} Z`;
}

export function CostSparkline({
  data,
  onJumpToMessage,
  width = 300,
  height = 48,
}: CostSparklineProps): React.ReactElement {
  const points = useMemo(() => {
    if (data.length === 0) return [];
    const maxCost = Math.max(...data.map((d) => d.estimatedCostUsd), 0.000001);
    return data.map((d, i) => ({
      x: data.length === 1 ? width / 2 : (i / (data.length - 1)) * width,
      y: height - (d.estimatedCostUsd / maxCost) * (height - 8) - 4,
      messageId: d.messageId,
      cost: d.estimatedCostUsd,
    }));
  }, [data, width, height]);

  const maxCostIdx = useMemo(() => {
    if (data.length === 0) return -1;
    let maxIdx = 0;
    for (let i = 1; i < data.length; i++) {
      if (data[i].estimatedCostUsd > data[maxIdx].estimatedCostUsd) maxIdx = i;
    }
    return maxIdx;
  }, [data]);

  if (points.length === 0) {
    return (
      <div style={{ width, height, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <span style={{ color: "var(--text-muted)", fontSize: "var(--text-xs)" }}>No data</span>
      </div>
    );
  }

  const linePath = buildPath(points);
  const fillPath = buildFillPath(points, height);

  return (
    <svg
      width={width}
      height={height}
      style={{ display: "block", cursor: "crosshair" }}
      role="img"
      aria-label="Cost per message sparkline"
    >
      <path d={fillPath} className="sparkline-fill" style={{ fill: "var(--accent-primary)", opacity: 0.08 }} />
      <path d={linePath} className="sparkline-line" style={{ stroke: "var(--accent-primary)", strokeWidth: 1.5, fill: "none" }} />
      {points.map((pt, i) => (
        <circle
          key={pt.messageId}
          cx={pt.x}
          cy={pt.y}
          r={i === maxCostIdx ? 3 : 2}
          style={{
            fill: i === maxCostIdx ? "var(--color-warning)" : "var(--accent-primary)",
            cursor: "pointer",
          }}
          onClick={() => onJumpToMessage(pt.messageId)}
        >
          <title>{`$${pt.cost.toFixed(4)}`}</title>
        </circle>
      ))}
    </svg>
  );
}
