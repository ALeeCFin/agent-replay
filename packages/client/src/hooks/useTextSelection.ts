import { useEffect } from "react";
import { useSelectionStore } from "../stores/selection-store.js";

/**
 * Walks up the DOM from a node to find the nearest data-message-id attribute.
 */
function getMessageIdFromNode(node: Node | null): number | null {
  let el = node instanceof Element ? node : node?.parentElement ?? null;
  while (el) {
    const raw = el.getAttribute("data-message-id");
    if (raw !== null) {
      const id = parseInt(raw, 10);
      return isNaN(id) ? null : id;
    }
    el = el.parentElement;
  }
  return null;
}

/**
 * Collects unique message IDs from a browser Selection range.
 */
function collectMessageIds(selection: Selection): number[] {
  const ids = new Set<number>();

  for (let i = 0; i < selection.rangeCount; i++) {
    const range = selection.getRangeAt(i);

    const startId = getMessageIdFromNode(range.startContainer);
    if (startId !== null) ids.add(startId);

    const endId = getMessageIdFromNode(range.endContainer);
    if (endId !== null) ids.add(endId);
  }

  return Array.from(ids);
}

/**
 * Tracks text selection in the conversation pane.
 * Stores selectedText and selectedMessageIds into selection-store on mouseup.
 * Only captures selections within elements that have data-message-id ancestors.
 */
export function useTextSelection(): void {
  const setSelectedText = useSelectionStore((s) => s.setSelectedText);
  const clearSelection = useSelectionStore((s) => s.clearSelection);

  useEffect(() => {
    const handleMouseUp = () => {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed) {
        clearSelection();
        return;
      }

      const text = selection.toString().trim();
      if (!text) {
        clearSelection();
        return;
      }

      const messageIds = collectMessageIds(selection);
      if (messageIds.length === 0) {
        // Selection is outside conversation — do not clear existing selection
        return;
      }

      setSelectedText(text, messageIds);
    };

    document.addEventListener("mouseup", handleMouseUp);
    return () => document.removeEventListener("mouseup", handleMouseUp);
  }, [setSelectedText, clearSelection]);
}
