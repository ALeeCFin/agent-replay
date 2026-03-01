import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SyncedScrollView } from "../SyncedScrollView.js";

// ─── Mocks ────────────────────────────────────────────────────────────────────

// Mock ConversationView to avoid its deep dependency chain
vi.mock("../../conversation/ConversationView.js", () => ({
  ConversationView: ({ sessionId }: { sessionId: number }) => (
    <div
      data-testid={`conversation-view-${sessionId}`}
      style={{ overflowY: "auto", height: "400px", scrollHeight: 800 } as React.CSSProperties}
    >
      conversation {sessionId}
    </div>
  ),
}));

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("SyncedScrollView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders two ConversationView instances", () => {
    render(<SyncedScrollView sessionIdA={1} sessionIdB={2} />);
    expect(screen.getByTestId("conversation-view-1")).toBeInTheDocument();
    expect(screen.getByTestId("conversation-view-2")).toBeInTheDocument();
  });

  it("renders the synced scroll toggle button", () => {
    render(<SyncedScrollView sessionIdA={1} sessionIdB={2} />);
    expect(screen.getByRole("button", { name: /synced scroll/i })).toBeInTheDocument();
  });

  it("shows 'Synced Scroll OFF' initially", () => {
    render(<SyncedScrollView sessionIdA={1} sessionIdB={2} />);
    const btn = screen.getByRole("button", { name: /synced scroll/i });
    expect(btn).toHaveTextContent("Synced Scroll OFF");
  });

  it("toggles to 'Synced Scroll ON' when clicked", () => {
    render(<SyncedScrollView sessionIdA={1} sessionIdB={2} />);
    const btn = screen.getByRole("button", { name: /synced scroll/i });
    fireEvent.click(btn);
    expect(btn).toHaveTextContent("Synced Scroll ON");
  });

  it("toggles back to OFF when clicked again", () => {
    render(<SyncedScrollView sessionIdA={1} sessionIdB={2} />);
    const btn = screen.getByRole("button", { name: /synced scroll/i });
    fireEvent.click(btn);
    fireEvent.click(btn);
    expect(btn).toHaveTextContent("Synced Scroll OFF");
  });

  it("toggle button has aria-pressed=false initially", () => {
    render(<SyncedScrollView sessionIdA={1} sessionIdB={2} />);
    const btn = screen.getByRole("button", { name: /synced scroll/i });
    expect(btn).toHaveAttribute("aria-pressed", "false");
  });

  it("toggle button has aria-pressed=true when synced", () => {
    render(<SyncedScrollView sessionIdA={1} sessionIdB={2} />);
    const btn = screen.getByRole("button", { name: /synced scroll/i });
    fireEvent.click(btn);
    expect(btn).toHaveAttribute("aria-pressed", "true");
  });

  it("passes correct sessionId to each ConversationView", () => {
    render(<SyncedScrollView sessionIdA={10} sessionIdB={20} />);
    expect(screen.getByTestId("conversation-view-10")).toBeInTheDocument();
    expect(screen.getByTestId("conversation-view-20")).toBeInTheDocument();
  });

  it("renders a vertical divider between the two panes", () => {
    const { container } = render(<SyncedScrollView sessionIdA={1} sessionIdB={2} />);
    // The divider is a 1px wide element between the two conversation views
    const allDivs = container.querySelectorAll("div");
    const hasDivider = Array.from(allDivs).some(
      (el) => el.style.width === "1px" && el.style.background.includes("var(--border-default)")
    );
    expect(hasDivider).toBe(true);
  });
});
