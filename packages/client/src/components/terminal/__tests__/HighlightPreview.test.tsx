import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { HighlightPreview } from "../HighlightPreview.js";
import { useSelectionStore } from "../../../stores/selection-store.js";

describe("HighlightPreview", () => {
  beforeEach(() => {
    act(() => {
      useSelectionStore.getState().clearSelection();
    });
  });

  it("renders nothing when highlightedContent is empty", () => {
    const { container } = render(<HighlightPreview />);
    expect(container.firstChild).toBeNull();
  });

  it("renders the highlighted content when set", () => {
    act(() => {
      useSelectionStore.getState().setHighlightedContent("function foo() { return 42; }");
    });
    render(<HighlightPreview />);
    expect(screen.getByText("function foo() { return 42; }")).toBeTruthy();
  });

  it("renders the 'Staged Context' label", () => {
    act(() => {
      useSelectionStore.getState().setHighlightedContent("some text");
    });
    render(<HighlightPreview />);
    expect(screen.getByText("Staged Context")).toBeTruthy();
  });

  it("renders a Clear button", () => {
    act(() => {
      useSelectionStore.getState().setHighlightedContent("some text");
    });
    render(<HighlightPreview />);
    expect(screen.getByRole("button", { name: /clear/i })).toBeTruthy();
  });

  it("clears highlighted content and selection when Clear is clicked", () => {
    act(() => {
      useSelectionStore.getState().setHighlightedContent("some text");
      useSelectionStore.getState().setSelectedText("raw", [1, 2]);
    });
    render(<HighlightPreview />);

    fireEvent.click(screen.getByRole("button", { name: /clear/i }));

    const state = useSelectionStore.getState();
    expect(state.highlightedContent).toBe("");
    expect(state.selectedText).toBe("");
    expect(state.selectedMessageIds).toHaveLength(0);
  });

  it("hides after content is cleared", () => {
    act(() => {
      useSelectionStore.getState().setHighlightedContent("some text");
    });
    const { rerender, container } = render(<HighlightPreview />);

    act(() => {
      useSelectionStore.getState().clearSelection();
    });
    rerender(<HighlightPreview />);

    expect(container.firstChild).toBeNull();
  });
});
