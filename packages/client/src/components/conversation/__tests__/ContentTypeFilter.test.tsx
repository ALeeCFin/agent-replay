import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import { ContentTypeFilter } from "../ContentTypeFilter.js";
import { useLayoutStore, ALL_TYPES } from "../../../stores/layout-store.js";

function resetStore() {
  useLayoutStore.setState({
    visibleContentTypes: new Set(ALL_TYPES),
  });
}

describe("ContentTypeFilter", () => {
  beforeEach(() => {
    resetStore();
  });

  it("renders all 7 content type chips", () => {
    render(<ContentTypeFilter />);
    const buttons = screen.getAllByRole("button");
    // 7 filter chips
    expect(buttons.length).toBeGreaterThanOrEqual(7);
  });

  it("renders Thinking chip", () => {
    render(<ContentTypeFilter />);
    expect(screen.getByText(/thinking/i)).toBeTruthy();
  });

  it("renders Tool Use chip", () => {
    render(<ContentTypeFilter />);
    expect(screen.getByText(/tool use/i)).toBeTruthy();
  });

  it("clicking a chip toggles its aria-pressed state", () => {
    render(<ContentTypeFilter />);
    const thinkingBtn = screen
      .getAllByRole("button")
      .find((b) => b.textContent?.toLowerCase().includes("thinking"));

    expect(thinkingBtn).toBeDefined();
    // Initially active (aria-pressed=true)
    expect(thinkingBtn?.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(thinkingBtn!);
    expect(thinkingBtn?.getAttribute("aria-pressed")).toBe("false");
  });

  it("clicking a chip updates the layout store", () => {
    render(<ContentTypeFilter />);
    const thinkingBtn = screen
      .getAllByRole("button")
      .find((b) => b.textContent?.toLowerCase().includes("thinking"));

    fireEvent.click(thinkingBtn!);

    const { visibleContentTypes } = useLayoutStore.getState();
    expect(visibleContentTypes.has("thinking")).toBe(false);
  });

  it("clicking a deactivated chip re-enables it", () => {
    render(<ContentTypeFilter />);
    const thinkingBtn = screen
      .getAllByRole("button")
      .find((b) => b.textContent?.toLowerCase().includes("thinking"));

    fireEvent.click(thinkingBtn!);
    fireEvent.click(thinkingBtn!);

    const { visibleContentTypes } = useLayoutStore.getState();
    expect(visibleContentTypes.has("thinking")).toBe(true);
  });
});
