import React, { useState, useEffect, useRef } from "react";
import type { BookmarkRecord, BookmarkColor, BookmarkCreateRequest, BookmarkUpdateRequest } from "@claude-replay/shared";

const COLORS: Array<{ value: BookmarkColor; label: string; cssVar: string }> = [
  { value: "yellow", label: "Note", cssVar: "var(--color-bookmark-yellow)" },
  { value: "red", label: "Important", cssVar: "var(--color-bookmark-red)" },
  { value: "green", label: "Good", cssVar: "var(--color-bookmark-green)" },
  { value: "blue", label: "Question", cssVar: "var(--color-bookmark-blue)" },
];

interface AnnotationPopoverProps {
  messageId: number;
  sessionId: number;
  existing: BookmarkRecord | undefined;
  onClose: () => void;
  onSaved: () => void;
  onDeleted: () => void;
}

export function AnnotationPopover({
  messageId,
  sessionId,
  existing,
  onClose,
  onSaved,
  onDeleted,
}: AnnotationPopoverProps): React.ReactElement {
  const [note, setNote] = useState(existing?.note ?? "");
  const [color, setColor] = useState<BookmarkColor>(existing?.color ?? "yellow");
  const [saving, setSaving] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        onClose();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [onClose]);

  async function handleSave() {
    setSaving(true);
    try {
      if (existing) {
        const body: BookmarkUpdateRequest = { note: note || undefined, color };
        await fetch(`/api/bookmarks/${existing.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      } else {
        const body: BookmarkCreateRequest = { sessionId, messageId, note: note || undefined, color };
        await fetch("/api/bookmarks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      }
      onSaved();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!existing) return;
    await fetch(`/api/bookmarks/${existing.id}`, { method: "DELETE" });
    onDeleted();
  }

  return (
    <div
      ref={popoverRef}
      data-testid="annotation-popover"
      style={{
        position: "absolute",
        right: 0,
        top: "100%",
        marginTop: "4px",
        zIndex: 100,
        background: "var(--bg-elevated)",
        border: "1px solid var(--border-default)",
        borderRadius: "var(--modal-border-radius)",
        padding: "12px",
        width: "240px",
        boxShadow: "var(--shadow-2)",
      }}
    >
      <div style={{ marginBottom: "8px" }}>
        <div style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)", marginBottom: "4px", fontFamily: "var(--font-body)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
          Color
        </div>
        <div style={{ display: "flex", gap: "6px" }}>
          {COLORS.map((c) => (
            <button
              key={c.value}
              onClick={() => setColor(c.value)}
              title={c.label}
              style={{
                width: "20px",
                height: "20px",
                borderRadius: "50%",
                background: c.cssVar,
                border: color === c.value ? "2px solid var(--text-primary)" : "2px solid transparent",
                cursor: "pointer",
                padding: 0,
              }}
            />
          ))}
        </div>
      </div>
      <div style={{ marginBottom: "10px" }}>
        <div style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)", marginBottom: "4px", fontFamily: "var(--font-body)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
          Note
        </div>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Add a note..."
          rows={3}
          style={{
            width: "100%",
            background: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: "2px",
            color: "var(--text-primary)",
            fontFamily: "var(--font-body)",
            fontSize: "var(--text-sm)",
            padding: "6px 8px",
            resize: "vertical",
            outline: "none",
            boxSizing: "border-box",
          }}
          data-testid="bookmark-note-input"
        />
      </div>
      <div style={{ display: "flex", gap: "6px", justifyContent: "flex-end" }}>
        {existing && (
          <button
            onClick={handleDelete}
            style={{ ...btnStyle, color: "var(--color-error)", borderColor: "var(--color-error)" }}
            data-testid="bookmark-delete"
          >
            Delete
          </button>
        )}
        <button onClick={onClose} style={btnStyle}>Cancel</button>
        <button
          onClick={handleSave}
          disabled={saving}
          style={{ ...btnStyle, background: "var(--accent-primary)", color: "#fff", borderColor: "var(--accent-primary)" }}
          data-testid="bookmark-save"
        >
          {saving ? "Saving..." : "Save"}
        </button>
      </div>
    </div>
  );
}

const btnStyle: React.CSSProperties = {
  background: "transparent",
  border: "1px solid var(--border-default)",
  borderRadius: "2px",
  color: "var(--text-secondary)",
  cursor: "pointer",
  fontFamily: "var(--font-body)",
  fontSize: "var(--text-xs)",
  padding: "4px 10px",
};
