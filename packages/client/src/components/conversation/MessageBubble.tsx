import React from "react";
import { UserMessage } from "./UserMessage.js";
import { AssistantMessage } from "./AssistantMessage.js";
import { useLayoutStore } from "../../stores/layout-store.js";
import type { MessageRecord } from "@claude-replay/shared";

interface MessageBubbleProps {
  message: MessageRecord;
  index: number;
  measureRef?: React.Ref<HTMLDivElement>;
}

export const MessageBubble = React.memo(function MessageBubble({
  message,
  index,
  measureRef,
}: MessageBubbleProps): React.ReactElement {
  const focusedIndex = useLayoutStore((s) => s.focusedMessageIndex);
  const isFocused = focusedIndex === index;
  const isUser = message.type === "user";
  const borderColor = isUser ? "var(--color-user)" : "var(--color-assistant)";

  const style: React.CSSProperties = {
    background: isFocused ? "#181d28" : "var(--bg-surface)",
    border: `1px solid ${isFocused ? "var(--accent-primary)" : isUser ? "var(--border-default)" : "var(--border-subtle)"}`,
    borderLeft: `3px solid ${isFocused ? "var(--accent-primary)" : borderColor}`,
    padding: "12px 16px",
    borderRadius: "var(--card-border-radius)",
    margin: "2px 0",
    transition: "background var(--duration-fast) var(--ease-default)",
  };

  return (
    <div
      ref={measureRef}
      style={style}
      data-message-id={message.id}
      data-message-index={index}
    >
      {isUser ? (
        <UserMessage message={message} />
      ) : (
        <AssistantMessage message={message} />
      )}
    </div>
  );
});
