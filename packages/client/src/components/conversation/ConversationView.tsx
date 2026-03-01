import React, { useRef, useEffect, useMemo, useCallback, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useSessionMessages, useBookmarks } from "../../api/hooks.js";
import { useLayoutStore } from "../../stores/layout-store.js";
import { useErrorDetection } from "../../hooks/useErrorDetection.js";
import { MessageBubble } from "./MessageBubble.js";
import { TimeGapDivider } from "./TimeGapDivider.js";
import { ContentTypeFilter } from "./ContentTypeFilter.js";
import { MessageTimeline } from "./MessageTimeline.js";
import { ConversationSearch } from "../search/ConversationSearch.js";
import { BookmarksList } from "../bookmarks/BookmarksList.js";
import { ShortcutsOverlay } from "../layout/ShortcutsOverlay.js";
import { SessionStats } from "../stats/SessionStats.js";
import { ErrorSummary } from "../errors/ErrorSummary.js";
import { FileActivitySidebar } from "../files/FileActivitySidebar.js";
import { ExportDialog } from "../export/ExportDialog.js";
import { useConversationSearch } from "../../hooks/useConversationSearch.js";
import { useKeyboardShortcuts } from "../../hooks/useKeyboardShortcuts.js";
import { MessageListSkeleton, ErrorBanner } from "../layout/SkeletonLoader.js";
import type { MessageRecord, BookmarkRecord } from "@claude-replay/shared";

const GAP_THRESHOLD_MS = 30_000;

interface ConversationViewProps {
  sessionId: number;
}

type RowItem =
  | { kind: "message"; message: MessageRecord; index: number }
  | { kind: "gap"; gapMs: number; key: string };

