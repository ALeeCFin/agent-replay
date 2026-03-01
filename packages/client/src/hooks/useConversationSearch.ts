import { useState, useCallback, useRef, useEffect } from "react";
import type { MessageRecord } from "@claude-replay/shared";

export interface SearchMatch {
  messageId: number;
  messageIndex: number;
  blockIndex: number;
  startOffset: number;
  endOffset: number;
  text: string;
}

interface UseConversationSearchResult {
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  matches: SearchMatch[];
  currentMatchIndex: number;
  totalMatches: number;
  isSearchOpen: boolean;
  openSearch: () => void;
  closeSearch: () => void;
  nextMatch: () => void;
  prevMatch: () => void;
}

function buildSearchableText(message: MessageRecord): string {
  const parts: string[] = [];
  if (message.content_text) parts.push(message.content_text);
  for (const block of message.content_blocks) {
    if (block.text_content) parts.push(block.text_content);
    if (block.thinking_text) parts.push(block.thinking_text);
    if (block.tool_result_content) parts.push(block.tool_result_content);
  }
  return parts.join("\n");
}

function findMatchesInMessage(
  message: MessageRecord,
  messageIndex: number,
  term: string
): SearchMatch[] {
  const results: SearchMatch[] = [];
  const lowerTerm = term.toLowerCase();
  const text = buildSearchableText(message).toLowerCase();
  let pos = 0;
  while (pos < text.length) {
    const idx = text.indexOf(lowerTerm, pos);
    if (idx === -1) break;
    results.push({
      messageId: message.id,
      messageIndex,
      blockIndex: -1,
      startOffset: idx,
      endOffset: idx + term.length,
      text: term,
    });
    pos = idx + 1;
  }
  return results;
}

export function useConversationSearch(
  messages: MessageRecord[],
  onScrollToIndex: (index: number) => void
): UseConversationSearchResult {
  const [searchTerm, setSearchTermRaw] = useState("");
  const [debouncedTerm, setDebouncedTerm] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [currentMatchIndex, setCurrentMatchIndex] = useState(0);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setSearchTerm = useCallback((term: string) => {
    setSearchTermRaw(term);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedTerm(term), 150);
  }, []);

  useEffect(() => {
    setCurrentMatchIndex(0);
  }, [debouncedTerm]);

  const matches: SearchMatch[] = [];
  if (debouncedTerm.length >= 1) {
    for (let i = 0; i < messages.length; i++) {
      const found = findMatchesInMessage(messages[i], i, debouncedTerm);
      matches.push(...found);
    }
  }

  const openSearch = useCallback(() => setIsSearchOpen(true), []);

  const closeSearch = useCallback(() => {
    setIsSearchOpen(false);
    setSearchTermRaw("");
    setDebouncedTerm("");
  }, []);

  const nextMatch = useCallback(() => {
    if (matches.length === 0) return;
    const next = (currentMatchIndex + 1) % matches.length;
    setCurrentMatchIndex(next);
    onScrollToIndex(matches[next].messageIndex);
  }, [matches, currentMatchIndex, onScrollToIndex]);

  const prevMatch = useCallback(() => {
    if (matches.length === 0) return;
    const prev = (currentMatchIndex - 1 + matches.length) % matches.length;
    setCurrentMatchIndex(prev);
    onScrollToIndex(matches[prev].messageIndex);
  }, [matches, currentMatchIndex, onScrollToIndex]);

  return {
    searchTerm,
    setSearchTerm,
    matches,
    currentMatchIndex,
    totalMatches: matches.length,
    isSearchOpen,
    openSearch,
    closeSearch,
    nextMatch,
    prevMatch,
  };
}
