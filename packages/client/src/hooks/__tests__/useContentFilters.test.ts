import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useContentFilters } from "../useContentFilters.js";
import { useLayoutStore } from "../../stores/layout-store.js";
import type { ContentBlockRecord } from "@claude-replay/shared";

function resetStore() {
  useLayoutStore.setState({
    visibleContentTypes: new Set([
      "thinking",
      "tool_use",
      "tool_result",
      "text",
      "user",
      "code",
      "tokens",
    ] as const),
  });
}

const makeBlock = (type: ContentBlockRecord["block_type"], id = 1): ContentBlockRecord => ({
  id,
  message_id: 1,
  block_index: 0,
  block_type: type,
  text_content: null,
  thinking_text: null,
  tool_name: null,
  tool_input_json: null,
  tool_use_id: null,
  tool_result_content: null,
  is_error: 0,
});

describe("useContentFilters", () => {
  beforeEach(() => {
    resetStore();
  });

  it("isVisible returns true for visible types", () => {
    const { result } = renderHook(() => useContentFilters());
    expect(result.current.isVisible("thinking")).toBe(true);
    expect(result.current.isVisible("tool_use")).toBe(true);
  });

  it("isVisible returns false after toggleType", () => {
    const { result } = renderHook(() => useContentFilters());
    act(() => {
      result.current.toggleType("thinking");
    });
    expect(result.current.isVisible("thinking")).toBe(false);
  });

  it("toggleType re-enables a disabled type", () => {
    const { result } = renderHook(() => useContentFilters());
    act(() => {
      result.current.toggleType("thinking");
    });
    act(() => {
      result.current.toggleType("thinking");
    });
    expect(result.current.isVisible("thinking")).toBe(true);
  });

  it("filteredBlocks filters out hidden block types", () => {
    const { result } = renderHook(() => useContentFilters());

    act(() => {
      result.current.toggleType("thinking");
    });

    const blocks: ContentBlockRecord[] = [
      makeBlock("thinking", 1),
      makeBlock("text", 2),
      makeBlock("tool_use", 3),
    ];

    const filtered = result.current.filteredBlocks(blocks);
    expect(filtered).toHaveLength(2);
    expect(filtered.find((b) => b.block_type === "thinking")).toBeUndefined();
  });

  it("filteredBlocks returns all blocks when all types are visible", () => {
    const { result } = renderHook(() => useContentFilters());

    const blocks: ContentBlockRecord[] = [
      makeBlock("thinking", 1),
      makeBlock("text", 2),
      makeBlock("tool_use", 3),
      makeBlock("tool_result", 4),
    ];

    const filtered = result.current.filteredBlocks(blocks);
    expect(filtered).toHaveLength(4);
  });
});
