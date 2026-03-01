import React, { useEffect, useRef } from "react";

interface ConversationSearchProps {
  searchTerm: string;
  onSearchChange: (term: string) => void;
  currentMatchIndex: number;
  totalMatches: number;
  onNext: () => void;
  onPrev: () => void;
  onClose: () => void;
}

export function ConversationSearch({
  searchTerm,
  onSearchChange,
  currentMatchIndex,
  totalMatches,
  onNext,
  onPrev,
  onClose,
}: ConversationSearchProps): React.ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      onClose();
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (e.shiftKey) onPrev();
      else onNext();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      onNext();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      onPrev();
    }
  }

  const matchLabel =
    totalMatches === 0
      ? "No matches"
      : `${currentMatchIndex + 1} of ${totalMatches} matches`;

  return (
    <div
      style={{
        position: "absolute",
        top: "8px",
        right: "16px",
        zIndex: 50,
        background: "var(--bg-elevated)",
        border: "1px solid var(--border-default)",
        borderRadius: "2px",
        padding: "6px 12px",
        display: "flex",
        alignItems: "center",
        gap: "8px",
        boxShadow: "0 4px 12px rgba(0, 0, 0, 0.4)",
      }}
      data-testid="conversation-search"
    >
      <input
        ref={inputRef}
        value={searchTerm}
        onChange={(e) => onSearchChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Search messages..."
        style={{
          background: "transparent",
          border: "none",
          color: "var(--text-primary)",
          fontFamily: "var(--font-body)",
          fontSize: "var(--text-base)",
          outline: "none",
          width: "200px",
        }}
        data-testid="search-input"
      />
      <span
        style={{
          fontFamily: "var(--font-mono)",
          fontSize: "var(--text-xs)",
          color: "var(--text-secondary)",
          fontVariantNumeric: "tabular-nums",
          whiteSpace: "nowrap",
        }}
        data-testid="search-count"
      >
        {searchTerm ? matchLabel : ""}
      </span>
      <button
        onClick={onPrev}
        disabled={totalMatches === 0}
        title="Previous match (Shift+Enter)"
        style={navBtnStyle}
      >
        ▲
      </button>
      <button
        onClick={onNext}
        disabled={totalMatches === 0}
        title="Next match (Enter)"
        style={navBtnStyle}
      >
        ▼
      </button>
      <button
        onClick={onClose}
        title="Close (Esc)"
        style={{
          ...navBtnStyle,
          marginLeft: "4px",
          color: "var(--text-muted)",
        }}
        data-testid="search-close"
      >
        ✕
      </button>
    </div>
  );
}

const navBtnStyle: React.CSSProperties = {
  background: "transparent",
  border: "1px solid var(--border-default)",
  borderRadius: "2px",
  color: "var(--text-secondary)",
  cursor: "pointer",
  fontSize: "10px",
  padding: "2px 6px",
  lineHeight: 1,
};
