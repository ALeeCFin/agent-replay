import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import { ThinkingBlock } from "../ThinkingBlock.js";
import { useLayoutStore, ALL_TYPES } from "../../../stores/layout-store.js";
import type { ContentBlockRecord } from "@claude-replay/shared";

const makeThinkingBlock = (text: string): ContentBlockRecord => ({
  id: 1,
  message_id: 1,
  block_index: 0,
  block_type: "thinking",
  text_content: null,
  thinking_text: text,
  tool_name: null,
  tool_input_json: null,
  tool_use_id: null,
  tool_result_content: null,
  is_error: 0,
});

function setupStore() {
  useLayoutStore.setState({ visibleContentTypes: new Set(ALL_TYPES) });
}

describe("ThinkingBlock", () => {
  it("renders with Thinking label visible", () => {
    setupStore();
    const block = makeThinkingBlock("Some thinking text");
    render(<ThinkingBlock block={block} />);
    // ContentTag renders "Thinking"
    expect(screen.getByText(/^thinking$/i)).toBeTruthy();
  });

  it("shows collapse arrow indicator when collapsed", () => {
    setupStore();
    const block = makeThinkingBlock("Some content");
    render(<ThinkingBlock block={block} />);
    expect(screen.getByText("▼")).toBeTruthy();
  });

  it("shows expand arrow indicator when expanded", () => {
    setupStore();
    const block = makeThinkingBlock("Some content");
    render(<ThinkingBlock block={block} />);

    const toggle = screen.getByTestId("thinking-toggle");
    fireEvent.click(toggle);

    expect(screen.getByText("▲")).toBeTruthy();
    expect(screen.queryByText("▼")).toBeNull();
  });

  it("expands when clicked to show expanded content area", () => {
    setupStore();
    // Use unique marker text
    const uniqueMarker = "UNIQUE_EXPAND_MARKER_XYZ";
    const block = makeThinkingBlock(uniqueMarker);
    render(<ThinkingBlock block={block} />);

    // Before click: unique marker not visible in expanded area
    // (it may appear in truncated preview, but let's check the pre-wrap container)
    // Click to expand
    const toggle = screen.getByTestId("thinking-toggle");
    fireEvent.click(toggle);

    // After expanding, marker should be visible in the expanded div
    expect(screen.getByText(uniqueMarker)).toBeTruthy();
  });

  it("collapses again when clicked a second time", () => {
    setupStore();
    const uniqueMarker = "COLLAPSE_TEST_MARKER_ABC";
    const block = makeThinkingBlock(uniqueMarker);
    render(<ThinkingBlock block={block} />);

    const toggle = screen.getByTestId("thinking-toggle");
    // Expand
    fireEvent.click(toggle);
    expect(screen.getByText("▲")).toBeTruthy();

    // Collapse
    fireEvent.click(toggle);
    expect(screen.getByText("▼")).toBeTruthy();
    expect(screen.queryByText("▲")).toBeNull();
  });

  it("has purple/muted left border styling", () => {
    setupStore();
    const block = makeThinkingBlock("Some thinking");
    const { container } = render(<ThinkingBlock block={block} />);

    const wrapper = container.firstChild as HTMLElement;
    expect(wrapper.style.borderLeft).toContain("var(--color-thinking)");
  });
});
