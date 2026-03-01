import React, { useState } from "react";
import { useProjects, useProjectSessions } from "../../api/hooks.js";
import { useLayoutStore } from "../../stores/layout-store.js";
import type { ProjectRecord, SessionRecord } from "@claude-replay/shared";

export function Sidebar(): React.ReactElement {
  const [expandedProjects, setExpandedProjects] = useState<Set<number>>(new Set());
  const [filter, setFilter] = useState("");
  const { data: projects, isLoading } = useProjects();

  const toggleProject = (id: number) => {
    setExpandedProjects((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      <SidebarHeader filter={filter} onFilterChange={setFilter} />
      <div style={{ flex: 1, overflowY: "auto" }}>
        {isLoading && <SidebarLoading />}
        {projects?.map((project) => (
          <ProjectNode
            key={project.id}
            project={project}
            expanded={expandedProjects.has(project.id)}
            onToggle={() => toggleProject(project.id)}
            filter={filter}
          />
        ))}
        {projects?.length === 0 && <SidebarEmpty />}
      </div>
    </div>
  );
}

function SidebarHeader({
  filter,
  onFilterChange,
}: {
  filter: string;
  onFilterChange: (v: string) => void;
}): React.ReactElement {
  return (
    <div
      style={{
        padding: "10px 12px 8px",
        borderBottom: "1px solid var(--border-subtle)",
      }}
    >
      <div
        style={{
          fontFamily: "var(--font-display)",
          fontSize: "var(--text-xs)",
          fontWeight: 600,
          textTransform: "uppercase",
          letterSpacing: "0.06em",
          color: "var(--text-secondary)",
          marginBottom: "8px",
        }}
      >
        Projects
      </div>
      <input
        value={filter}
        onChange={(e) => onFilterChange(e.target.value)}
        placeholder="Filter sessions..."
        style={{
          width: "100%",
          background: "var(--bg-elevated)",
          border: "1px solid var(--border-default)",
          borderRadius: "var(--card-border-radius)",
          padding: "4px 8px",
          fontSize: "var(--text-sm)",
          color: "var(--text-primary)",
          fontFamily: "var(--font-body)",
          outline: "none",
        }}
      />
    </div>
  );
}

function ProjectNode({
  project,
  expanded,
  onToggle,
  filter,
}: {
  project: ProjectRecord;
  expanded: boolean;
  onToggle: () => void;
  filter: string;
}): React.ReactElement {
  const { data: sessionsData } = useProjectSessions(expanded ? project.id : null);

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
          padding: "10px 12px 4px",
          display: "flex",
          alignItems: "center",
          gap: "6px",
        }}
      >
        <span style={{ color: "var(--text-muted)", fontSize: "10px" }}>
          {expanded ? "▼" : "▶"}
        </span>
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
          {project.display_name}
        </span>
        <span
          style={{
            marginLeft: "auto",
            fontSize: "var(--text-xs)",
            color: "var(--text-muted)",
          }}
        >
          {project.session_count}
        </span>
      </button>
      {expanded && sessionsData && (
        <div>
          {sessionsData.items
            .filter(
              (s) =>
                !filter ||
                s.summary?.toLowerCase().includes(filter.toLowerCase()) ||
                s.first_prompt?.toLowerCase().includes(filter.toLowerCase())
            )
            .map((session) => (
              <SessionEntry key={session.id} session={session} />
            ))}
        </div>
      )}
    </div>
  );
}

function SessionEntry({ session }: { session: SessionRecord }): React.ReactElement {
  const selectedSessionId = useLayoutStore((s) => s.selectedSessionId);
  const setSelectedSessionId = useLayoutStore((s) => s.setSelectedSessionId);
  const isSelected = selectedSessionId === session.id;

  const displayText = session.summary ?? session.first_prompt ?? "Untitled session";
  const date = new Date(session.modified_at).toLocaleDateString();

  return (
    <button
      onClick={() => setSelectedSessionId(session.id)}
      style={{
        width: "100%",
        textAlign: "left",
        background: isSelected ? "var(--bg-surface)" : "none",
        border: "none",
        borderLeft: `2px solid ${isSelected ? "var(--accent-primary)" : "transparent"}`,
        cursor: "pointer",
        padding: "6px 12px 6px 20px",
        transition: "background var(--duration-fast) var(--ease-default)",
      }}
    >
      <div
        style={{
          fontFamily: "var(--font-body)",
          fontSize: "var(--text-sm)",
          color: "var(--text-primary)",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          lineHeight: 1.4,
        }}
      >
        {displayText}
      </div>
      <div
        style={{
          display: "flex",
          gap: "8px",
          marginTop: "2px",
          fontFamily: "var(--font-body)",
          fontSize: "var(--text-xs)",
          color: "var(--text-muted)",
        }}
      >
        <span>{date}</span>
        {session.git_branch && <span>{session.git_branch}</span>}
        <span style={{ marginLeft: "auto" }}>{session.message_count} msgs</span>
      </div>
    </button>
  );
}

function SidebarLoading(): React.ReactElement {
  return (
    <div style={{ padding: "16px 12px", color: "var(--text-muted)", fontSize: "var(--text-sm)" }}>
      Loading projects...
    </div>
  );
}

function SidebarEmpty(): React.ReactElement {
  return (
    <div style={{ padding: "16px 12px", color: "var(--text-muted)", fontSize: "var(--text-sm)" }}>
      No projects found. Run a scan to discover sessions.
    </div>
  );
}
