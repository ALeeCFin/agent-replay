import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { BookmarkButton } from "../BookmarkButton.js";
import type { BookmarkRecord } from "@claude-replay/shared";

// Mock fetch globally
const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

const mockBookmark: BookmarkRecord = {
  id: 1,
  session_id: 10,
  message_id: 42,
  message_id_end: null,
  note: "Important finding",
  color: "yellow",
  created_at: "2024-01-01T00:00:00Z",
};

describe("BookmarkButton", () => {
  beforeEach(() => {
    mockFetch.mockReset();
  });

  it("renders a bookmark button", () => {
    render(
      <BookmarkButton
        messageId={42}
        sessionId={10}
        bookmark={undefined}
        onBookmarkCreated={vi.fn()}
        onBookmarkDeleted={vi.fn()}
      />
    );
    expect(screen.getByTestId("bookmark-btn")).toBeDefined();
  });

  it("shows empty diamond icon when not bookmarked", () => {
    render(
      <BookmarkButton
        messageId={42}
        sessionId={10}
        bookmark={undefined}
        onBookmarkCreated={vi.fn()}
        onBookmarkDeleted={vi.fn()}
      />
    );
    expect(screen.getByTestId("bookmark-btn").textContent).toBe("◇");
  });

  it("shows filled diamond icon when bookmarked", () => {
    render(
      <BookmarkButton
        messageId={42}
        sessionId={10}
        bookmark={mockBookmark}
        onBookmarkCreated={vi.fn()}
        onBookmarkDeleted={vi.fn()}
      />
    );
    expect(screen.getByTestId("bookmark-btn").textContent).toBe("◆");
  });

  it("opens popover on click", () => {
    render(
      <BookmarkButton
        messageId={42}
        sessionId={10}
        bookmark={undefined}
        onBookmarkCreated={vi.fn()}
        onBookmarkDeleted={vi.fn()}
      />
    );
    fireEvent.click(screen.getByTestId("bookmark-btn"));
    expect(screen.getByTestId("annotation-popover")).toBeDefined();
  });

  it("shows existing note in popover when bookmarked", () => {
    render(
      <BookmarkButton
        messageId={42}
        sessionId={10}
        bookmark={mockBookmark}
        onBookmarkCreated={vi.fn()}
        onBookmarkDeleted={vi.fn()}
      />
    );
    fireEvent.click(screen.getByTestId("bookmark-btn"));
    const noteInput = screen.getByTestId("bookmark-note-input") as HTMLTextAreaElement;
    expect(noteInput.value).toBe("Important finding");
  });

  it("calls POST /api/bookmarks on save when no existing bookmark", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ id: 99, session_id: 10, message_id: 42, note: "new", color: "yellow", created_at: "2024-01-01T00:00:00Z", message_id_end: null }),
    });
    const onCreated = vi.fn();

    render(
      <BookmarkButton
        messageId={42}
        sessionId={10}
        bookmark={undefined}
        onBookmarkCreated={onCreated}
        onBookmarkDeleted={vi.fn()}
      />
    );
    fireEvent.click(screen.getByTestId("bookmark-btn"));
    fireEvent.click(screen.getByTestId("bookmark-save"));

    await vi.waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith("/api/bookmarks", expect.objectContaining({ method: "POST" }));
    });
  });

  it("calls DELETE /api/bookmarks/:id on delete", async () => {
    mockFetch.mockResolvedValueOnce({ ok: true, status: 204 });
    const onDeleted = vi.fn();

    render(
      <BookmarkButton
        messageId={42}
        sessionId={10}
        bookmark={mockBookmark}
        onBookmarkCreated={vi.fn()}
        onBookmarkDeleted={onDeleted}
      />
    );
    fireEvent.click(screen.getByTestId("bookmark-btn"));
    fireEvent.click(screen.getByTestId("bookmark-delete"));

    await vi.waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(`/api/bookmarks/${mockBookmark.id}`, expect.objectContaining({ method: "DELETE" }));
    });
  });
});