export function ConversationView({ sessionId }: ConversationViewProps): React.ReactElement {
  const parentRef = useRef<HTMLDivElement>(null);
  const [isConversationFocused, setIsConversationFocused] = useState(true);

  const visibleContentTypes = useLayoutStore((s) => s.visibleContentTypes);
  const shortcutsOverlayOpen = useLayoutStore((s) => s.shortcutsOverlayOpen);
  const setShortcutsOverlayOpen = useLayoutStore((s) => s.setShortcutsOverlayOpen);
  const bookmarksPanelOpen = useLayoutStore((s) => s.bookmarksPanelOpen);
  const setBookmarksPanelOpen = useLayoutStore((s) => s.setBookmarksPanelOpen);
  const fileActivitySidebarOpen = useLayoutStore((s) => s.fileActivitySidebarOpen);
  const exportDialogOpen = useLayoutStore((s) => s.exportDialogOpen);
  const setExportDialogOpen = useLayoutStore((s) => s.setExportDialogOpen);

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading, isError, refetch } =
    useSessionMessages(sessionId);
  const { data: bookmarks = [], refetch: refetchBookmarks } = useBookmarks(sessionId);
  const { errorList, errorMessageIds } = useErrorDetection(sessionId);
  const errorsOnlyFilter = useLayoutStore((s) => s.errorsOnlyFilter);

  const allMessages = useMemo(() => {
    if (!data) return [];
    return data.pages.flatMap((p) => p.items);
  }, [data]);

  const filteredMessages = useMemo(() => {
    if (!errorsOnlyFilter) return allMessages;
    return allMessages.filter((m) => errorMessageIds.has(m.id));
  }, [allMessages, errorsOnlyFilter, errorMessageIds]);

  const rows = useMemo(() => buildRows(filteredMessages), [filteredMessages]);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 120,
    overscan: 5,
    measureElement: (el) => el.getBoundingClientRect().height,
  });

  const scrollToIndex = useCallback(
    (index: number) => {
      let rowIdx = 0;
      let msgIdx = 0;
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        if (row.kind === "message") {
          if (msgIdx === index) { rowIdx = i; break; }
          msgIdx++;
        }
      }
      virtualizer.scrollToIndex(rowIdx, { align: "center", behavior: "smooth" });
    },
    [virtualizer, rows]
  );

  const scrollToMessageId = useCallback(
    (messageId: number) => {
      const idx = allMessages.findIndex((m) => m.id === messageId);
      if (idx >= 0) scrollToIndex(idx);
    },
    [allMessages, scrollToIndex]
  );

  const {
    searchTerm, setSearchTerm, matches, currentMatchIndex, totalMatches,
    isSearchOpen, openSearch, closeSearch, nextMatch, prevMatch,
  } = useConversationSearch(allMessages, scrollToIndex);

  useKeyboardShortcuts({
    messageCount: allMessages.length,
    messages: allMessages,
    bookmarks,
    onScrollToIndex: scrollToIndex,
    isConversationFocused,
    onOpenSearch: openSearch,
    onCloseSearch: closeSearch,
    isSearchOpen,
  });

  useEffect(() => { virtualizer.measure(); }, [visibleContentTypes, virtualizer]);

  useEffect(() => {
    const [lastItem] = [...virtualizer.getVirtualItems()].reverse();
    if (!lastItem) return;
    if (lastItem.index >= rows.length - 10 && hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [virtualizer.getVirtualItems(), rows.length, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const handleTimelineJump = useCallback(
    (sequenceNum: number) => {
      const idx = allMessages.findIndex((m) => m.sequence_num === sequenceNum);
      if (idx >= 0) scrollToIndex(idx);
    },
    [allMessages, scrollToIndex]
  );

  const bookmarkMap = useMemo(() => {
    const map = new Map<number, BookmarkRecord>();
    for (const bm of bookmarks) map.set(bm.message_id, bm);
    return map;
  }, [bookmarks]);

  const activeMatchMessageId = matches[currentMatchIndex]?.messageId ?? null;

  if (isLoading) {
    return (
      <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
        <MessageListSkeleton count={6} />
      </div>
    );
  }

  if (isError) {
    return (
      <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden", padding: "16px" }}>
        <ErrorBanner
          message="Failed to load conversation messages."
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  if (!data || allMessages.length === 0) {
    return (
      <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden", alignItems: "center", justifyContent: "center" }}>
        <span style={{ color: "var(--text-muted)", fontFamily: "var(--font-body)", fontSize: "var(--text-sm)" }}>
          No messages found for this session.
        </span>
      </div>
    );
  }

  return (
    <div
      style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}
      onMouseEnter={() => setIsConversationFocused(true)}
      onMouseLeave={() => setIsConversationFocused(false)}
      onFocus={() => setIsConversationFocused(true)}
    >
      <MessageTimeline
        sessionId={sessionId}
        onJumpToMessage={handleTimelineJump}
        bookmarks={bookmarks}
        errors={errorList}
      />
      <SessionStats sessionId={sessionId} onJumpToMessage={scrollToMessageId} />
      <ContentTypeFilter
        extraActions={
          <ConversationToolbarActions
            sessionId={sessionId}
            bookmarksPanelOpen={bookmarksPanelOpen}
            setBookmarksPanelOpen={setBookmarksPanelOpen}
            setExportDialogOpen={setExportDialogOpen}
          />
        }
      />
      {errorList.length > 0 && (
        <ErrorSummary errors={errorList} onJumpToMessage={scrollToMessageId} />
      )}

      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", position: "relative" }}>
          {isSearchOpen && (
            <ConversationSearch
              searchTerm={searchTerm}
              onSearchChange={setSearchTerm}
              currentMatchIndex={currentMatchIndex}
              totalMatches={totalMatches}
              onNext={nextMatch}
              onPrev={prevMatch}
              onClose={closeSearch}
            />
          )}
          <div
            ref={parentRef}
            style={{ flex: 1, overflowY: "auto", background: "var(--bg-primary)" }}
          >
            <div style={{ height: `${virtualizer.getTotalSize()}px`, width: "100%", position: "relative" }}>
              {virtualizer.getVirtualItems().map((virtualRow) => {
                const row = rows[virtualRow.index];
                return (
                  <div
                    key={virtualRow.key}
                    data-index={virtualRow.index}
                    ref={virtualizer.measureElement}
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: "100%",
                      transform: `translateY(${virtualRow.start}px)`,
                    }}
                  >
                    {row.kind === "gap" ? (
                      <TimeGapDivider gapMs={row.gapMs} />
                    ) : (
                      <MessageBubble
                        message={row.message}
                        index={row.index}
                        bookmark={bookmarkMap.get(row.message.id)}
                        sessionId={sessionId}
                        onBookmarkChange={() => void refetchBookmarks()}
                        searchTerm={
                          matches.length > 0 &&
                          (row.message.id === activeMatchMessageId ||
                            matches.some((m) => m.messageId === row.message.id))
                            ? searchTerm
                            : undefined
                        }
                        hasDetectedError={errorMessageIds.has(row.message.id)}
                      />
                    )}
                  </div>
                );
              })}
            </div>
            {isFetchingNextPage && (
              <div style={{ textAlign: "center", padding: "12px", color: "var(--text-muted)", fontSize: "var(--text-sm)" }}>
                Loading more...
              </div>
            )}
          </div>
        </div>

        {bookmarksPanelOpen && (
          <div style={{
            width: "240px",
            borderLeft: "1px solid var(--border-default)",
            background: "var(--bg-secondary)",
            overflowY: "auto",
          }}>
            <BookmarksList
              bookmarks={bookmarks}
              onJumpToMessage={(msgId) => {
                const idx = allMessages.findIndex((m) => m.id === msgId);
                if (idx >= 0) scrollToIndex(idx);
              }}
              onRefresh={() => void refetchBookmarks()}
            />
          </div>
        )}

        {fileActivitySidebarOpen && (
          <FileActivitySidebar
            sessionId={sessionId}
            totalMessages={allMessages.length}
            onJumpToMessage={scrollToMessageId}
          />
        )}
      </div>

      {shortcutsOverlayOpen && (
        <ShortcutsOverlay onClose={() => setShortcutsOverlayOpen(false)} />
      )}

      {exportDialogOpen && (
        <ExportDialog sessionId={sessionId} onClose={() => setExportDialogOpen(false)} />
      )}
    </div>
  );
}

interface ConversationToolbarActionsProps {
  sessionId: number;
  bookmarksPanelOpen: boolean;
  setBookmarksPanelOpen: (open: boolean) => void;
  setExportDialogOpen: (open: boolean) => void;
}

function ConversationToolbarActions({
  bookmarksPanelOpen,
  setBookmarksPanelOpen,
  setExportDialogOpen,
}: ConversationToolbarActionsProps): React.ReactElement {
  const btnStyle = (active: boolean): React.CSSProperties => ({
    background: active ? "var(--accent-secondary)" : "transparent",
    border: "1px solid var(--border-default)",
    borderRadius: "2px",
    color: active ? "var(--text-primary)" : "var(--text-muted)",
    cursor: "pointer",
    fontSize: "var(--text-xs)",
    fontFamily: "var(--font-mono)",
    padding: "2px 8px",
  });

  return (
    <>
      <button onClick={() => setBookmarksPanelOpen(!bookmarksPanelOpen)} style={btnStyle(bookmarksPanelOpen)} title="Bookmarks panel">
        Bookmarks
      </button>
      <button onClick={() => setExportDialogOpen(true)} style={btnStyle(false)} title="Export session">
        Export
      </button>
    </>
  );
}

function buildRows(messages: MessageRecord[]): RowItem[] {
  const rows: RowItem[] = [];
  let msgIdx = 0;
  for (let i = 0; i < messages.length; i++) {
    if (i > 0) {
      const prev = messages[i - 1];
      const curr = messages[i];
      const gapMs = new Date(curr.timestamp).getTime() - new Date(prev.timestamp).getTime();
      if (gapMs >= GAP_THRESHOLD_MS) {
        rows.push({ kind: "gap", gapMs, key: `gap-${i}` });
      }
    }
    rows.push({ kind: "message", message: messages[i], index: msgIdx++ });
  }
  return rows;
}

