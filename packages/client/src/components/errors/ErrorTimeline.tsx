import React from "react";
import type { DetectedErrorRecord } from "@claude-replay/shared";
import type { TimelineMarker } from "@claude-replay/shared";

interface ErrorTimelineMarkersProps {
  errors: DetectedErrorRecord[];
  markers: TimelineMarker[];
  onJumpToMessage: (sequenceNum: number) => void;
}

export function ErrorTimelineMarkers({
  errors,
  markers,
  onJumpToMessage,
}: ErrorTimelineMarkersProps): React.ReactElement {
  if (errors.length === 0 || markers.length === 0) {
    return <></>;
  }

  const totalMarkers = markers.length;
  const sequenceToPosition = new Map<number, number>();
  markers.forEach((m, i) => {
    sequenceToPosition.set(m.sequenceNum, i / Math.max(1, totalMarkers - 1));
  });

  const errorsBySeq = new Map<number, DetectedErrorRecord>();
  for (const err of errors) {
    errorsBySeq.set(err.sequence_num, err);
  }

  const uniqueSeqs = Array.from(errorsBySeq.keys());

  return (
    <>
      {uniqueSeqs.map((seqNum) => {
        const pos = sequenceToPosition.get(seqNum);
        if (pos === undefined) return null;
        const err = errorsBySeq.get(seqNum);
        return (
          <button
            key={seqNum}
            onClick={(e) => {
              e.stopPropagation();
              onJumpToMessage(seqNum);
            }}
            title={err?.summary ?? "Error"}
            aria-label={`Jump to error: ${err?.summary ?? ""}`}
            style={{
              position: "absolute",
              left: `${pos * 100}%`,
              transform: "translateX(-50%)",
              width: "2px",
              height: "10px",
              background: "var(--color-error)",
              border: "none",
              cursor: "pointer",
              padding: 0,
              bottom: "100%",
              marginBottom: "2px",
              animation: "errorMarkerIn var(--duration-slow) ease forwards",
            }}
          />
        );
      })}
    </>
  );
}
