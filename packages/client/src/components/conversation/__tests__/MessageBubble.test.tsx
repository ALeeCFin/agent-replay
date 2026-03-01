import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import React from "react";
import { MessageBubble } from "../MessageBubble.js";
import { useLayoutStore, ALL_TYPES } from "../../../stores/layout-store.js";
import type { MessageRecord } from "@claude-replay/shared";

function setupStore() {
  useLayoutStore.setState({
    visibleContentTypes: new Set(ALL_TYPES),
    focusedMessageIndex: 0,
  });
}

const makeUserMessage = (): MessageRecord => ({
  id: 42,
  session_id: 1,
  message_api_id: null,
  uuid: "uuid-1",
  parent_uuid: null,
  type: "user",
  role: "user",
  sequence_num: 1,
  timestamp: new Date().toISOString(),
  content_text: "Hello, Claude!",
  content_json: null,
  model: null,
  is_sidechain: 0,
  cwd: null,
  git_branch: null,
  input_tokens: null,
  output_tokens: null,
  cache_read_tokens: null,
  cache_creation_tokens: null,
  content_blocks: [],
});

const makeAssistantMessage = (): MessageRecord => ({
  id: 43,
  session_id: 1,
  message_api_id: "msg_123",
  uuid: "uuid-2",
  parent_uuid: "uuid-1",
  type: "assistant",
  role: "assistant",
  sequence_num: 2,
  timestamp: new Date().toISOString(),
  content_text: "Hi there!",
  content_json: null,
  model: "claude-opus-4-6",
  is_sidechain: 0,
  cwd: null,
  git_branch: null,
  input_tokens: 100,
  output_tokens: 50,
  cache_read_tokens: null,
  cache_creation_tokens: null,
  content_blocks: [
    {
      id: 1,
      message_id: 43,
      block_index: 0,
      block_type: "text",
      text_content: "Hi there!",
      thinking_text: null,
      tool_name: null,
      tool_input_json: null,
      tool_use_id: null,
      tool_result_content: null,
      is_error: 0,
    },
  ],
});

const defaultBubbleProps = {
  sessionId: 1,
  onBookmarkChange: () => undefined,
  bookmark: undefined,
};

describe("MessageBubble", () => {
  it("renders with data-message-id attribute", () => {
    setupStore();
    const message = makeUserMessage();
    const { container } = render(<MessageBubble message={message} index={0} {...defaultBubbleProps} />);

    const el = container.querySelector("[data-message-id='42']");
    expect(el).not.toBeNull();
  });

  it("renders UserMessage for user type messages", () => {
    setupStore();
    const message = makeUserMessage();
    render(<MessageBubble message={message} index={0} {...defaultBubbleProps} />);

    // User tag should be present
    expect(screen.getByText(/user/i)).toBeTruthy();
  });

  it("renders AssistantMessage for assistant type messages", () => {
    setupStore();
    const message = makeAssistantMessage();
    render(<MessageBubble message={message} index={0} {...defaultBubbleProps} />);

    // Text tag should be present (from text block)
    expect(screen.getByText(/text/i)).toBeTruthy();
  });

  it("applies user border color for user messages", () => {
    setupStore();
    // Use index 99 so it's not the focused index (focusedMessageIndex defaults to 0)
    useLayoutStore.setState({ focusedMessageIndex: 0 });
    const message = makeUserMessage();
    const { container } = render(<MessageBubble message={message} index={99} {...defaultBubbleProps} />);

    const el = container.firstChild as HTMLElement;
    expect(el.style.borderLeft).toContain("var(--color-user)");
  });

  it("applies assistant border color for assistant messages", () => {
    setupStore();
    useLayoutStore.setState({ focusedMessageIndex: 0 });
    const message = makeAssistantMessage();
    const { container } = render(<MessageBubble message={message} index={99} {...defaultBubbleProps} />);

    const el = container.firstChild as HTMLElement;
    expect(el.style.borderLeft).toContain("var(--color-assistant)");
  });

  it("applies focused styling for the focused message index", () => {
    setupStore();
    useLayoutStore.setState({ focusedMessageIndex: 5 });
    const message = makeUserMessage();
    const { container } = render(<MessageBubble message={message} index={5} {...defaultBubbleProps} />);

    const el = container.firstChild as HTMLElement;
    expect(el.style.borderLeft).toContain("var(--accent-primary)");
  });
});
