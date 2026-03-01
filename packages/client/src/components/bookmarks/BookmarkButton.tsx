import React, { useState } from "react";
import { AnnotationPopover } from "./AnnotationPopover.js";
import type { BookmarkRecord } from "@claude-replay/shared";

const COLOR_MAP: Record<string, string> = {
  yellow: "var(--color-bookmark-yellow)",
  red: "var(--color-bookmark-red)",
  green: "var(--color-bookmark-green)",
  blue: "var(--color-bookmark-blue)",
};

interface BookmarkButtonProps {
  messageId: number;
  sessionId: number;
  bookmark: BookmarkRecord | undefined;
  onBookmarkCreated: () => void;
  onBookmarkDeleted: () => void;
}

export function BookmarkButton({
  messageId,
  sessionId,
  bookmark,
  onBookmarkCreated,
  onBookmarkDeleted,
}: BookmarkButtonProps): React.ReactElement {
  const [popoverOpen, setPopoverOpen] = useState(false);

  const bookmarkColor = bookmark
    ? COLOR_MAP[bookmark.color] ?? "var(--color-bookmark-yellow)"
    : "var(--color-bookmark-yellow)";

  function handleClick(e: React.MouseEvent) {
    e.stopPropagation();
    setPopoverOpen((v) => !v);
  }

  return (
    <div style={{ position: "relative", display: "inline-block" }}>
      <button
        onClick={handleClick}
        className={bookmark ? "bookmark-btn-active" : "bookmark-btn"}
        data-testid="bookmark-btn"
        title={bookmark ? "Edit bookmark" : "Bookmark this message"}
        style={{
          background: "transparent",
          border: "none",
          cursor: "pointer",
          padding: "2px",
          color: bookmark ? bookmarkColor : "var(--text-muted)",
          opacity: bookmark ? 1 : undefined,
          transition: "opacity var(--duration-fast) ease, color var(--duration-fast) ease",
          fontSize: "14px",
          lineHeight: 1,
        }}
      >
        {bookmark ? "◆" : "◇"}
      </button>

      {popoverOpen && (
        <AnnotationPopover
          messageId={messageId}
          sessionId={sessionId}
          existing={bookmark}
          onClose={() => setPopoverOpen(false)}
          onSaved={() => {
            setPopoverOpen(false);
            onBookmarkCreated();
          }}
          onDeleted={() => {
            setPopoverOpen(false);
            onBookmarkDeleted();
          }}
        />
      )}
    </div>
  );
}
