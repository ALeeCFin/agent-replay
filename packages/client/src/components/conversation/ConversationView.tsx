import React, { useRef, useEffect, useMemo, useCallback, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useSessionMessages, useBookmarks } from "../../api/hooks.js";
import { useLayoutStore } from "../../stores/layout-store.js";
import { MessageBubble } from "./MessageBubble.js";
import { TimeGapDivider } from "./TimeGapDivider.js";
import { ContentTypeFilter } from "./ContentTypeFilter.js";
import { MessageTimeline } from "./MessageTimeline.js";
import { ConversationSearch } from "../search/ConversationSearch.js";
import { BookmarksList } from "../bookmarks/BookmarksList.js";
import { ShortcutsOverlay } from "../layout/ShortcutsOverlay.js";
import { useConversationSearch } from "../../hooks/useConversationSearch.js";
import { useKeyboardShortcuts } from "../../hooks/useKeyboardShortcuts.js";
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

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } =
    useSessionMessages(sessionId);
  const { data: bookmarks = [], refetch: refetchBookmarks } = useBookmarks(sessionId);

  const allMessages = useMemo(() => {
    if (!data) return [];
    return data.pages.flatMap((p) => p.items);
  }, [data]);

  const rows = useMemo(() => buildRows(allMessages), [allMessages]);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 120,
    overscan: 5,
    measureElement: (el) => el.getBoundingClientRect().height,
  });

  const scrollToIndex = useCallback(
    (index: number) => {
      // Find row index for message index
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

  // Re-measure when filter or search changes
  useEffect(() => { virtualizer.measure(); }, [visibleContentTypes, virtualizer]);

  // Infinite scroll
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

  // Build bookmark map: messageId -> BookmarkRecord
  const bookmarkMap = useMemo(() => {
    const map = new Map<number, BookmarkRecord>();
    for (const bm of bookmarks) map.set(bm.message_id, bm);
    return map;
  }, [bookmarks]);

  // Find active match message ID for highlighting
  const activeMatchMessageId = matches[currentMatchIndex]?.messageId ?? null;

  if (isLoading) return <LoadingState />;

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
      />
      <ContentTypeFilter
        extraActions={
          <button
            onClick={() => setBookmarksPanelOpen(!bookmarksPanelOpen)}
            title="Bookmarks panel"
            style={{
              background: bookmarksPanelOpen ? "var(--accent-secondary)" : "transparent",
              border: "1px solid var(--border-default)",
              borderRadius: "2px",
              color: bookmarksPanelOpen ? "var(--text-primary)" : "var(--text-muted)",
              cursor: "pointer",
              fontSize: "var(--text-xs)",
              fontFamily: "var(--font-mono)",
              padding: "2px 8px",
            }}
          >
            ◆ Bookmarks
          </button>
        }
      />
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
      </div>

      {shortcutsOverlayOpen && (
        <ShortcutsOverlay onClose={() => setShortcutsOverlayOpen(false)} />
      )}
    </div>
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

function LoadingState(): React.ReactElement {
  return (
    <div style={{
      flex: 1,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      color: "var(--text-muted)",
      fontSize: "var(--text-sm)",
    }}>
      Loading conversation...
    </div>
  );
}
