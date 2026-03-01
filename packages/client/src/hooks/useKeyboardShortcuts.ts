import { useEffect, useCallback } from "react";
import { useLayoutStore } from "../stores/layout-store.js";

interface UseKeyboardShortcutsOptions {
  messageCount: number;
  onScrollToIndex: (index: number) => void;
  isConversationFocused: boolean;
}

export function useKeyboardShortcuts({
  messageCount,
  onScrollToIndex,
  isConversationFocused,
}: UseKeyboardShortcutsOptions) {
  const focusedIndex = useLayoutStore((s) => s.focusedMessageIndex);
  const setFocusedIndex = useLayoutStore((s) => s.setFocusedMessageIndex);

  const moveFocus = useCallback(
    (delta: number) => {
      const next = Math.max(0, Math.min(messageCount - 1, focusedIndex + delta));
      setFocusedIndex(next);
      onScrollToIndex(next);
    },
    [focusedIndex, messageCount, setFocusedIndex, onScrollToIndex]
  );

  useEffect(() => {
    if (!isConversationFocused) return;

    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      switch (e.key) {
        case "j":
          e.preventDefault();
          moveFocus(1);
          break;
        case "k":
          e.preventDefault();
          moveFocus(-1);
          break;
        case "Escape":
          e.preventDefault();
          break;
        default:
          break;
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isConversationFocused, moveFocus]);
}
