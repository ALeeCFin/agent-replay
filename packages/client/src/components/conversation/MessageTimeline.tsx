import React, { useRef, useCallback } from "react";
import { useTimeline } from "../../api/hooks.js";
import type { TimelineMarker } from "@claude-replay/shared";

interface MessageTimelineProps {
  sessionId: number;
  onJumpToMessage: (sequenceNum: number) => void;
}

export function MessageTimeline({
  sessionId,
  onJumpToMessage,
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
      <div
        style={{
          height: "var(--timeline-height)",
          background: "var(--bg-secondary)",
          borderBottom: "1px solid var(--border-default)",
        }}
      />
    );
  }

  return (
    <div
      style={{
        height: "var(--timeline-height)",
        background: "var(--bg-secondary)",
        borderBottom: "1px solid var(--border-default)",
        display: "flex",
        alignItems: "center",
        padding: "0 16px",
      }}
    >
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
      </div>
    </div>
  );
}

interface TimelineMarkerDotProps {
  marker: TimelineMarker;
  position: number;
  onClick: () => void;
}

function TimelineMarkerDot({
  marker,
  position,
  onClick,
}: TimelineMarkerDotProps): React.ReactElement {
  const color = marker.hasError
    ? "var(--color-error)"
    : marker.type === "user"
    ? "var(--color-user)"
    : "var(--color-assistant)";

  const height = marker.hasError ? "10px" : marker.type === "user" ? "8px" : "8px";

  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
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
