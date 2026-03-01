import React, { useRef, useEffect, useMemo, useCallback } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useSessionMessages } from "../../api/hooks.js";
import { useLayoutStore } from "../../stores/layout-store.js";
import { MessageBubble } from "./MessageBubble.js";
import { TimeGapDivider } from "./TimeGapDivider.js";
import { ContentTypeFilter } from "./ContentTypeFilter.js";
import { MessageTimeline } from "./MessageTimeline.js";
import type { MessageRecord } from "@claude-replay/shared";

const GAP_THRESHOLD_MS = 30_000;

interface ConversationViewProps {
  sessionId: number;
}

type RowItem =
  | { kind: "message"; message: MessageRecord; index: number }
  | { kind: "gap"; gapMs: number; key: string };

export function ConversationView({ sessionId }: ConversationViewProps): React.ReactElement {
  const parentRef = useRef<HTMLDivElement>(null);
  const visibleContentTypes = useLayoutStore((s) => s.visibleContentTypes);

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } =
    useSessionMessages(sessionId);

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

  // Re-measure when filter changes
  useEffect(() => {
    virtualizer.measure();
  }, [visibleContentTypes, virtualizer]);

  // Infinite scroll: load next page when near bottom
  useEffect(() => {
    const [lastItem] = [...virtualizer.getVirtualItems()].reverse();
    if (!lastItem) return;
    if (lastItem.index >= rows.length - 10 && hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [virtualizer.getVirtualItems(), rows.length, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const scrollToIndex = useCallback(
    (index: number) => {
      virtualizer.scrollToIndex(index, { align: "center", behavior: "smooth" });
    },
    [virtualizer]
  );

  const handleTimelineJump = useCallback(
    (sequenceNum: number) => {
      const idx = allMessages.findIndex((m) => m.sequence_num === sequenceNum);
      if (idx >= 0) scrollToIndex(idx);
    },
    [allMessages, scrollToIndex]
  );

  if (isLoading) return <LoadingState />;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      <MessageTimeline sessionId={sessionId} onJumpToMessage={handleTimelineJump} />
      <ContentTypeFilter />
      <div
        ref={parentRef}
        style={{
          flex: 1,
          overflowY: "auto",
          background: "var(--bg-primary)",
        }}
      >
        <div
          style={{
            height: `${virtualizer.getTotalSize()}px`,
            width: "100%",
            position: "relative",
          }}
        >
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
    <div
      style={{
        flex: 1,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "var(--text-muted)",
        fontSize: "var(--text-sm)",
      }}
    >
      Loading conversation...
    </div>
  );
}
