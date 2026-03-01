import React from "react";
import { useLayoutStore, type ContentType } from "../../stores/layout-store.js";

interface ContentTagProps {
  type: ContentType;
  label?: string;
}

const TAG_CONFIG: Record<
  ContentType,
  { label: string; bg: string; color: string; border?: string }
> = {
  thinking: { label: "Thinking", bg: "var(--color-thinking)", color: "#fff" },
  tool_use: { label: "Tool Use", bg: "var(--color-tool)", color: "#000" },
  tool_result: { label: "Tool Result", bg: "var(--color-tool-result)", color: "#fff" },
  text: { label: "Text", bg: "var(--color-assistant)", color: "#000" },
  user: { label: "User", bg: "var(--color-user)", color: "#fff" },
  code: { label: "Code", bg: "#b8860b", color: "#000" },
  tokens: { label: "Tokens", bg: "var(--text-muted)", color: "var(--bg-primary)" },
};

export function ContentTag({ type, label }: ContentTagProps): React.ReactElement {
  const visibleContentTypes = useLayoutStore((s) => s.visibleContentTypes);
  const toggleContentType = useLayoutStore((s) => s.toggleContentType);

  const config = TAG_CONFIG[type];
  const isActive = visibleContentTypes.has(type);
  const displayLabel = label ?? config.label;

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleContentType(type);
  };

  return (
    <button
      onClick={handleClick}
      title={`Toggle ${config.label} visibility`}
      style={{
        fontFamily: "var(--font-body)",
        fontSize: "var(--text-xs)",
        fontWeight: 500,
        padding: "1px 6px",
        borderRadius: "2px",
        cursor: "pointer",
        textTransform: "uppercase",
        letterSpacing: "0.04em",
        border: isActive ? "none" : `1px solid ${config.bg}`,
        background: isActive ? config.bg : "transparent",
        color: isActive ? config.color : config.bg,
        opacity: isActive ? 1 : 0.5,
        transition: "opacity var(--duration-fast) ease",
        lineHeight: 1,
      }}
    >
      {displayLabel}
    </button>
  );
}
