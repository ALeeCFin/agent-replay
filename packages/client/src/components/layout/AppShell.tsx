import React from "react";
import { Sidebar } from "./Sidebar.js";
import { PaneManager } from "./PaneManager.js";
import { useLayoutStore } from "../../stores/layout-store.js";

export function AppShell(): React.ReactElement {
  const sidebarOpen = useLayoutStore((s) => s.sidebarOpen);

  return (
    <div
      style={{
        display: "flex",
        height: "100vh",
        overflow: "hidden",
        background: "var(--bg-primary)",
        color: "var(--text-primary)",
        fontFamily: "var(--font-body)",
      }}
    >
      {sidebarOpen && (
        <div
          style={{
            width: "var(--sidebar-width)",
            minWidth: "var(--sidebar-min-width)",
            maxWidth: "var(--sidebar-max-width)",
            flexShrink: 0,
            borderRight: "1px solid var(--border-default)",
            background: "var(--bg-secondary)",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          <Sidebar />
        </div>
      )}
      <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>
        <PaneManager />
      </div>
    </div>
  );
}
