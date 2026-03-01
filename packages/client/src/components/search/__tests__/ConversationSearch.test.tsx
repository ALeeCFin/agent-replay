import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ConversationSearch } from "../ConversationSearch.js";

function renderSearch(overrides: Partial<Parameters<typeof ConversationSearch>[0]> = {}) {
  const defaults = {
    searchTerm: "",
    onSearchChange: vi.fn(),
    currentMatchIndex: 0,
    totalMatches: 0,
    onNext: vi.fn(),
    onPrev: vi.fn(),
    onClose: vi.fn(),
  };
  return render(<ConversationSearch {...defaults} {...overrides} />);
}

describe("ConversationSearch", () => {
  it("renders the search input", () => {
    renderSearch();
    expect(screen.getByTestId("search-input")).toBeDefined();
  });

  it("shows no match counter when search is empty", () => {
    renderSearch({ searchTerm: "", totalMatches: 0 });
    const count = screen.getByTestId("search-count");
    expect(count.textContent).toBe("");
  });

  it("shows 'No matches' when searchTerm is non-empty but no results", () => {
    renderSearch({ searchTerm: "xyz", totalMatches: 0 });
    expect(screen.getByTestId("search-count").textContent).toBe("No matches");
  });

  it("shows '1 of 5 matches' format", () => {
    renderSearch({ searchTerm: "hello", currentMatchIndex: 0, totalMatches: 5 });
    expect(screen.getByTestId("search-count").textContent).toBe("1 of 5 matches");
  });

  it("shows '3 of 17 matches' format", () => {
    renderSearch({ searchTerm: "foo", currentMatchIndex: 2, totalMatches: 17 });
    expect(screen.getByTestId("search-count").textContent).toBe("3 of 17 matches");
  });

  it("calls onSearchChange when user types", () => {
    const onSearchChange = vi.fn();
    renderSearch({ onSearchChange });
    const input = screen.getByTestId("search-input");
    fireEvent.change(input, { target: { value: "hello" } });
    expect(onSearchChange).toHaveBeenCalledWith("hello");
  });

  it("calls onNext on Enter key", () => {
    const onNext = vi.fn();
    renderSearch({ searchTerm: "foo", totalMatches: 3, onNext });
    const input = screen.getByTestId("search-input");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onNext).toHaveBeenCalled();
  });

  it("calls onPrev on Shift+Enter", () => {
    const onPrev = vi.fn();
    renderSearch({ searchTerm: "foo", totalMatches: 3, onPrev });
    const input = screen.getByTestId("search-input");
    fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
    expect(onPrev).toHaveBeenCalled();
  });

  it("calls onClose on Escape", () => {
    const onClose = vi.fn();
    renderSearch({ onClose });
    const input = screen.getByTestId("search-input");
    fireEvent.keyDown(input, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });

  it("calls onClose when close button clicked", () => {
    const onClose = vi.fn();
    renderSearch({ onClose });
    fireEvent.click(screen.getByTestId("search-close"));
    expect(onClose).toHaveBeenCalled();
  });

  it("calls onNext when down arrow pressed", () => {
    const onNext = vi.fn();
    renderSearch({ searchTerm: "test", totalMatches: 5, onNext });
    const input = screen.getByTestId("search-input");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(onNext).toHaveBeenCalled();
  });

  it("calls onPrev when up arrow pressed", () => {
    const onPrev = vi.fn();
    renderSearch({ searchTerm: "test", totalMatches: 5, onPrev });
    const input = screen.getByTestId("search-input");
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(onPrev).toHaveBeenCalled();
  });
});
