import { create } from "zustand";

export type ExtraPaneKind = "terminal" | "conversation";

export interface ExtraPaneConfig {
  id: string;
  kind: ExtraPaneKind;
  sessionId?: number;
}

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
  bookmarksPanelOpen: boolean;
  shortcutsOverlayOpen: boolean;
  expandAllToolBlocks: boolean;
  costDashboardOpen: boolean;
  fileActivitySidebarOpen: boolean;
  exportDialogOpen: boolean;
  errorsOnlyFilter: boolean;
  // Compare mode
  compareMode: boolean;
  compareSessionIds: [number, number] | null;
  // Extra panes
  extraPanes: ExtraPaneConfig[];

  setSelectedSessionId: (id: number | null) => void;
  setSidebarOpen: (open: boolean) => void;
  toggleContentType: (type: ContentType) => void;
  setVisibleContentTypes: (types: Set<ContentType>) => void;
  setFocusedMessageIndex: (index: number) => void;
  setBookmarksPanelOpen: (open: boolean) => void;
  setShortcutsOverlayOpen: (open: boolean) => void;
  toggleExpandAllToolBlocks: () => void;
  setExpandAllToolBlocks: (val: boolean) => void;
  toggleCostDashboard: () => void;
  toggleFileActivitySidebar: () => void;
  setExportDialogOpen: (open: boolean) => void;
  toggleErrorsOnlyFilter: () => void;
  enterCompareMode: (sessionA: number, sessionB: number) => void;
  exitCompareMode: () => void;
  addExtraPane: (pane: ExtraPaneConfig) => void;
  removeExtraPane: (id: string) => void;
}

export const useLayoutStore = create<LayoutState>((set) => ({
  selectedSessionId: null,
  sidebarOpen: true,
  visibleContentTypes: new Set<ContentType>(ALL_TYPES),
  focusedMessageIndex: 0,
  bookmarksPanelOpen: false,
  shortcutsOverlayOpen: false,
  expandAllToolBlocks: false,
  costDashboardOpen: false,
  fileActivitySidebarOpen: false,
  exportDialogOpen: false,
  errorsOnlyFilter: false,
  compareMode: false,
  compareSessionIds: null,
  extraPanes: [],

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

  setBookmarksPanelOpen: (open) => set({ bookmarksPanelOpen: open }),

  setShortcutsOverlayOpen: (open) => set({ shortcutsOverlayOpen: open }),

  toggleExpandAllToolBlocks: () =>
    set((state) => ({ expandAllToolBlocks: !state.expandAllToolBlocks })),

  setExpandAllToolBlocks: (val) => set({ expandAllToolBlocks: val }),

  toggleCostDashboard: () =>
    set((state) => ({ costDashboardOpen: !state.costDashboardOpen })),

  toggleFileActivitySidebar: () =>
    set((state) => ({ fileActivitySidebarOpen: !state.fileActivitySidebarOpen })),

  setExportDialogOpen: (open) => set({ exportDialogOpen: open }),

  toggleErrorsOnlyFilter: () =>
    set((state) => ({ errorsOnlyFilter: !state.errorsOnlyFilter })),

  enterCompareMode: (sessionA, sessionB) =>
    set({ compareMode: true, compareSessionIds: [sessionA, sessionB] }),

  exitCompareMode: () =>
    set({ compareMode: false, compareSessionIds: null }),

  addExtraPane: (pane) =>
    set((state) => ({ extraPanes: [...state.extraPanes, pane] })),

  removeExtraPane: (id) =>
    set((state) => ({ extraPanes: state.extraPanes.filter((p) => p.id !== id) })),
}));

export { ALL_TYPES };
