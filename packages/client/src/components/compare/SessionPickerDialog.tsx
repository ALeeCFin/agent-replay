/**
 * SessionPickerDialog — modal to pick the second session for comparison.
 * Lists all projects and their sessions. Clicking one confirms the pick.
 */
import React, { useState, useCallback } from "react";
import { useProjects, useProjectSessions } from "../../api/hooks.js";
import type { SessionRecord } from "@claude-replay/shared";

interface SessionPickerDialogProps {
  excludeSessionId: number;
  onSelect: (sessionId: number) => void;
  onClose: () => void;
}

export function SessionPickerDialog({
  excludeSessionId,
  onSelect,
  onClose,
}: SessionPickerDialogProps): React.ReactElement {
  const [filter, setFilter] = useState("");
  const [expandedProject, setExpandedProject] = useState<number | null>(null);
  const { data: projects } = useProjects();

  const handleBackdropClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) onClose();
    },
    [onClose]
  );

  return (
    <div
      onClick={handleBackdropClick}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.6)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
      }}
    >
      <div
        style={{
          background: "var(--bg-elevated)",
          border: "1px solid var(--border-default)",
          borderRadius: "var(--modal-border-radius)",
          padding: "20px 24px",
          minWidth: "420px",
          maxWidth: "560px",
          maxHeight: "80vh",
          display: "flex",
          flexDirection: "column",
          boxShadow: "var(--shadow-3)",
        }}
      >
        <DialogHeader onClose={onClose} />
        <input
          autoFocus
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter sessions..."
          style={{
            background: "var(--bg-primary)",
            border: "1px solid var(--border-default)",
            borderRadius: "2px",
            padding: "6px 10px",
            color: "var(--text-primary)",
            fontFamily: "var(--font-body)",
            fontSize: "var(--text-sm)",
            outline: "none",
            marginBottom: "12px",
          }}
        />
        <div style={{ overflowY: "auto", flex: 1 }}>
          {projects?.map((project) => (
            <ProjectGroup
              key={project.id}
              projectId={project.id}
              displayName={project.display_name}
              expanded={expandedProject === project.id}
              onToggle={() => setExpandedProject(expandedProject === project.id ? null : project.id)}
              filter={filter}
              excludeSessionId={excludeSessionId}
              onSelect={onSelect}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function DialogHeader({ onClose }: { onClose: () => void }): React.ReactElement {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
      <h2 style={{ fontFamily: "var(--font-display)", fontSize: "var(--text-lg)", fontWeight: 600, color: "var(--text-primary)", margin: 0 }}>
        Compare with...
      </h2>
      <button
        onClick={onClose}
        style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: "var(--text-lg)", lineHeight: 1 }}
        aria-label="Close"
      >
        ×
      </button>
    </div>
  );
}

interface ProjectGroupProps {
  projectId: number;
  displayName: string;
  expanded: boolean;
  onToggle: () => void;
  filter: string;
  excludeSessionId: number;
  onSelect: (id: number) => void;
}

function ProjectGroup({ projectId, displayName, expanded, onToggle, filter, excludeSessionId, onSelect }: ProjectGroupProps): React.ReactElement {
  const { data: sessionsData } = useProjectSessions(expanded ? projectId : null);

  const sessions = sessionsData?.items.filter(
    (s) =>
      s.id !== excludeSessionId &&
      (!filter ||
        s.summary?.toLowerCase().includes(filter.toLowerCase()) ||
        s.first_prompt?.toLowerCase().includes(filter.toLowerCase()))
  ) ?? [];

  return (
    <div>
      <button
        onClick={onToggle}
        style={{
          width: "100%",
          textAlign: "left",
          background: "none",
          border: "none",
          cursor: "pointer",
          padding: "6px 0",
          display: "flex",
          alignItems: "center",
          gap: "6px",
        }}
      >
        <span style={{ color: "var(--text-muted)", fontSize: "10px" }}>{expanded ? "▼" : "▶"}</span>
        <span style={{ fontFamily: "var(--font-display)", fontSize: "var(--text-xs)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--text-secondary)" }}>
          {displayName}
        </span>
      </button>
      {expanded && sessions.map((s) => (
        <PickerSessionRow key={s.id} session={s} onSelect={onSelect} />
      ))}
    </div>
  );
}

function PickerSessionRow({ session, onSelect }: { session: SessionRecord; onSelect: (id: number) => void }): React.ReactElement {
  const label = session.summary ?? session.first_prompt ?? "Untitled session";
  const date = new Date(session.modified_at).toLocaleDateString();

  return (
    <button
      onClick={() => onSelect(session.id)}
      style={{
        width: "100%",
        textAlign: "left",
        background: "none",
        border: "none",
        borderLeft: "2px solid transparent",
        cursor: "pointer",
        padding: "5px 12px 5px 20px",
        transition: "background var(--duration-fast)",
      }}
      onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "var(--bg-surface)"; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "none"; }}
    >
      <div style={{ fontFamily: "var(--font-body)", fontSize: "var(--text-sm)", color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {label}
      </div>
      <div style={{ fontFamily: "var(--font-body)", fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>
        {date} · {session.message_count} msgs
      </div>
    </button>
  );
}
