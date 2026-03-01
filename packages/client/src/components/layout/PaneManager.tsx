import React, { useCallback } from "react";
import { Allotment } from "allotment";
import "allotment/dist/style.css";
import { ConversationView } from "../conversation/ConversationView.js";
import { TerminalPane } from "../terminal/TerminalPane.js";
import { SessionCompare } from "../compare/SessionCompare.js";
import { useLayoutStore } from "../../stores/layout-store.js";
import { useTextSelection } from "../../hooks/useTextSelection.js";
import { useSession, useProjects } from "../../api/hooks.js";
import type { ExtraPaneConfig } from "../../stores/layout-store.js";

function useProjectPath(sessionId: number | null): string {
  const { data: session } = useSession(sessionId);
  const { data: projects } = useProjects();

  if (!session || !projects) return "/";
  const project = projects.find((p) => p.id === session.project_id);
  return project?.original_path ?? "/";
}

export function PaneManager(): React.ReactElement {
  const selectedSessionId = useLayoutStore((s) => s.selectedSessionId);
  const compareMode = useLayoutStore((s) => s.compareMode);
  const extraPanes = useLayoutStore((s) => s.extraPanes);
  const addExtraPane = useLayoutStore((s) => s.addExtraPane);
  const removeExtraPane = useLayoutStore((s) => s.removeExtraPane);
  const projectPath = useProjectPath(selectedSessionId);

  useTextSelection();

  const handleAddPane = useCallback(() => {
    const id = `extra-${Date.now()}`;
    addExtraPane({ id, kind: "terminal" });
  }, [addExtraPane]);

  if (compareMode) {
    return (
      <div style={{ flex: 1, height: "100%", overflow: "hidden" }}>
        <SessionCompare />
      </div>
    );
  }

  const allPanes: React.ReactNode[] = [
    <PrimaryPane
      key="primary"
      selectedSessionId={selectedSessionId}
      onAddPane={handleAddPane}
    />,
    <TerminalPaneWrapper key="terminal" projectPath={projectPath} />,
    ...extraPanes.map((pane) => (
      <ExtraPaneWrapper
        key={pane.id}
        pane={pane}
        selectedSessionId={selectedSessionId}
        projectPath={projectPath}
        onClose={() => removeExtraPane(pane.id)}
      />
    )),
  ];

  return (
    <div style={{ flex: 1, height: "100%", overflow: "hidden" }}>
      <Allotment defaultSizes={buildDefaultSizes(extraPanes.length + 2)}>
        {allPanes.map((node, i) => (
          <Allotment.Pane key={i} minSize={240}>
            {node}
          </Allotment.Pane>
        ))}
      </Allotment>
    </div>
  );
}

function buildDefaultSizes(count: number): number[] {
  const primary = 60;
  const terminal = 40;
  if (count <= 2) return [primary, terminal];
  const rest = Array(count - 2).fill(Math.floor((primary + terminal) / count));
  return [primary, terminal, ...rest];
}

function PrimaryPane({
  selectedSessionId,
  onAddPane,
}: {
  selectedSessionId: number | null;
  onAddPane: () => void;
}): React.ReactElement {
  return (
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
        <EmptyState onAddPane={onAddPane} />
      )}
    </div>
  );
}

function TerminalPaneWrapper({ projectPath }: { projectPath: string }): React.ReactElement {
  return (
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
  );
}

interface ExtraPaneWrapperProps {
  pane: ExtraPaneConfig;
  selectedSessionId: number | null;
  projectPath: string;
  onClose: () => void;
}

function ExtraPaneWrapper({ pane, selectedSessionId, projectPath, onClose }: ExtraPaneWrapperProps): React.ReactElement {
  return (
    <div
      style={{
        height: "100%",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        borderLeft: "1px solid var(--border-default)",
      }}
    >
      <ExtraPaneHeader kind={pane.kind} onClose={onClose} />
      {pane.kind === "terminal" ? (
        <TerminalPane projectPath={projectPath} />
      ) : selectedSessionId !== null ? (
        <ConversationView sessionId={selectedSessionId} />
      ) : (
        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", fontSize: "var(--text-sm)" }}>
          Select a session
        </div>
      )}
    </div>
  );
}

function ExtraPaneHeader({ kind, onClose }: { kind: string; onClose: () => void }): React.ReactElement {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 12px",
        height: "28px",
        background: "var(--bg-secondary)",
        borderBottom: "1px solid var(--border-default)",
        flexShrink: 0,
      }}
    >
      <span style={{ fontFamily: "var(--font-mono)", fontSize: "var(--text-xs)", color: "var(--text-muted)", textTransform: "capitalize" }}>
        {kind}
      </span>
      <button
        onClick={onClose}
        style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: "var(--text-base)", lineHeight: 1, padding: "0 2px" }}
        aria-label="Close pane"
      >
        ×
      </button>
    </div>
  );
}

function EmptyState({ onAddPane }: { onAddPane: () => void }): React.ReactElement {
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
      <button
        onClick={onAddPane}
        title="Add extra pane"
        style={{
          marginTop: "12px",
          background: "var(--bg-elevated)",
          border: "1px solid var(--border-default)",
          borderRadius: "2px",
          color: "var(--text-secondary)",
          cursor: "pointer",
          fontFamily: "var(--font-mono)",
          fontSize: "var(--text-sm)",
          padding: "4px 12px",
          transition: "border-color var(--duration-fast)",
        }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--accent-primary)"; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--border-default)"; }}
      >
        + Add Pane
      </button>
    </div>
  );
}
