import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SessionCompare } from "../SessionCompare.js";
import { useLayoutStore } from "../../../stores/layout-store.js";

// ─── Mocks ────────────────────────────────────────────────────────────────────

vi.mock("../CompareStatsBar.js", () => ({
  CompareStatsBar: ({ sessionIdA, sessionIdB }: { sessionIdA: number; sessionIdB: number }) => (
    <div data-testid="compare-stats-bar">
      stats:{sessionIdA}:{sessionIdB}
    </div>
  ),
}));

vi.mock("../SyncedScrollView.js", () => ({
  SyncedScrollView: ({ sessionIdA, sessionIdB }: { sessionIdA: number; sessionIdB: number }) => (
    <div data-testid="synced-scroll-view">
      synced:{sessionIdA}:{sessionIdB}
    </div>
  ),
}));

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("SessionCompare - with sessions", () => {
  beforeEach(() => {
    useLayoutStore.setState({ compareMode: true, compareSessionIds: [1, 2] });
  });

  it("renders the compare toolbar with 'Session Comparison' heading", () => {
    render(<SessionCompare />);
    expect(screen.getByText("Session Comparison")).toBeInTheDocument();
  });

  it("renders CompareStatsBar with correct session IDs", () => {
    render(<SessionCompare />);
    expect(screen.getByTestId("compare-stats-bar")).toHaveTextContent("stats:1:2");
  });

  it("renders SyncedScrollView with correct session IDs", () => {
    render(<SessionCompare />);
    expect(screen.getByTestId("synced-scroll-view")).toHaveTextContent("synced:1:2");
  });

  it("renders 'Exit Compare' button", () => {
    render(<SessionCompare />);
    expect(screen.getByRole("button", { name: /exit compare/i })).toBeInTheDocument();
  });

  it("calls exitCompareMode when 'Exit Compare' button is clicked", () => {
    render(<SessionCompare />);
    const btn = screen.getByRole("button", { name: /exit compare/i });
    fireEvent.click(btn);
    // After clicking, compareMode should be false and compareSessionIds null
    const state = useLayoutStore.getState();
    expect(state.compareMode).toBe(false);
    expect(state.compareSessionIds).toBeNull();
  });
});

describe("SessionCompare - no sessions selected", () => {
  beforeEach(() => {
    useLayoutStore.setState({ compareMode: true, compareSessionIds: null });
  });

  it("renders placeholder when compareSessionIds is null", () => {
    render(<SessionCompare />);
    expect(screen.getByText(/no sessions selected/i)).toBeInTheDocument();
  });
});
