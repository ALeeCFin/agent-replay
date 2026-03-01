import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import { ToolUseBlock } from "../ToolUseBlock.js";
import { useLayoutStore, ALL_TYPES } from "../../../stores/layout-store.js";
import type { ContentBlockRecord } from "@claude-replay/shared";

function setupStore() {
  useLayoutStore.setState({ visibleContentTypes: new Set(ALL_TYPES) });
}

const makeToolUseBlock = (
  toolName: string,
  input: Record<string, unknown> = {}
): ContentBlockRecord => ({
  id: 1,
  message_id: 1,
  block_index: 0,
  block_type: "tool_use",
  text_content: null,
  thinking_text: null,
  tool_name: toolName,
  tool_input_json: JSON.stringify(input),
  tool_use_id: "tu_1",
  tool_result_content: null,
  is_error: 0,
});

const makeResultBlock = (content: string, isError = false): ContentBlockRecord => ({
  id: 2,
  message_id: 1,
  block_index: 1,
  block_type: "tool_result",
  text_content: null,
  thinking_text: null,
  tool_name: null,
  tool_input_json: null,
  tool_use_id: "tu_1",
  tool_result_content: content,
  is_error: isError ? 1 : 0,
});

describe("ToolUseBlock", () => {
  it("shows InlineDiffView (not raw JSON Input) when tool is Edit and expanded", () => {
    setupStore();
    const block = makeToolUseBlock("Edit", {
      file_path: "/src/app.ts",
      old_string: "const x = 1;",
      new_string: "const x = 2;",
    });
    render(<ToolUseBlock block={block} />);

    const toggle = screen.getByTestId("tool-use-toggle");
    fireEvent.click(toggle);

    // InlineDiffView is rendered (mocked), not raw Input label
    expect(screen.getByTestId("diff-viewer")).toBeTruthy();
    expect(screen.queryByText("Input")).toBeNull();
  });

  it("shows InlineDiffView for Write tool", () => {
    setupStore();
    const block = makeToolUseBlock("Write", {
      file_path: "/src/new-file.ts",
      content: "export const hello = 'world';",
    });
    render(<ToolUseBlock block={block} />);

    const toggle = screen.getByTestId("tool-use-toggle");
    fireEvent.click(toggle);

    expect(screen.getByTestId("diff-viewer")).toBeTruthy();
  });

  it("renders collapsed by default showing tool name", () => {
    setupStore();
    const block = makeToolUseBlock("Bash", { command: "ls -la" });
    render(<ToolUseBlock block={block} />);
    // ContentTag renders the tool name as label
    expect(screen.getByText("Bash")).toBeTruthy();
  });

  it("shows file path in brief summary when available", () => {
    setupStore();
    const block = makeToolUseBlock("Read", { file_path: "/src/index.ts" });
    render(<ToolUseBlock block={block} />);
    expect(screen.getByText("/src/index.ts")).toBeTruthy();
  });

  it("is collapsed by default (no expanded content)", () => {
    setupStore();
    const block = makeToolUseBlock("Bash", { command: "echo hello" });
    render(<ToolUseBlock block={block} />);
    expect(screen.queryByTestId("tool-use-expanded")).toBeNull();
  });

  it("expands when clicked to show tool input section", () => {
    setupStore();
    const block = makeToolUseBlock("Bash", { command: "echo hello" });
    render(<ToolUseBlock block={block} />);

    const toggle = screen.getByTestId("tool-use-toggle");
    fireEvent.click(toggle);

    expect(screen.getByTestId("tool-use-expanded")).toBeTruthy();
    expect(screen.getByText("Input")).toBeTruthy();
  });

  it("shows result content when expanded and result is provided", () => {
    setupStore();
    const block = makeToolUseBlock("Bash", { command: "ls" });
    const result = makeResultBlock("file1.ts\nfile2.ts");
    render(<ToolUseBlock block={block} resultBlock={result} />);

    const toggle = screen.getByTestId("tool-use-toggle");
    fireEvent.click(toggle);

    // The result content is in a pre-wrap div; use a substring matcher
    expect(screen.getByText((content) => content.includes("file1.ts"))).toBeTruthy();
  });

  it("shows ERROR badge in header when result has is_error=1", () => {
    setupStore();
    const block = makeToolUseBlock("Bash", { command: "bad command" });
    const result = makeResultBlock("command not found", true);
    render(<ToolUseBlock block={block} resultBlock={result} />);

    expect(screen.getByText("ERROR")).toBeTruthy();
  });

  it("collapses when clicked again after expanding", () => {
    setupStore();
    const block = makeToolUseBlock("Read", { file_path: "/src/app.ts" });
    render(<ToolUseBlock block={block} />);

    const toggle = screen.getByTestId("tool-use-toggle");
    fireEvent.click(toggle);
    expect(screen.getByTestId("tool-use-expanded")).toBeTruthy();

    fireEvent.click(toggle);
    expect(screen.queryByTestId("tool-use-expanded")).toBeNull();
  });
});
