import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useConversationSearch } from "../useConversationSearch.js";
import type { MessageRecord, ContentBlockRecord } from "@claude-replay/shared";

function makeMessage(id: number, text: string, type: "user" | "assistant" = "assistant"): MessageRecord {
  return {
    id,
    session_id: 1,
    message_api_id: null,
    uuid: `uuid-${id}`,
    parent_uuid: null,
    type,
    role: type,
    sequence_num: id,
    timestamp: new Date().toISOString(),
    content_text: text,
    content_json: null,
    model: null,
    is_sidechain: 0,
    cwd: null,
    git_branch: null,
    input_tokens: null,
    output_tokens: null,
    cache_read_tokens: null,
    cache_creation_tokens: null,
    content_blocks: [] as ContentBlockRecord[],
  };
}

describe("useConversationSearch", () => {
  let messages: MessageRecord[];
  let scrollToIndex: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    messages = [
      makeMessage(1, "Hello world from the user"),
      makeMessage(2, "Hello world response from assistant"),
      makeMessage(3, "Another message with no hello"),
    ];
    scrollToIndex = vi.fn();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("starts closed with empty search term", () => {
    const { result } = renderHook(() =>
      useConversationSearch(messages, scrollToIndex)
    );
    expect(result.current.isSearchOpen).toBe(false);
    expect(result.current.searchTerm).toBe("");
    expect(result.current.totalMatches).toBe(0);
  });

  it("opens search via openSearch()", () => {
    const { result } = renderHook(() =>
      useConversationSearch(messages, scrollToIndex)
    );
    act(() => result.current.openSearch());
    expect(result.current.isSearchOpen).toBe(true);
  });

  it("closes and clears on closeSearch()", () => {
    const { result } = renderHook(() =>
      useConversationSearch(messages, scrollToIndex)
    );
    act(() => {
      result.current.openSearch();
      result.current.setSearchTerm("hello");
    });
    act(() => { vi.advanceTimersByTime(200); });
    act(() => result.current.closeSearch());
    expect(result.current.isSearchOpen).toBe(false);
    expect(result.current.searchTerm).toBe("");
  });

  it("finds matches after debounce", () => {
    const { result } = renderHook(() =>
      useConversationSearch(messages, scrollToIndex)
    );
    act(() => result.current.setSearchTerm("hello"));
    act(() => { vi.advanceTimersByTime(200); });
    expect(result.current.totalMatches).toBeGreaterThan(0);
  });

  it("debounces at 150ms — no matches before debounce fires", () => {
    const { result } = renderHook(() =>
      useConversationSearch(messages, scrollToIndex)
    );
    act(() => result.current.setSearchTerm("hello"));
    act(() => { vi.advanceTimersByTime(100); });
    expect(result.current.totalMatches).toBe(0);
  });

  it("counts correct number of matches for 'hello world'", () => {
    const { result } = renderHook(() =>
      useConversationSearch(messages, scrollToIndex)
    );
    act(() => result.current.setSearchTerm("hello world"));
    act(() => { vi.advanceTimersByTime(200); });
    // "hello world" appears twice: in msg1 and msg2
    expect(result.current.totalMatches).toBe(2);
  });

  it("nextMatch advances currentMatchIndex", () => {
    const { result } = renderHook(() =>
      useConversationSearch(messages, scrollToIndex)
    );
    act(() => result.current.setSearchTerm("hello"));
    act(() => { vi.advanceTimersByTime(200); });
    const initial = result.current.currentMatchIndex;
    act(() => result.current.nextMatch());
    expect(result.current.currentMatchIndex).toBe(initial + 1);
  });

  it("prevMatch wraps around to last match", () => {
    const { result } = renderHook(() =>
      useConversationSearch(messages, scrollToIndex)
    );
    act(() => result.current.setSearchTerm("hello"));
    act(() => { vi.advanceTimersByTime(200); });
    act(() => result.current.prevMatch());
    expect(result.current.currentMatchIndex).toBe(result.current.totalMatches - 1);
  });

  it("calls scrollToIndex when navigating matches", () => {
    const { result } = renderHook(() =>
      useConversationSearch(messages, scrollToIndex)
    );
    act(() => result.current.setSearchTerm("hello"));
    act(() => { vi.advanceTimersByTime(200); });
    act(() => result.current.nextMatch());
    expect(scrollToIndex).toHaveBeenCalled();
  });

  it("returns empty matches for no results", () => {
    const { result } = renderHook(() =>
      useConversationSearch(messages, scrollToIndex)
    );
    act(() => result.current.setSearchTerm("xyznotfound"));
    act(() => { vi.advanceTimersByTime(200); });
    expect(result.current.totalMatches).toBe(0);
  });

  it("is case-insensitive", () => {
    const { result } = renderHook(() =>
      useConversationSearch(messages, scrollToIndex)
    );
    act(() => result.current.setSearchTerm("HELLO"));
    act(() => { vi.advanceTimersByTime(200); });
    expect(result.current.totalMatches).toBeGreaterThan(0);
  });
});
