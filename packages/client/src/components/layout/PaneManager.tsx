import React, { useEffect } from "react";
import { Allotment } from "allotment";
import "allotment/dist/style.css";
import { ConversationView } from "../conversation/ConversationView.js";
import { TerminalPane } from "../terminal/TerminalPane.js";
import { useLayoutStore } from "../../stores/layout-store.js";
import { useTextSelection } from "../../hooks/useTextSelection.js";
import { useSession, useProjects } from "../../api/hooks.js";

function useProjectPath(sessionId: number | null): string {
  const { data: session } = useSession(sessionId);
  const { data: projects } = useProjects();

  if (!session || !projects) return "/";

  const project = projects.find((p) => p.id === session.project_id);
  return project?.original_path ?? "/";
}

export function PaneManager(): React.ReactElement {
  const selectedSessionId = useLayoutStore((s) => s.selectedSessionId);
  const projectPath = useProjectPath(selectedSessionId);

  // Track text selection globally so Ctrl+Shift+A can capture it
  useTextSelection();

  return (
    <div style={{ flex: 1, height: "100%", overflow: "hidden" }}>
      <Allotment defaultSizes={[60, 40]}>
        <Allotment.Pane minSize={280}>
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
        <Allotment.Pane minSize={240}>
          <div
            style={{
              height: "100%",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
              borderLeft: "1px solid var(--border-default)",
            }}
          >
            <TerminalPane projectPath={projectPath} />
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
      <div
        style={{
          marginTop: "8px",
          fontSize: "var(--text-xs)",
          color: "var(--text-muted)",
          fontFamily: "var(--font-mono)",
        }}
      >
        Select text +{" "}
        <kbd
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: "var(--text-xs)",
            background: "var(--bg-primary)",
            border: "1px solid var(--border-default)",
            borderBottom: "2px solid var(--border-default)",
            borderRadius: "3px",
            padding: "2px 6px",
            color: "var(--text-primary)",
          }}
        >
          Ctrl+Shift+A
        </kbd>{" "}
        to send to terminal
      </div>
    </div>
  );
}
