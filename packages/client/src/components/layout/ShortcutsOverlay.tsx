import React, { useEffect } from "react";

interface ShortcutsOverlayProps {
  onClose: () => void;
}

const SHORTCUTS: Array<{ keys: string[]; action: string }> = [
  { keys: ["j"], action: "Next message" },
  { keys: ["k"], action: "Previous message" },
  { keys: ["u"], action: "Jump to next user message" },
  { keys: ["a"], action: "Jump to next assistant message" },
  { keys: ["e"], action: "Jump to next error" },
  { keys: ["b"], action: "Jump to next bookmark" },
  { keys: ["/"], action: "Open conversation search" },
  { keys: ["Space"], action: "Expand/collapse current tool blocks" },
  { keys: ["Shift", "Space"], action: "Expand/collapse ALL tool blocks" },
  { keys: ["["], action: "Previous session in project" },
  { keys: ["]"], action: "Next session in project" },
  { keys: ["Ctrl", "Shift", "A"], action: "Send highlighted text to terminal" },
  { keys: ["Ctrl", "B"], action: "Toggle bookmark on current message" },
  { keys: ["Ctrl", "Shift", "F"], action: "Open global search" },
  { keys: ["Ctrl", "E"], action: "Toggle file activity sidebar" },
  { keys: ["Ctrl", "D"], action: "Toggle cost dashboard" },
  { keys: ["?"], action: "Show this overlay" },
  { keys: ["Esc"], action: "Close overlay / search / dialog" },
];

export function ShortcutsOverlay({ onClose }: ShortcutsOverlayProps): React.ReactElement {
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 200,
        background: "rgba(0,0,0,0.6)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "var(--bg-elevated)",
          border: "1px solid var(--border-default)",
          borderRadius: "var(--modal-border-radius)",
          padding: "24px 32px",
          maxWidth: "560px",
          width: "100%",
          boxShadow: "0 16px 48px rgba(0,0,0,0.6)",
          maxHeight: "80vh",
          overflowY: "auto",
        }}
      >
        <div style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: "16px",
        }}>
          <h2 style={{
            fontFamily: "var(--font-display)",
            fontSize: "var(--text-lg)",
            fontWeight: 600,
            color: "var(--text-primary)",
            margin: 0,
          }}>
            Keyboard Shortcuts
          </h2>
          <button
            onClick={onClose}
            style={{
              background: "transparent",
              border: "none",
              color: "var(--text-muted)",
              cursor: "pointer",
              fontSize: "16px",
              padding: "2px 6px",
            }}
          >
            ✕
          </button>
        </div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <tbody>
            {SHORTCUTS.map(({ keys, action }, i) => (
              <tr
                key={i}
                style={{
                  borderBottom: "1px solid var(--border-subtle)",
                }}
              >
                <td style={{ padding: "6px 0", width: "40%" }}>
                  <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                    {keys.map((key, ki) => (
                      <kbd
                        key={ki}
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
                        {key}
                      </kbd>
                    ))}
                  </div>
                </td>
                <td style={{
                  padding: "6px 0 6px 16px",
                  color: "var(--text-secondary)",
                  fontFamily: "var(--font-body)",
                  fontSize: "var(--text-sm)",
                }}>
                  {action}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
