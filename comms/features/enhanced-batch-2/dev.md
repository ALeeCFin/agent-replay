# dev: enhanced-batch-2 (iter 1)

## files

### new (client)
- packages/client/src/components/stats/SessionStats.tsx (new)
- packages/client/src/components/stats/CostDashboard.tsx (new)
- packages/client/src/components/stats/CostSparkline.tsx (new)
- packages/client/src/components/stats/__tests__/CostDashboard.test.tsx (new)
- packages/client/src/components/errors/ErrorSummary.tsx (new)
- packages/client/src/components/errors/ErrorTimeline.tsx (new)
- packages/client/src/components/errors/__tests__/ErrorSummary.test.tsx (new)
- packages/client/src/components/files/FileActivitySidebar.tsx (new)
- packages/client/src/components/files/FileHeatmap.tsx (new)
- packages/client/src/components/export/ExportDialog.tsx (new)
- packages/client/src/hooks/useErrorDetection.ts (new)

### modified (client)
- packages/client/src/api/hooks.ts (added useSessionStats, usePerMessageCost, useSessionErrors, useFileActivity)
- packages/client/src/stores/layout-store.ts (added costDashboardOpen, fileActivitySidebarOpen, exportDialogOpen, errorsOnlyFilter + toggles)
- packages/client/src/components/conversation/ConversationView.tsx (integrated all 4 features)
- packages/client/src/components/conversation/MessageTimeline.tsx (added errors prop + ErrorTimelineMarkers)
- packages/client/src/components/conversation/ContentTypeFilter.tsx (added Errors filter chip)
- packages/client/src/components/conversation/MessageBubble.tsx (added hasDetectedError prop)
- packages/client/src/hooks/useKeyboardShortcuts.ts (added Ctrl+D, Ctrl+E, Ctrl+Shift+C)

### new (server)
- packages/server/src/services/__tests__/cost-calculator.test.ts (new)
- packages/server/src/services/__tests__/export-service.test.ts (new)

## notes

All 4 enhanced features implemented: Cost Dashboard (collapsible stats bar + sparkline + Ctrl+D), Error Detection UI (ErrorSummary banner + ErrorTimeline markers + red borders + Errors filter chip), File Activity Sidebar (grouped by action type + heatmap + Ctrl+E), Export dialog (format/scope/filters + Ctrl+Shift+C). Server-side routes were pre-built.

## status: done (26/26 tasks, 292/292 tests pass, 0 TypeScript errors on client)
