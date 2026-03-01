import React from "react";
import type { BookmarkRecord } from "@claude-replay/shared";

const COLOR_MAP: Record<string, string> = {
  yellow: "var(--color-bookmark-yellow)",
  red: "var(--color-bookmark-red)",
  green: "var(--color-bookmark-green)",
  blue: "var(--color-bookmark-blue)",
};

interface BookmarksListProps {
  bookmarks: BookmarkRecord[];
  onJumpToMessage: (messageId: number) => void;
  onRefresh: () => void;
}

export function BookmarksList({
  bookmarks,
  onJumpToMessage,
  onRefresh,
}: BookmarksListProps): React.ReactElement {
  if (bookmarks.length === 0) {
    return (
      <div style={{
        padding: "12px",
        color: "var(--text-muted)",
        fontSize: "var(--text-sm)",
        fontFamily: "var(--font-body)",
        fontStyle: "italic",
      }}>
        No bookmarks yet.
      </div>
    );
  }

  return (
    <div style={{ overflowY: "auto" }}>
      <div style={{
        padding: "8px 12px 4px",
        fontFamily: "var(--font-display)",
        fontSize: "var(--text-xs)",
        fontWeight: 600,
        textTransform: "uppercase",
        letterSpacing: "0.06em",
        color: "var(--text-secondary)",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}>
        <span>Bookmarks ({bookmarks.length})</span>
        <button
          onClick={onRefresh}
          title="Refresh bookmarks"
          style={{
            background: "transparent",
            border: "none",
            cursor: "pointer",
            color: "var(--text-muted)",
            fontSize: "10px",
            padding: "2px 4px",
          }}
        >
          ↺
        </button>
      </div>
      {bookmarks.map((bm) => (
        <BookmarkItem
          key={bm.id}
          bookmark={bm}
          onJump={() => onJumpToMessage(bm.message_id)}
        />
      ))}
    </div>
  );
}

interface BookmarkItemProps {
  bookmark: BookmarkRecord;
  onJump: () => void;
}

function BookmarkItem({ bookmark, onJump }: BookmarkItemProps): React.ReactElement {
  const borderColor = COLOR_MAP[bookmark.color] ?? "var(--color-bookmark-yellow)";
  const createdAt = new Date(bookmark.created_at).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onJump}
      onKeyDown={(e) => { if (e.key === "Enter") onJump(); }}
      data-testid="bookmark-list-item"
      style={{
        padding: "6px 12px",
        borderLeft: `3px solid ${borderColor}`,
        cursor: "pointer",
        fontFamily: "var(--font-body)",
        fontSize: "var(--text-sm)",
        transition: "background var(--duration-fast) ease",
      }}
      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--bg-surface)"; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "2px" }}>
        <span style={{ color: borderColor, fontSize: "10px" }}>◆</span>
        <span style={{ color: "var(--text-muted)", fontSize: "var(--text-xs)", fontFamily: "var(--font-mono)" }}>
          {createdAt}
        </span>
      </div>
      {bookmark.note && (
        <div style={{
          color: "var(--text-secondary)",
          fontSize: "var(--text-xs)",
          fontStyle: "italic",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}>
          {bookmark.note}
        </div>
      )}
    </div>
  );
}
