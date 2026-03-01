import { create } from "zustand";

export type ContentType =
  | "thinking"
  | "tool_use"
  | "tool_result"
  | "text"
  | "user"
  | "code"
  | "tokens";

const ALL_TYPES: ContentType[] = [
  "thinking",
  "tool_use",
  "tool_result",
  "text",
  "user",
  "code",
  "tokens",
];

interface LayoutState {
  selectedSessionId: number | null;
  sidebarOpen: boolean;
  visibleContentTypes: Set<ContentType>;
  focusedMessageIndex: number;
  setSelectedSessionId: (id: number | null) => void;
  setSidebarOpen: (open: boolean) => void;
  toggleContentType: (type: ContentType) => void;
  setVisibleContentTypes: (types: Set<ContentType>) => void;
  setFocusedMessageIndex: (index: number) => void;
}

export const useLayoutStore = create<LayoutState>((set) => ({
  selectedSessionId: null,
  sidebarOpen: true,
  visibleContentTypes: new Set<ContentType>(ALL_TYPES),
  focusedMessageIndex: 0,

  setSelectedSessionId: (id) => set({ selectedSessionId: id }),

  setSidebarOpen: (open) => set({ sidebarOpen: open }),

  toggleContentType: (type) =>
    set((state) => {
      const next = new Set(state.visibleContentTypes);
      if (next.has(type)) {
        next.delete(type);
      } else {
        next.add(type);
      }
      return { visibleContentTypes: next };
    }),

  setVisibleContentTypes: (types) => set({ visibleContentTypes: types }),

  setFocusedMessageIndex: (index) => set({ focusedMessageIndex: index }),
}));

export { ALL_TYPES };
