# dev: session-compare (iter 1)

## files

- packages/client/src/components/compare/SessionCompare.tsx (new)
- packages/client/src/components/compare/SyncedScrollView.tsx (new)
- packages/client/src/components/compare/CompareStatsBar.tsx (new)
- packages/client/src/components/compare/SessionPickerDialog.tsx (new)
- packages/client/src/components/compare/__tests__/SessionCompare.test.tsx (new)
- packages/client/src/components/compare/__tests__/SyncedScrollView.test.tsx (new)
- packages/client/src/components/layout/ErrorBoundary.tsx (new)
- packages/client/src/components/layout/SkeletonLoader.tsx (new)
- packages/client/src/stores/layout-store.ts (modified — compareMode, compareSessionIds, extraPanes state + actions)
- packages/client/src/api/hooks.ts (modified — useCompare, useOnDemandImport)
- packages/client/src/components/layout/PaneManager.tsx (modified — compare mode branch, extra panes with + button, close button)
- packages/client/src/components/layout/Sidebar.tsx (modified — context menu "Compare with...", on-demand import with spinner, ImportDot for pending sessions)
- packages/client/src/components/conversation/ConversationView.tsx (modified — skeleton loader, error banner, empty state)
- packages/client/src/globals.css (modified — @keyframes spin)

## notes

All compare, pane management, on-demand import, error/loading state, and skeleton loader tasks implemented. The compare API route and compare-queries service were already built by scanner-importer; this feature wires up the client-side experience using useCompare() and the SessionCompare/SyncedScrollView component tree.

## status: done (13/13 tasks)
