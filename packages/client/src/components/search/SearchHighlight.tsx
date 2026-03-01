import React from "react";

interface SearchHighlightProps {
  text: string;
  searchTerm: string;
  isActiveMatch?: boolean;
}

/**
 * Wraps matched text segments in yellow-highlighted spans.
 * Used inside message text rendering to show search results.
 */
export function SearchHighlight({
  text,
  searchTerm,
  isActiveMatch = false,
}: SearchHighlightProps): React.ReactElement {
  if (!searchTerm || searchTerm.length === 0) {
    return <>{text}</>;
  }

  const segments = splitBySearchTerm(text, searchTerm);

  return (
    <>
      {segments.map((seg, i) =>
        seg.matched ? (
          <mark
            key={i}
            style={{
              background: isActiveMatch
                ? "var(--color-search-active)"
                : "var(--color-search-match)",
              color: "var(--text-primary)",
              borderRadius: "1px",
              outline: isActiveMatch ? "1px solid var(--color-warning)" : "none",
              padding: "0 1px",
            }}
          >
            {seg.text}
          </mark>
        ) : (
          <span key={i}>{seg.text}</span>
        )
      )}
    </>
  );
}

interface TextSegment {
  text: string;
  matched: boolean;
}

function splitBySearchTerm(text: string, searchTerm: string): TextSegment[] {
  if (!searchTerm) return [{ text, matched: false }];
  const lowerText = text.toLowerCase();
  const lowerTerm = searchTerm.toLowerCase();
  const segments: TextSegment[] = [];
  let pos = 0;

  while (pos <= text.length) {
    const idx = lowerText.indexOf(lowerTerm, pos);
    if (idx === -1) {
      if (pos < text.length) {
        segments.push({ text: text.slice(pos), matched: false });
      }
      break;
    }
    if (idx > pos) {
      segments.push({ text: text.slice(pos, idx), matched: false });
    }
    segments.push({ text: text.slice(idx, idx + searchTerm.length), matched: true });
    pos = idx + searchTerm.length;
  }

  return segments;
}
