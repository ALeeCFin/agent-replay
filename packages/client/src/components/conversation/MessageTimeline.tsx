import React, { useRef, useCallback } from "react";
import { useTimeline } from "../../api/hooks.js";
import { ErrorTimelineMarkers } from "../errors/ErrorTimeline.js";
import type { TimelineMarker, BookmarkRecord, DetectedErrorRecord } from "@claude-replay/shared";

const BOOKMARK_COLOR_MAP: Record<string, string> = {
  yellow: "var(--color-bookmark-yellow)",
  red: "var(--color-bookmark-red)",
  green: "var(--color-bookmark-green)",
  blue: "var(--color-bookmark-blue)",
};

interface MessageTimelineProps {
  sessionId: number;
  onJumpToMessage: (sequenceNum: number) => void;
  bookmarks?: BookmarkRecord[];
  errors?: DetectedErrorRecord[];
}

export function MessageTimeline({
  sessionId,
  onJumpToMessage,
  bookmarks = [],
  errors = [],
}: MessageTimelineProps): React.ReactElement {
  const { data: markers } = useTimeline(sessionId);
  const trackRef = useRef<HTMLDivElement>(null);

  const handleTrackClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!markers || markers.length === 0 || !trackRef.current) return;
      const rect = trackRef.current.getBoundingClientRect();
      const ratio = (e.clientX - rect.left) / rect.width;
      const idx = Math.round(ratio * (markers.length - 1));
      const clamped = Math.max(0, Math.min(markers.length - 1, idx));
      onJumpToMessage(markers[clamped].sequenceNum);
    },
    [markers, onJumpToMessage]
  );

  if (!markers || markers.length === 0) {
    return (
      <div style={{
        height: "var(--timeline-height)",
        background: "var(--bg-secondary)",
        borderBottom: "1px solid var(--border-default)",
      }} />
    );
  }

  const messageIdToPosition = new Map<number, number>();
  markers.forEach((m, i) => {
    messageIdToPosition.set(m.messageId, i / Math.max(1, markers.length - 1));
  });

  return (
    <div style={{
      height: "var(--timeline-height)",
      background: "var(--bg-secondary)",
      borderBottom: "1px solid var(--border-default)",
      display: "flex",
      alignItems: "center",
      padding: "0 16px",
    }}>
      <div
        ref={trackRef}
        onClick={handleTrackClick}
        style={{
          flex: 1,
          height: "4px",
          background: "var(--border-default)",
          borderRadius: "2px",
          position: "relative",
          cursor: "pointer",
        }}
      >
        {markers.map((marker, i) => (
          <TimelineMarkerDot
            key={marker.messageId}
            marker={marker}
            position={i / Math.max(1, markers.length - 1)}
            onClick={() => onJumpToMessage(marker.sequenceNum)}
          />
        ))}
        {bookmarks.map((bm) => {
          const pos = messageIdToPosition.get(bm.message_id);
          if (pos === undefined) return null;
          return (
            <BookmarkDiamond
              key={bm.id}
              position={pos}
              color={BOOKMARK_COLOR_MAP[bm.color] ?? "var(--color-bookmark-yellow)"}
              note={bm.note ?? undefined}
            />
          );
        })}
        <ErrorTimelineMarkers
          errors={errors}
          markers={markers}
          onJumpToMessage={onJumpToMessage}
        />
      </div>
    </div>
  );
}

interface TimelineMarkerDotProps {
  marker: TimelineMarker;
  position: number;
  onClick: () => void;
}

function TimelineMarkerDot({ marker, position, onClick }: TimelineMarkerDotProps): React.ReactElement {
  const color = marker.hasError
    ? "var(--color-error)"
    : marker.type === "user"
    ? "var(--color-user)"
    : "var(--color-assistant)";

  const height = marker.hasError ? "10px" : "8px";

  return (
    <button
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      title={`Message at ${new Date(marker.timestamp).toLocaleTimeString()}`}
      style={{
        position: "absolute",
        left: `${position * 100}%`,
        transform: "translateX(-50%)",
        width: "2px",
        height,
        background: color,
        border: "none",
        cursor: "pointer",
        padding: 0,
        bottom: "100%",
        marginBottom: "2px",
        transition: "transform var(--duration-fast) ease",
      }}
    />
  );
}

interface BookmarkDiamondProps {
  position: number;
  color: string;
  note?: string;
}

function BookmarkDiamond({ position, color, note }: BookmarkDiamondProps): React.ReactElement {
  return (
    <div
      title={note ? `Bookmark: ${note}` : "Bookmark"}
      style={{
        position: "absolute",
        left: `${position * 100}%`,
        transform: "translateX(-50%) rotate(45deg)",
        width: "6px",
        height: "6px",
        background: color,
        top: "-10px",
        pointerEvents: "none",
      }}
    />
  );
}
