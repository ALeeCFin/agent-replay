import { create } from "zustand";

interface SelectionState {
  selectedText: string;
  selectedMessageIds: number[];
  highlightedContent: string;
  setSelectedText: (text: string, messageIds: number[]) => void;
  setHighlightedContent: (content: string) => void;
  clearSelection: () => void;
}

export const useSelectionStore = create<SelectionState>((set) => ({
  selectedText: "",
  selectedMessageIds: [],
  highlightedContent: "",

  setSelectedText: (text, messageIds) =>
    set({ selectedText: text, selectedMessageIds: messageIds }),

  setHighlightedContent: (content) => set({ highlightedContent: content }),

  clearSelection: () =>
    set({ selectedText: "", selectedMessageIds: [], highlightedContent: "" }),
}));
