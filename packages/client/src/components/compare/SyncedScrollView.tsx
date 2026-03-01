/**
 * SyncedScrollView — wraps two scrollable containers.
 * When synced scrolling is enabled, scrolling one pane proportionally
 * scrolls the other by the same scroll percentage.
 */
import React, { useRef, useCallback, useState } from "react";
import { ConversationView } from "../conversation/ConversationView.js";

interface SyncedScrollViewProps {
  sessionIdA: number;
  sessionIdB: number;
}

export function SyncedScrollView({
  sessionIdA,
  sessionIdB,
}: SyncedScrollViewProps): React.ReactElement {
  const [syncEnabled, setSyncEnabled] = useState(false);
  const refA = useRef<HTMLDivElement>(null);
  const refB = useRef<HTMLDivElement>(null);
  const isSyncing = useRef(false);

  const syncFrom = useCallback((source: HTMLDivElement, target: HTMLDivElement) => {
    if (isSyncing.current) return;
    isSyncing.current = true;
    const maxSource = source.scrollHeight - source.clientHeight;
    const pct = maxSource > 0 ? source.scrollTop / maxSource : 0;
    const maxTarget = target.scrollHeight - target.clientHeight;
    target.scrollTop = pct * maxTarget;
    requestAnimationFrame(() => { isSyncing.current = false; });
  }, []);

  const handleScrollA = useCallback(() => {
    if (!syncEnabled || !refA.current || !refB.current) return;
    syncFrom(refA.current, refB.current);
  }, [syncEnabled, syncFrom]);

  const handleScrollB = useCallback(() => {
    if (!syncEnabled || !refA.current || !refB.current) return;
    syncFrom(refB.current, refA.current);
  }, [syncEnabled, syncFrom]);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      <SyncToggleBar syncEnabled={syncEnabled} onToggle={() => setSyncEnabled((v) => !v)} />
      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
        <ScrollPane ref={refA} onScroll={handleScrollA}>
          <ConversationView sessionId={sessionIdA} />
        </ScrollPane>
        <div style={{ width: "1px", background: "var(--border-default)", flexShrink: 0 }} />
        <ScrollPane ref={refB} onScroll={handleScrollB}>
          <ConversationView sessionId={sessionIdB} />
        </ScrollPane>
      </div>
    </div>
  );
}

interface ScrollPaneProps {
  children: React.ReactNode;
  onScroll: () => void;
}

const ScrollPane = React.forwardRef<HTMLDivElement, ScrollPaneProps>(
  ({ children, onScroll }, ref) => (
    <div
      ref={ref}
      onScroll={onScroll}
      style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column", minWidth: 0 }}
    >
      {children}
    </div>
  )
);
ScrollPane.displayName = "ScrollPane";

interface SyncToggleBarProps {
  syncEnabled: boolean;
  onToggle: () => void;
}

function SyncToggleBar({ syncEnabled, onToggle }: SyncToggleBarProps): React.ReactElement {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        gap: "8px",
        padding: "4px 16px",
        background: "var(--bg-secondary)",
        borderBottom: "1px solid var(--border-default)",
        height: "32px",
        flexShrink: 0,
      }}
    >
      <button
        onClick={onToggle}
        className={syncEnabled ? "compare-sync-toggle compare-sync-toggle-active" : "compare-sync-toggle"}
        style={{
          font: "500 var(--text-xs) var(--font-body)",
          color: syncEnabled ? "#fff" : "var(--text-secondary)",
          padding: "3px 10px",
          border: `1px solid ${syncEnabled ? "var(--accent-primary)" : "var(--border-default)"}`,
          borderRadius: "2px",
          background: syncEnabled ? "var(--accent-primary)" : "transparent",
          cursor: "pointer",
          transition: "background var(--duration-fast), color var(--duration-fast)",
          letterSpacing: "0.04em",
        }}
        aria-pressed={syncEnabled}
      >
        {syncEnabled ? "Synced Scroll ON" : "Synced Scroll OFF"}
      </button>
    </div>
  );
}
