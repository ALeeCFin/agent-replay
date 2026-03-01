import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ErrorSummary } from "../ErrorSummary.js";
import type { DetectedErrorRecord } from "@claude-replay/shared";

const makeError = (id: number, errorType: DetectedErrorRecord["error_type"] = "tool_error"): DetectedErrorRecord => ({
  id,
  session_id: 1,
  message_id: id * 10,
  block_id: null,
  error_type: errorType,
  summary: `Error summary ${id}`,
  sequence_num: id,
});

describe("ErrorSummary", () => {
  it("renders nothing when errors list is empty", () => {
    const { container } = render(
      <ErrorSummary errors={[]} onJumpToMessage={vi.fn()} />
    );
    expect(container.firstChild).toBeNull();
  });

  it("shows error count when errors exist", () => {
    const errors = [makeError(1), makeError(2), makeError(3)];
    render(<ErrorSummary errors={errors} onJumpToMessage={vi.fn()} />);
    expect(screen.getByText("3")).toBeDefined();
  });

  it("shows singular 'error' label for one error", () => {
    render(<ErrorSummary errors={[makeError(1)]} onJumpToMessage={vi.fn()} />);
    expect(screen.getByText(/error detected/i)).toBeDefined();
  });

  it("shows plural 'errors' label for multiple errors", () => {
    render(<ErrorSummary errors={[makeError(1), makeError(2)]} onJumpToMessage={vi.fn()} />);
    expect(screen.getByText(/errors detected/i)).toBeDefined();
  });

  it("is collapsed by default — list not visible", () => {
    const errors = [makeError(1)];
    render(<ErrorSummary errors={errors} onJumpToMessage={vi.fn()} />);
    expect(screen.queryByText("Error summary 1")).toBeNull();
  });

  it("expands on click to show error list", () => {
    const errors = [makeError(1), makeError(2)];
    render(<ErrorSummary errors={errors} onJumpToMessage={vi.fn()} />);

    const header = screen.getByRole("button");
    fireEvent.click(header);

    expect(screen.getByText("Error summary 1")).toBeDefined();
    expect(screen.getByText("Error summary 2")).toBeDefined();
  });

  it("collapses again on second click", () => {
    const errors = [makeError(1)];
    render(<ErrorSummary errors={errors} onJumpToMessage={vi.fn()} />);

    const header = screen.getByRole("button");
    fireEvent.click(header);
    expect(screen.getByText("Error summary 1")).toBeDefined();

    fireEvent.click(header);
    expect(screen.queryByText("Error summary 1")).toBeNull();
  });

  it("calls onJumpToMessage with correct messageId when error item is clicked", () => {
    const errors = [makeError(5)];
    const onJump = vi.fn();
    render(<ErrorSummary errors={errors} onJumpToMessage={onJump} />);

    const header = screen.getByRole("button");
    fireEvent.click(header);

    const item = screen.getByRole("button", { name: /Error summary 5/i });
    fireEvent.click(item);

    expect(onJump).toHaveBeenCalledWith(50); // message_id = id * 10 = 50
  });

  it("renders error type badge", () => {
    const errors = [makeError(1, "bash_nonzero")];
    render(<ErrorSummary errors={errors} onJumpToMessage={vi.fn()} />);

    const header = screen.getByRole("button");
    fireEvent.click(header);

    expect(screen.getByText(/Non-zero Exit/i)).toBeDefined();
  });

  it("renders tool_error badge correctly", () => {
    const errors = [makeError(1, "tool_error")];
    render(<ErrorSummary errors={errors} onJumpToMessage={vi.fn()} />);

    const header = screen.getByRole("button");
    fireEvent.click(header);

    expect(screen.getByText(/Tool Error/i)).toBeDefined();
  });

  it("renders permission_denied badge correctly", () => {
    const errors = [makeError(1, "permission_denied")];
    render(<ErrorSummary errors={errors} onJumpToMessage={vi.fn()} />);

    const header = screen.getByRole("button");
    fireEvent.click(header);

    expect(screen.getByText(/Permission Denied/i)).toBeDefined();
  });
});
