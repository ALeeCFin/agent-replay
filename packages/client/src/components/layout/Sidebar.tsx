import React, { useState, useCallback, useRef, useEffect } from "react";
import { useProjects, useProjectSessions, useOnDemandImport } from "../../api/hooks.js";
import { useLayoutStore } from "../../stores/layout-store.js";
import { SessionPickerDialog } from "../compare/SessionPickerDialog.js";
import type { ProjectRecord, SessionRecord } from "@claude-replay/shared";

export function Sidebar(): React.ReactElement {
  const [expandedProjects, setExpandedProjects] = useState<Set<number>>(new Set());
  const [filter, setFilter] = useState("");
  const [comparePickerFor, setComparePickerFor] = useState<number | null>(null);
  const { data: projects, isLoading } = useProjects();
  const enterCompareMode = useLayoutStore((s) => s.enterCompareMode);

  const toggleProject = (id: number) => {
    setExpandedProjects((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCompareWith = useCallback((sessionId: number) => {
    setComparePickerFor(sessionId);
  }, []);

  const handlePickerSelect = useCallback((sessionBId: number) => {
    if (comparePickerFor !== null) {
      enterCompareMode(comparePickerFor, sessionBId);
      setComparePickerFor(null);
    }
  }, [comparePickerFor, enterCompareMode]);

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
            onCompareWith={handleCompareWith}
          />
        ))}
        {projects?.length === 0 && <SidebarEmpty />}
      </div>
      {comparePickerFor !== null && (
        <SessionPickerDialog
          excludeSessionId={comparePickerFor}
          onSelect={handlePickerSelect}
          onClose={() => setComparePickerFor(null)}
        />
      )}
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
    <div style={{ padding: "10px 12px 8px", borderBottom: "1px solid var(--border-subtle)" }}>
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
  onCompareWith,
}: {
  project: ProjectRecord;
  expanded: boolean;
  onToggle: () => void;
  filter: string;
  onCompareWith: (sessionId: number) => void;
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
        <span style={{ color: "var(--text-muted)", fontSize: "10px" }}>{expanded ? "▼" : "▶"}</span>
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
        <span style={{ marginLeft: "auto", fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>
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
              <SessionEntry key={session.id} session={session} onCompareWith={onCompareWith} />
            ))}
        </div>
      )}
    </div>
  );
}

interface ContextMenuState {
  x: number;
  y: number;
  sessionId: number;
}

function SessionEntry({
  session,
  onCompareWith,
}: {
  session: SessionRecord;
  onCompareWith: (sessionId: number) => void;
}): React.ReactElement {
  const selectedSessionId = useLayoutStore((s) => s.selectedSessionId);
  const setSelectedSessionId = useLayoutStore((s) => s.setSelectedSessionId);
  const isSelected = selectedSessionId === session.id;
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const isPending = session.import_status === "pending";
  const isImporting = session.import_status === "importing";
  const { mutate: importSession, isPending: isImportPending } = useOnDemandImport();

  const displayText = session.summary ?? session.first_prompt ?? "Untitled session";
  const date = new Date(session.modified_at).toLocaleDateString();
  const loading = isImportPending || isImporting;

  const handleClick = useCallback(() => {
    if (isPending && !isImportPending) {
      importSession(session.session_uuid, {
        onSuccess: () => setSelectedSessionId(session.id),
      });
      return;
    }
    setSelectedSessionId(session.id);
  }, [isPending, isImportPending, importSession, session, setSelectedSessionId]);

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, sessionId: session.id });
  }, [session.id]);

  return (
    <>
      <button
        onClick={handleClick}
        onContextMenu={handleContextMenu}
        style={{
          width: "100%",
          textAlign: "left",
          background: isSelected ? "var(--bg-surface)" : "none",
          border: "none",
          borderLeft: `2px solid ${isSelected ? "var(--accent-primary)" : "transparent"}`,
          cursor: "pointer",
          padding: "6px 12px 6px 20px",
          transition: "background var(--duration-fast) var(--ease-default)",
          opacity: loading ? 0.6 : 1,
        }}
        aria-label={`${displayText}${isPending ? " (unimported)" : ""}`}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          {loading && <LoadingSpinner />}
          <div
            style={{
              fontFamily: "var(--font-body)",
              fontSize: "var(--text-sm)",
              color: "var(--text-primary)",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              lineHeight: 1.4,
              flex: 1,
            }}
          >
            {displayText}
          </div>
          {isPending && !loading && (
            <ImportDot />
          )}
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
      {contextMenu !== null && (
        <SessionContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          sessionId={contextMenu.sessionId}
          onCompareWith={() => {
            onCompareWith(contextMenu.sessionId);
            setContextMenu(null);
          }}
          onClose={() => setContextMenu(null)}
        />
      )}
    </>
  );
}

function LoadingSpinner(): React.ReactElement {
  return (
    <div
      style={{
        width: "10px",
        height: "10px",
        border: "2px solid var(--border-default)",
        borderTopColor: "var(--accent-primary)",
        borderRadius: "50%",
        animation: "spin 0.7s linear infinite",
        flexShrink: 0,
      }}
      aria-label="Importing..."
    />
  );
}

function ImportDot(): React.ReactElement {
  return (
    <div
      title="Not yet imported — click to import"
      style={{
        width: "6px",
        height: "6px",
        borderRadius: "50%",
        background: "var(--text-muted)",
        flexShrink: 0,
      }}
    />
  );
}

interface SessionContextMenuProps {
  x: number;
  y: number;
  sessionId: number;
  onCompareWith: () => void;
  onClose: () => void;
}

function SessionContextMenu({
  x,
  y,
  onCompareWith,
  onClose,
}: SessionContextMenuProps): React.ReactElement {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  return (
    <div
      ref={menuRef}
      style={{
        position: "fixed",
        top: y,
        left: x,
        background: "var(--bg-elevated)",
        border: "1px solid var(--border-default)",
        borderRadius: "var(--card-border-radius)",
        boxShadow: "var(--shadow-2)",
        zIndex: 500,
        minWidth: "160px",
        padding: "4px 0",
      }}
    >
      <ContextMenuItem label="Compare with..." onClick={onCompareWith} />
    </div>
  );
}

function ContextMenuItem({ label, onClick }: { label: string; onClick: () => void }): React.ReactElement {
  return (
    <button
      onClick={onClick}
      style={{
        width: "100%",
        textAlign: "left",
        background: "none",
        border: "none",
        padding: "6px 12px",
        cursor: "pointer",
        fontFamily: "var(--font-body)",
        fontSize: "var(--text-sm)",
        color: "var(--text-primary)",
        transition: "background var(--duration-fast)",
      }}
      onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "var(--bg-surface)"; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "none"; }}
    >
      {label}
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
