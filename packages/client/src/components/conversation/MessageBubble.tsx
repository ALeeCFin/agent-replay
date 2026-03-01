import React, { useRef } from "react";
import { UserMessage } from "./UserMessage.js";
import { AssistantMessage } from "./AssistantMessage.js";
import { BookmarkButton } from "../bookmarks/BookmarkButton.js";
import { useLayoutStore } from "../../stores/layout-store.js";
import type { MessageRecord, BookmarkRecord } from "@claude-replay/shared";

interface MessageBubbleProps {
  message: MessageRecord;
  index: number;
  measureRef?: React.Ref<HTMLDivElement>;
  bookmark?: BookmarkRecord;
  sessionId: number;
  onBookmarkChange: () => void;
  searchTerm?: string;
  hasDetectedError?: boolean;
}

export const MessageBubble = React.memo(function MessageBubble({
  message,
  index,
  measureRef,
  bookmark,
  sessionId,
  onBookmarkChange,
  searchTerm,
  hasDetectedError = false,
}: MessageBubbleProps): React.ReactElement {
  const focusedIndex = useLayoutStore((s) => s.focusedMessageIndex);
  const isFocused = focusedIndex === index;
  const isUser = message.type === "user";
  const borderColor = isUser ? "var(--color-user)" : "var(--color-assistant)";
  const hasError = hasDetectedError || message.content_blocks.some((b) => b.is_error === 1);

  const computedBorderColor = isFocused
    ? "var(--accent-primary)"
    : hasError
    ? "var(--color-error)"
    : borderColor;

  const wrapperRef = useRef<HTMLDivElement>(null);

  const style: React.CSSProperties = {
    background: isFocused ? "#181d28" : "var(--bg-surface)",
    border: `1px solid ${isFocused ? "var(--accent-primary)" : isUser ? "var(--border-default)" : "var(--border-subtle)"}`,
    borderLeft: `3px solid ${computedBorderColor}`,
    padding: "12px 16px",
    borderRadius: "var(--card-border-radius)",
    margin: "2px 0",
    transition: "background var(--duration-fast) var(--ease-default)",
    position: "relative",
  };

  function setRef(el: HTMLDivElement | null) {
    // Attach both the measure ref and the wrapper ref
    if (typeof measureRef === "function") measureRef(el);
    else if (measureRef && "current" in measureRef) {
      (measureRef as React.MutableRefObject<HTMLDivElement | null>).current = el;
    }
    (wrapperRef as React.MutableRefObject<HTMLDivElement | null>).current = el;
  }

  return (
    <div
      ref={setRef}
      style={style}
      data-message-id={message.id}
      data-message-index={index}
      className="message"
    >
      {isUser ? (
        <UserMessage message={message} searchTerm={searchTerm} />
      ) : (
        <AssistantMessage message={message} searchTerm={searchTerm} />
      )}
      <div
        className="bookmark-btn-wrapper"
        style={{
          position: "absolute",
          top: "8px",
          right: "10px",
          opacity: 0,
          transition: "opacity var(--duration-fast) ease",
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLElement).style.opacity = "1";
        }}
        onMouseLeave={(e) => {
          if (!bookmark) {
            (e.currentTarget as HTMLElement).style.opacity = "0";
          }
        }}
      >
        <BookmarkButton
          messageId={message.id}
          sessionId={sessionId}
          bookmark={bookmark}
          onBookmarkCreated={onBookmarkChange}
          onBookmarkDeleted={onBookmarkChange}
        />
      </div>
    </div>
  );
});
