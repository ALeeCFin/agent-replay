import { useEffect, useCallback } from "react";
import { useLayoutStore } from "../stores/layout-store.js";
import { useSelectionStore } from "../stores/selection-store.js";
import type { MessageRecord, BookmarkRecord } from "@claude-replay/shared";

function buildMarkdownFromMessages(messages: MessageRecord[]): string {
  return messages
    .map((m) => {
      const text = m.content_text ?? "";
      return m.type === "user" ? `> ${text.replace(/\n/g, "\n> ")}` : text;
    })
    .join("\n\n---\n\n");
}

interface UseKeyboardShortcutsOptions {
  messageCount: number;
  messages: MessageRecord[];
  bookmarks: BookmarkRecord[];
  onScrollToIndex: (index: number) => void;
  isConversationFocused: boolean;
  onOpenSearch: () => void;
  onCloseSearch: () => void;
  isSearchOpen: boolean;
  sessionIds?: number[]; // ordered list of session ids in current project
}

export function useKeyboardShortcuts({
  messageCount,
  messages,
  bookmarks,
  onScrollToIndex,
  isConversationFocused,
  onOpenSearch,
  onCloseSearch,
  isSearchOpen,
  sessionIds = [],
}: UseKeyboardShortcutsOptions) {
  const focusedIndex = useLayoutStore((s) => s.focusedMessageIndex);
  const setFocusedIndex = useLayoutStore((s) => s.setFocusedMessageIndex);
  const setShortcutsOverlayOpen = useLayoutStore((s) => s.setShortcutsOverlayOpen);
  const shortcutsOverlayOpen = useLayoutStore((s) => s.shortcutsOverlayOpen);
  const setExpandAllToolBlocks = useLayoutStore((s) => s.setExpandAllToolBlocks);
  const expandAllToolBlocks = useLayoutStore((s) => s.expandAllToolBlocks);
  const selectedSessionId = useLayoutStore((s) => s.selectedSessionId);
  const setSelectedSessionId = useLayoutStore((s) => s.setSelectedSessionId);
  const selectedText = useSelectionStore((s) => s.selectedText);
  const setHighlightedContent = useSelectionStore((s) => s.setHighlightedContent);
  const toggleCostDashboard = useLayoutStore((s) => s.toggleCostDashboard);
  const toggleFileActivitySidebar = useLayoutStore((s) => s.toggleFileActivitySidebar);

  const moveFocus = useCallback(
    (delta: number) => {
      const next = Math.max(0, Math.min(messageCount - 1, focusedIndex + delta));
      setFocusedIndex(next);
      onScrollToIndex(next);
    },
    [focusedIndex, messageCount, setFocusedIndex, onScrollToIndex]
  );

  const jumpToNextOfType = useCallback(
    (type: "user" | "assistant") => {
      for (let i = focusedIndex + 1; i < messages.length; i++) {
        if (messages[i].type === type) {
          setFocusedIndex(i);
          onScrollToIndex(i);
          return;
        }
      }
    },
    [focusedIndex, messages, setFocusedIndex, onScrollToIndex]
  );

  const jumpToNextError = useCallback(() => {
    for (let i = focusedIndex + 1; i < messages.length; i++) {
      const msg = messages[i];
      const hasError = msg.content_blocks.some((b) => b.is_error === 1);
      if (hasError) {
        setFocusedIndex(i);
        onScrollToIndex(i);
        return;
      }
    }
  }, [focusedIndex, messages, setFocusedIndex, onScrollToIndex]);

  const jumpToNextBookmark = useCallback(() => {
    const bmIds = new Set(bookmarks.map((b) => b.message_id));
    for (let i = focusedIndex + 1; i < messages.length; i++) {
      if (bmIds.has(messages[i].id)) {
        setFocusedIndex(i);
        onScrollToIndex(i);
        return;
      }
    }
  }, [focusedIndex, messages, bookmarks, setFocusedIndex, onScrollToIndex]);

  const navigateSession = useCallback(
    (delta: number) => {
      if (!selectedSessionId || sessionIds.length === 0) return;
      const idx = sessionIds.indexOf(selectedSessionId);
      if (idx === -1) return;
      const next = sessionIds[idx + delta];
      if (next !== undefined) setSelectedSessionId(next);
    },
    [selectedSessionId, sessionIds, setSelectedSessionId]
  );

  const captureSelection = useCallback(() => {
    if (!selectedText) return;
    setHighlightedContent(selectedText);
  }, [selectedText, setHighlightedContent]);

  const copyAsMarkdown = useCallback(() => {
    const md = buildMarkdownFromMessages(messages);
    if (md) {
      void navigator.clipboard.writeText(md);
    }
  }, [messages]);

  // Global shortcuts: Ctrl+Shift+A, Ctrl+D, Ctrl+E, Ctrl+Shift+C
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key === "A") {
        e.preventDefault();
        captureSelection();
        return;
      }
      if (e.ctrlKey && e.shiftKey && e.key === "C") {
        e.preventDefault();
        copyAsMarkdown();
        return;
      }
      if (e.ctrlKey && !e.shiftKey && e.key === "d") {
        e.preventDefault();
        toggleCostDashboard();
        return;
      }
      if (e.ctrlKey && !e.shiftKey && e.key === "e") {
        e.preventDefault();
        toggleFileActivitySidebar();
        return;
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [captureSelection, copyAsMarkdown, toggleCostDashboard, toggleFileActivitySidebar]);

  // Conversation-pane shortcuts
  useEffect(() => {
    if (!isConversationFocused) return;

    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const tag = target.tagName;
      const isInput = tag === "INPUT" || tag === "TEXTAREA";

      // Escape always works
      if (e.key === "Escape") {
        e.preventDefault();
        if (isSearchOpen) { onCloseSearch(); return; }
        if (shortcutsOverlayOpen) { setShortcutsOverlayOpen(false); return; }
        return;
      }

      if (isInput) return;

      switch (e.key) {
        case "j":
          e.preventDefault();
          moveFocus(1);
          break;
        case "k":
          e.preventDefault();
          moveFocus(-1);
          break;
        case "u":
          e.preventDefault();
          jumpToNextOfType("user");
          break;
        case "a":
          e.preventDefault();
          jumpToNextOfType("assistant");
          break;
        case "e":
          e.preventDefault();
          jumpToNextError();
          break;
        case "b":
          e.preventDefault();
          jumpToNextBookmark();
          break;
        case "/":
          e.preventDefault();
          onOpenSearch();
          break;
        case " ":
          if (e.shiftKey) {
            e.preventDefault();
            setExpandAllToolBlocks(!expandAllToolBlocks);
          }
          // single Space: handled per-message via data attribute dispatch
          break;
        case "[":
          e.preventDefault();
          navigateSession(-1);
          break;
        case "]":
          e.preventDefault();
          navigateSession(1);
          break;
        case "?":
          e.preventDefault();
          setShortcutsOverlayOpen(true);
          break;
        default:
          break;
      }

      // Ctrl+B: toggle bookmark on focused message
      if (e.ctrlKey && e.key === "b") {
        e.preventDefault();
        // Dispatch custom event that MessageBubble listens to
        window.dispatchEvent(new CustomEvent("toggle-bookmark-focused"));
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [
    isConversationFocused,
    moveFocus,
    jumpToNextOfType,
    jumpToNextError,
    jumpToNextBookmark,
    onOpenSearch,
    onCloseSearch,
    isSearchOpen,
    shortcutsOverlayOpen,
    setShortcutsOverlayOpen,
    expandAllToolBlocks,
    setExpandAllToolBlocks,
    navigateSession,
  ]);
}
