/**
 * SessionCompare — top-level comparison view.
 * Renders CompareStatsBar + SyncedScrollView (two ConversationViews side by side).
 * Activated when layout-store.compareMode is true.
 */
import React from "react";
import { useLayoutStore } from "../../stores/layout-store.js";
import { CompareStatsBar } from "./CompareStatsBar.js";
import { SyncedScrollView } from "./SyncedScrollView.js";

export function SessionCompare(): React.ReactElement {
  const compareSessionIds = useLayoutStore((s) => s.compareSessionIds);
  const exitCompareMode = useLayoutStore((s) => s.exitCompareMode);

  if (!compareSessionIds) {
    return <ComparePlaceholder />;
  }

  const [sessionIdA, sessionIdB] = compareSessionIds;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      <CompareToolbar onExit={exitCompareMode} />
      <CompareStatsBar sessionIdA={sessionIdA} sessionIdB={sessionIdB} />
      <div style={{ flex: 1, overflow: "hidden" }}>
        <SyncedScrollView sessionIdA={sessionIdA} sessionIdB={sessionIdB} />
      </div>
    </div>
  );
}

function CompareToolbar({ onExit }: { onExit: () => void }): React.ReactElement {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 16px",
        height: "var(--toolbar-height)",
        background: "var(--bg-secondary)",
        borderBottom: "1px solid var(--border-default)",
        flexShrink: 0,
      }}
    >
      <span
        style={{
          fontFamily: "var(--font-display)",
          fontSize: "var(--text-xs)",
          fontWeight: 600,
          textTransform: "uppercase",
          letterSpacing: "0.06em",
          color: "var(--text-secondary)",
        }}
      >
        Session Comparison
      </span>
      <button
        onClick={onExit}
        style={{
          background: "transparent",
          border: "1px solid var(--border-default)",
          borderRadius: "2px",
          color: "var(--text-muted)",
          cursor: "pointer",
          fontFamily: "var(--font-mono)",
          fontSize: "var(--text-xs)",
          padding: "2px 8px",
          transition: "color var(--duration-fast), border-color var(--duration-fast)",
        }}
        onMouseEnter={(e) => {
          const el = e.currentTarget;
          el.style.color = "var(--color-error)";
          el.style.borderColor = "var(--color-error)";
        }}
        onMouseLeave={(e) => {
          const el = e.currentTarget;
          el.style.color = "var(--text-muted)";
          el.style.borderColor = "var(--border-default)";
        }}
      >
        Exit Compare
      </button>
    </div>
  );
}

function ComparePlaceholder(): React.ReactElement {
  return (
    <div
      style={{
        flex: 1,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "var(--text-muted)",
        fontFamily: "var(--font-body)",
        fontSize: "var(--text-sm)",
      }}
    >
      No sessions selected for comparison.
    </div>
  );
}
