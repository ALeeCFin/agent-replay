import React from "react";
import { useLayoutStore, ALL_TYPES, type ContentType } from "../../stores/layout-store.js";

const TYPE_CONFIG: Record<
  ContentType,
  { label: string; bg: string; color: string }
> = {
  thinking: { label: "Thinking", bg: "var(--color-thinking)", color: "#fff" },
  tool_use: { label: "Tool Use", bg: "var(--color-tool)", color: "#000" },
  tool_result: { label: "Tool Result", bg: "var(--color-tool-result)", color: "#fff" },
  text: { label: "Text", bg: "var(--color-assistant)", color: "#000" },
  user: { label: "User", bg: "var(--color-user)", color: "#fff" },
  code: { label: "Code", bg: "#b8860b", color: "#000" },
  tokens: { label: "Tokens", bg: "var(--text-muted)", color: "var(--bg-primary)" },
};

interface ContentTypeFilterProps {
  extraActions?: React.ReactNode;
}

export function ContentTypeFilter({ extraActions }: ContentTypeFilterProps): React.ReactElement {
  const visibleContentTypes = useLayoutStore((s) => s.visibleContentTypes);
  const toggleContentType = useLayoutStore((s) => s.toggleContentType);

  return (
    <div
      role="toolbar"
      aria-label="Content type filters"
      style={{
        display: "flex",
        alignItems: "center",
        gap: "6px",
        padding: "0 16px",
        height: "var(--toolbar-height)",
        background: "var(--bg-secondary)",
        borderBottom: "1px solid var(--border-default)",
        flexWrap: "nowrap",
        overflowX: "auto",
      }}
    >
      <span
        style={{
          fontSize: "var(--text-xs)",
          color: "var(--text-muted)",
          fontFamily: "var(--font-body)",
          fontWeight: 500,
          textTransform: "uppercase",
          letterSpacing: "0.05em",
          whiteSpace: "nowrap",
          marginRight: "4px",
        }}
      >
        Show:
      </span>
      {ALL_TYPES.map((type) => (
        <FilterChip
          key={type}
          type={type}
          active={visibleContentTypes.has(type)}
          onToggle={() => toggleContentType(type)}
        />
      ))}
      {extraActions && (
        <div style={{ marginLeft: "auto", display: "flex", gap: "6px" }}>
          {extraActions}
        </div>
      )}
    </div>
  );
}

interface FilterChipProps {
  type: ContentType;
  active: boolean;
  onToggle: () => void;
}

function FilterChip({ type, active, onToggle }: FilterChipProps): React.ReactElement {
  const config = TYPE_CONFIG[type];

  return (
    <button
      onClick={onToggle}
      aria-pressed={active}
      style={{
        fontFamily: "var(--font-body)",
        fontSize: "var(--text-xs)",
        fontWeight: 500,
        padding: "2px 8px",
        borderRadius: "2px",
        cursor: "pointer",
        textTransform: "uppercase",
        letterSpacing: "0.04em",
        border: active ? "none" : `1px solid ${config.bg}`,
        background: active ? config.bg : "transparent",
        color: active ? config.color : config.bg,
        opacity: active ? 1 : 0.4,
        transition: "opacity var(--duration-fast) ease",
        whiteSpace: "nowrap",
      }}
    >
      {config.label}
    </button>
  );
}
