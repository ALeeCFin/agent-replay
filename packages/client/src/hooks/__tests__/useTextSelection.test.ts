import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useTextSelection } from "../useTextSelection.js";
import { useSelectionStore } from "../../stores/selection-store.js";

describe("useTextSelection", () => {
  beforeEach(() => {
    useSelectionStore.getState().clearSelection();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("clears selection when mouseup fires with collapsed selection", () => {
    useSelectionStore.getState().setSelectedText("old text", [1]);
    renderHook(() => useTextSelection());

    const mockSelection = { isCollapsed: true, toString: () => "", rangeCount: 0, getRangeAt: vi.fn() };
    vi.spyOn(window, "getSelection").mockReturnValue(mockSelection as unknown as Selection);

    act(() => {
      document.dispatchEvent(new MouseEvent("mouseup"));
    });

    expect(useSelectionStore.getState().selectedText).toBe("");
  });

  it("clears selection when text is empty", () => {
    useSelectionStore.getState().setSelectedText("old text", [1]);
    renderHook(() => useTextSelection());

    const mockSelection = { isCollapsed: false, toString: () => "  ", rangeCount: 0, getRangeAt: vi.fn() };
    vi.spyOn(window, "getSelection").mockReturnValue(mockSelection as unknown as Selection);

    act(() => {
      document.dispatchEvent(new MouseEvent("mouseup"));
    });

    expect(useSelectionStore.getState().selectedText).toBe("");
  });

  it("stores selected text and message IDs when selection is within a message element", () => {
    renderHook(() => useTextSelection());

    const el = document.createElement("div");
    el.setAttribute("data-message-id", "42");
    const textNode = document.createTextNode("hello world");
    el.appendChild(textNode);
    document.body.appendChild(el);

    const range = document.createRange();
    range.selectNodeContents(el);

    const mockSelection = {
      isCollapsed: false,
      toString: () => "hello world",
      rangeCount: 1,
      getRangeAt: (_i: number) => range,
    };
    vi.spyOn(window, "getSelection").mockReturnValue(mockSelection as unknown as Selection);

    act(() => {
      document.dispatchEvent(new MouseEvent("mouseup"));
    });

    const state = useSelectionStore.getState();
    expect(state.selectedText).toBe("hello world");
    expect(state.selectedMessageIds).toContain(42);

    document.body.removeChild(el);
  });

  it("does not clear selection when mouseup fires outside message elements", () => {
    useSelectionStore.getState().setSelectedText("keep this", [5]);
    renderHook(() => useTextSelection());

    const externalEl = document.createElement("div");
    const textNode = document.createTextNode("external text");
    externalEl.appendChild(textNode);
    document.body.appendChild(externalEl);

    const range = document.createRange();
    range.selectNodeContents(externalEl);

    const mockSelection = {
      isCollapsed: false,
      toString: () => "external text",
      rangeCount: 1,
      getRangeAt: (_i: number) => range,
    };
    vi.spyOn(window, "getSelection").mockReturnValue(mockSelection as unknown as Selection);

    act(() => {
      document.dispatchEvent(new MouseEvent("mouseup"));
    });

    // Selection outside message — should NOT overwrite existing
    expect(useSelectionStore.getState().selectedText).toBe("keep this");
    document.body.removeChild(externalEl);
  });
});
