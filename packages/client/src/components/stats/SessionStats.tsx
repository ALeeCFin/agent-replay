import React from "react";
import { useLayoutStore } from "../../stores/layout-store.js";
import { CostDashboard } from "./CostDashboard.js";

interface SessionStatsProps {
  sessionId: number;
  onJumpToMessage: (messageId: number) => void;
}

export function SessionStats({ sessionId, onJumpToMessage }: SessionStatsProps): React.ReactElement {
  const costDashboardOpen = useLayoutStore((s) => s.costDashboardOpen);
  const toggleCostDashboard = useLayoutStore((s) => s.toggleCostDashboard);

  return (
    <div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 16px",
          height: "28px",
          background: "var(--bg-secondary)",
          borderBottom: costDashboardOpen ? "none" : "1px solid var(--border-default)",
          cursor: "pointer",
          userSelect: "none",
        }}
        onClick={toggleCostDashboard}
        role="button"
        aria-expanded={costDashboardOpen}
        aria-label="Toggle cost dashboard"
      >
        <span
          style={{
            font: "500 var(--text-xs) var(--font-body)",
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            color: "var(--text-muted)",
          }}
        >
          Cost & Tokens
        </span>
        <span
          style={{
            font: "500 var(--text-xs) var(--font-mono)",
            color: "var(--text-muted)",
            transition: "transform var(--duration-fast) ease",
            display: "inline-block",
            transform: costDashboardOpen ? "rotate(90deg)" : "rotate(0deg)",
          }}
        >
          &rsaquo;
        </span>
      </div>
      {costDashboardOpen && (
        <CostDashboard sessionId={sessionId} onJumpToMessage={onJumpToMessage} />
      )}
    </div>
  );
}
