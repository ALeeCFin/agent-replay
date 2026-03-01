import React, { useState } from "react";
import { useLayoutStore } from "../../stores/layout-store.js";
import type { ExportFormat } from "@claude-replay/shared";

interface ExportDialogProps {
  sessionId: number;
  onClose: () => void;
}

type ExportScope = "full" | "bookmarked";

function buildExportUrl(
  sessionId: number,
  format: ExportFormat,
  scope: ExportScope,
  excludeTypes: string[],
  includeMetadata: boolean
): string {
  const params = new URLSearchParams();
  params.set("format", format);
  if (excludeTypes.length > 0) params.set("filters", excludeTypes.join(","));
  if (includeMetadata) params.set("includeMetadata", "true");
  if (scope === "bookmarked") params.set("bookmarkedOnly", "true");
  return `/api/sessions/${sessionId}/export?${params.toString()}`;
}

function RadioOption({
  name,
  value,
  current,
  label,
  onChange,
}: {
  name: string;
  value: string;
  current: string;
  label: string;
  onChange: (v: string) => void;
}) {
  const active = value === current;
  return (
    <label
      style={{
        display: "flex",
        alignItems: "center",
        gap: "8px",
        cursor: "pointer",
        padding: "4px 8px",
        borderRadius: "2px",
        border: `1px solid ${active ? "var(--accent-primary)" : "var(--border-default)"}`,
        background: active ? "var(--accent-secondary)20" : "transparent",
        font: "400 var(--text-sm) var(--font-body)",
        color: active ? "var(--text-primary)" : "var(--text-secondary)",
        transition: "border-color var(--duration-fast) ease",
      }}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={active}
        onChange={() => onChange(value)}
        style={{ accentColor: "var(--accent-primary)" }}
      />
      {label}
    </label>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      font: "500 var(--text-xs) var(--font-body)",
      textTransform: "uppercase",
      letterSpacing: "0.08em",
      color: "var(--text-muted)",
      marginBottom: "8px",
    }}>
      {children}
    </div>
  );
}

export function ExportDialog({ sessionId, onClose }: ExportDialogProps): React.ReactElement {
  const [format, setFormat] = useState<ExportFormat>("md");
  const [scope, setScope] = useState<ExportScope>("full");
  const [includeMetadata, setIncludeMetadata] = useState(true);

  const visibleContentTypes = useLayoutStore((s) => s.visibleContentTypes);

  const excludeTypes: string[] = [];
  if (!visibleContentTypes.has("thinking")) excludeTypes.push("thinking");
  if (!visibleContentTypes.has("tool_use")) excludeTypes.push("tool_use");
  if (!visibleContentTypes.has("tool_result")) excludeTypes.push("tool_result");

  const exportUrl = buildExportUrl(sessionId, format, scope, excludeTypes, includeMetadata);

  function handleExport() {
    const link = document.createElement("a");
    link.href = exportUrl;
    link.click();
    onClose();
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 50,
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="export-dialog"
        style={{
          background: "var(--bg-elevated)",
          border: "1px solid var(--border-default)",
          borderRadius: "var(--modal-border-radius)",
          padding: "20px 24px",
          minWidth: "400px",
          boxShadow: "var(--shadow-3)",
        }}
        role="dialog"
        aria-label="Export session"
      >
        <h2 style={{ font: "600 var(--text-lg) var(--font-display)", color: "var(--text-primary)", marginBottom: "16px", margin: "0 0 16px 0" }}>
          Export Session
        </h2>

        <div style={{ marginBottom: "16px" }}>
          <SectionLabel>Format</SectionLabel>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <RadioOption name="format" value="md" current={format} label="Markdown (.md)" onChange={(v) => setFormat(v as ExportFormat)} />
            <RadioOption name="format" value="html" current={format} label="HTML (.html)" onChange={(v) => setFormat(v as ExportFormat)} />
            <RadioOption name="format" value="pdf" current={format} label="PDF (.pdf)" onChange={(v) => setFormat(v as ExportFormat)} />
          </div>
        </div>

        <div style={{ marginBottom: "16px" }}>
          <SectionLabel>Scope</SectionLabel>
          <div style={{ display: "flex", gap: "8px" }}>
            <RadioOption name="scope" value="full" current={scope} label="Full session" onChange={(v) => setScope(v as ExportScope)} />
            <RadioOption name="scope" value="bookmarked" current={scope} label="Bookmarked only" onChange={(v) => setScope(v as ExportScope)} />
          </div>
        </div>

        <div style={{ marginBottom: "16px" }}>
          <SectionLabel>Content Filters</SectionLabel>
          {excludeTypes.length === 0 ? (
            <span style={{ font: "400 var(--text-sm) var(--font-body)", color: "var(--text-secondary)" }}>
              All content types included
            </span>
          ) : (
            <div style={{ font: "400 var(--text-sm) var(--font-body)", color: "var(--text-secondary)" }}>
              Excluding: {excludeTypes.map((t) => (
                <span key={t} style={{ font: "500 var(--text-xs) var(--font-mono)", padding: "1px 4px", background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: "2px", marginLeft: "4px" }}>
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>

        <div style={{ marginBottom: "20px" }}>
          <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", font: "400 var(--text-sm) var(--font-body)", color: "var(--text-primary)" }}>
            <input
              type="checkbox"
              checked={includeMetadata}
              onChange={(e) => setIncludeMetadata(e.target.checked)}
              style={{ accentColor: "var(--accent-primary)" }}
            />
            Include metadata (timestamps, model, token counts)
          </label>
        </div>

        <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
          <button
            onClick={onClose}
            style={{
              padding: "6px 16px",
              font: "500 var(--text-sm) var(--font-body)",
              background: "transparent",
              border: "1px solid var(--border-default)",
              borderRadius: "2px",
              color: "var(--text-secondary)",
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button
            onClick={handleExport}
            style={{
              padding: "6px 16px",
              font: "500 var(--text-sm) var(--font-body)",
              background: "var(--accent-primary)",
              border: "none",
              borderRadius: "2px",
              color: "#fff",
              cursor: "pointer",
            }}
          >
            Export
          </button>
        </div>
      </div>
    </div>
  );
}
