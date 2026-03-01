import React, { useMemo } from "react";
import { useFileActivity } from "../../api/hooks.js";
import { FileHeatmap } from "./FileHeatmap.js";
import type { FileAction, FileActivitySummary } from "@claude-replay/shared";

interface FileActivitySidebarProps {
  sessionId: number;
  totalMessages: number;
  onJumpToMessage: (messageId: number) => void;
}

const ACTION_GROUPS: { action: FileAction; label: string; icon: string }[] = [
  { action: "write", label: "Created", icon: "+" },
  { action: "edit", label: "Edited", icon: "~" },
  { action: "read", label: "Read", icon: "o" },
  { action: "bash_ref", label: "Referenced", icon: ">" },
  { action: "glob", label: "Globbed", icon: "*" },
  { action: "grep", label: "Searched", icon: "/" },
];

function groupFilesByPrimaryAction(
  files: FileActivitySummary[]
): Map<FileAction, FileActivitySummary[]> {
  const groups = new Map<FileAction, FileActivitySummary[]>();
  for (const file of files) {
    const primaryAction = file.actions[0] ?? "read";
    const existing = groups.get(primaryAction);
    if (existing !== undefined) {
      existing.push(file);
    } else {
      groups.set(primaryAction, [file]);
    }
  }
  return groups;
}

function basename(filePath: string): string {
  const parts = filePath.replace(/\\/g, "/").split("/");
  return parts[parts.length - 1] ?? filePath;
}

function FileItem({
  file,
  totalMessages,
  onJumpToMessage,
}: {
  file: FileActivitySummary;
  totalMessages: number;
  onJumpToMessage: (id: number) => void;
}) {
  const name = basename(file.file_path);
  const dir = file.file_path.length > name.length
    ? file.file_path.slice(0, file.file_path.length - name.length - 1)
    : "";

  return (
    <div
      className="file-item"
      onClick={() => onJumpToMessage(file.first_message_id)}
      title={`${file.file_path}\n${file.actions.join(", ")}`}
      style={{
        padding: "4px 12px",
        cursor: "pointer",
        display: "flex",
        flexDirection: "column",
        gap: "2px",
        transition: "background var(--duration-fast) ease",
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === "Enter" && onJumpToMessage(file.first_message_id)}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
        <span
          className="file-path"
          style={{ font: "400 var(--text-xs) var(--font-mono)", color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}
        >
          {name}
        </span>
        <span
          className="file-freq-badge"
          style={{ font: "500 var(--text-xs) var(--font-mono)", color: "var(--text-muted)", flexShrink: 0 }}
        >
          x{file.frequency}
        </span>
      </div>
      {dir.length > 0 && (
        <span style={{ font: "400 var(--text-xs) var(--font-mono)", color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {dir}
        </span>
      )}
      <FileHeatmap actions={file.actions} totalMessages={totalMessages} />
    </div>
  );
}

function GroupSection({
  label,
  icon,
  files,
  totalMessages,
  onJumpToMessage,
}: {
  label: string;
  icon: string;
  files: FileActivitySummary[];
  totalMessages: number;
  onJumpToMessage: (id: number) => void;
}) {
  return (
    <div>
      <div style={{
        padding: "6px 12px 2px",
        font: "600 var(--text-xs) var(--font-display)",
        textTransform: "uppercase",
        letterSpacing: "0.06em",
        color: "var(--text-secondary)",
        display: "flex",
        alignItems: "center",
        gap: "6px",
        borderTop: "1px solid var(--border-subtle)",
      }}>
        <span style={{ fontFamily: "var(--font-mono)" }}>{icon}</span>
        {label}
        <span style={{ marginLeft: "auto", color: "var(--text-muted)", fontSize: "var(--text-xs)" }}>{files.length}</span>
      </div>
      {files.map((f) => (
        <FileItem key={f.file_path} file={f} totalMessages={totalMessages} onJumpToMessage={onJumpToMessage} />
      ))}
    </div>
  );
}

export function FileActivitySidebar({
  sessionId,
  totalMessages,
  onJumpToMessage,
}: FileActivitySidebarProps): React.ReactElement {
  const { data, isLoading } = useFileActivity(sessionId);

  const grouped = useMemo(() => {
    if (!data) return new Map();
    return groupFilesByPrimaryAction(data.files);
  }, [data]);

  return (
    <div
      className="file-sidebar"
      style={{
        background: "var(--bg-secondary)",
        borderLeft: "1px solid var(--border-default)",
        width: "260px",
        font: "400 var(--text-sm) var(--font-body)",
        display: "flex",
        flexDirection: "column",
        height: "100%",
        overflow: "hidden",
      }}
      aria-label="File activity sidebar"
    >
      <div style={{
        padding: "8px 12px",
        font: "600 var(--text-xs) var(--font-display)",
        textTransform: "uppercase",
        letterSpacing: "0.06em",
        color: "var(--text-secondary)",
        borderBottom: "1px solid var(--border-default)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}>
        File Activity
        <span style={{ color: "var(--text-muted)", font: "400 var(--text-xs) var(--font-mono)" }}>
          {data?.total ?? 0} files
        </span>
      </div>

      <div style={{ flex: 1, overflowY: "auto" }}>
        {isLoading && (
          <div style={{ padding: "12px", color: "var(--text-muted)", fontSize: "var(--text-xs)" }}>
            Loading...
          </div>
        )}
        {!isLoading && (!data || data.files.length === 0) && (
          <div style={{ padding: "12px", color: "var(--text-muted)", fontSize: "var(--text-xs)" }}>
            No file activity recorded
          </div>
        )}
        {ACTION_GROUPS.map(({ action, label, icon }) => {
          const files = grouped.get(action);
          if (!files || files.length === 0) return null;
          return (
            <GroupSection
              key={action}
              label={label}
              icon={icon}
              files={files}
              totalMessages={totalMessages}
              onJumpToMessage={onJumpToMessage}
            />
          );
        })}
      </div>
    </div>
  );
}
