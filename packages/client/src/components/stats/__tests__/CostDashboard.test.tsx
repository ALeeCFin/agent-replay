import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CostDashboard } from "../CostDashboard.js";
import type { SessionStatsResponse, PerMessageCostResponse } from "@claude-replay/shared";

const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

const mockStats: SessionStatsResponse = {
  sessionId: 1,
  totalInputTokens: 10000,
  totalOutputTokens: 5000,
  totalCacheReadTokens: 3000,
  totalCacheCreationTokens: 1000,
  estimatedCostUsd: 0.1234,
  cacheHitRate: 75.5,
  messageCount: 20,
  modelBreakdown: [
    {
      model: "claude-sonnet-4-20250514",
      messageCount: 15,
      inputTokens: 8000,
      outputTokens: 4000,
      estimatedCost: 0.1,
    },
  ],
};

const mockPerMsg: PerMessageCostResponse = [
  {
    messageId: 1,
    sequenceNum: 1,
    timestamp: "2024-01-01T00:00:00Z",
    inputTokens: 1000,
    outputTokens: 500,
    cacheReadTokens: 200,
    cacheCreationTokens: 100,
    estimatedCostUsd: 0.01,
    model: "claude-sonnet-4-20250514",
  },
  {
    messageId: 2,
    sequenceNum: 2,
    timestamp: "2024-01-01T00:01:00Z",
    inputTokens: 2000,
    outputTokens: 1000,
    cacheReadTokens: 500,
    cacheCreationTokens: 200,
    estimatedCostUsd: 0.03,
    model: "claude-sonnet-4-20250514",
  },
];

function makeQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={makeQueryClient()}>
      {children}
    </QueryClientProvider>
  );
}

describe("CostDashboard", () => {
  beforeEach(() => {
    mockFetch.mockReset();
  });

  it("shows loading state initially", () => {
    mockFetch.mockImplementation(() => new Promise(() => {}));
    render(
      <Wrapper>
        <CostDashboard sessionId={1} onJumpToMessage={vi.fn()} />
      </Wrapper>
    );
    expect(screen.getByText(/Loading stats/i)).toBeDefined();
  });

  it("renders token totals when data loads", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(mockStats) })
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(mockPerMsg) });

    render(
      <Wrapper>
        <CostDashboard sessionId={1} onJumpToMessage={vi.fn()} />
      </Wrapper>
    );

    await vi.waitFor(() => {
      expect(screen.getByText("15.0K")).toBeDefined();
    });
  });

  it("renders cost with dollar sign", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(mockStats) })
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(mockPerMsg) });

    render(
      <Wrapper>
        <CostDashboard sessionId={1} onJumpToMessage={vi.fn()} />
      </Wrapper>
    );

    await vi.waitFor(() => {
      expect(screen.getByText(/\$0\.1234/)).toBeDefined();
    });
  });

  it("renders cache hit rate", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(mockStats) })
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(mockPerMsg) });

    render(
      <Wrapper>
        <CostDashboard sessionId={1} onJumpToMessage={vi.fn()} />
      </Wrapper>
    );

    await vi.waitFor(() => {
      expect(screen.getByText(/75\.5%/)).toBeDefined();
    });
  });

  it("renders model breakdown", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(mockStats) })
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(mockPerMsg) });

    render(
      <Wrapper>
        <CostDashboard sessionId={1} onJumpToMessage={vi.fn()} />
      </Wrapper>
    );

    await vi.waitFor(() => {
      expect(screen.getByText(/sonnet-4/i)).toBeDefined();
    });
  });

  it("renders sparkline when per-message data exists", async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(mockStats) })
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(mockPerMsg) });

    render(
      <Wrapper>
        <CostDashboard sessionId={1} onJumpToMessage={vi.fn()} />
      </Wrapper>
    );

    await vi.waitFor(() => {
      expect(screen.getByRole("img", { name: /sparkline/i })).toBeDefined();
    });
  });
});
