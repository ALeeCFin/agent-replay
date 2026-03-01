import React from "react";
import { Allotment } from "allotment";
import "allotment/dist/style.css";
import { ConversationView } from "../conversation/ConversationView.js";
import { useLayoutStore } from "../../stores/layout-store.js";

export function PaneManager(): React.ReactElement {
  const selectedSessionId = useLayoutStore((s) => s.selectedSessionId);

  return (
    <div style={{ flex: 1, height: "100%", overflow: "hidden" }}>
      <Allotment defaultSizes={[100]}>
        <Allotment.Pane minSize={300}>
          <div
            style={{
              height: "100%",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
              background: "var(--bg-primary)",
            }}
          >
            {selectedSessionId !== null ? (
              <ConversationView sessionId={selectedSessionId} />
            ) : (
              <EmptyState />
            )}
          </div>
        </Allotment.Pane>
      </Allotment>
    </div>
  );
}

function EmptyState(): React.ReactElement {
  return (
    <div
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        color: "var(--text-muted)",
        gap: "8px",
      }}
    >
      <div
        style={{
          fontFamily: "var(--font-display)",
          fontSize: "var(--text-lg)",
          fontWeight: 600,
          color: "var(--text-secondary)",
        }}
      >
        Claude Replay
      </div>
      <div style={{ fontSize: "var(--text-sm)" }}>
        Select a session from the sidebar to begin
      </div>
    </div>
  );
}
