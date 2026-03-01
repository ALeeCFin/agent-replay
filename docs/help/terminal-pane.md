# Terminal Pane

## What the Terminal Does

The right side of the interface contains an embedded terminal running Claude Code CLI. This gives you a live, interactive Claude Code session directly inside the replay tool. The terminal uses xterm.js and connects via WebSocket to a server-side node-pty process running the `claude` binary.

The terminal starts in the working directory of the currently selected project, so Claude Code has the correct context for your questions.

## Highlight-to-Terminal Workflow

The most powerful feature of the terminal pane is the ability to send conversation excerpts directly to Claude Code for analysis. This is the highlight-to-terminal workflow:

1. **Select text** in the conversation pane by clicking and dragging over any content -- messages, code blocks, tool outputs, or thinking blocks

2. **Press** <kbd>Ctrl+Shift+A</kbd> to capture the selection and send it to the terminal

3. The selected text appears in the **Highlight Preview** banner at the top of the terminal pane, showing you what was captured

4. The text is automatically injected into the terminal as a formatted prompt, wrapped with context markers so Claude Code knows it is a conversation excerpt

5. **Ask Claude** about the highlighted content by typing your question in the terminal. For example: "Why did this approach fail?" or "How could this code be improved?"

6. Claude Code responds interactively in the terminal. You can continue the conversation naturally, asking follow-up questions.

## Adding and Removing Panes

- Click the **+ Add Pane** button to add additional terminal or conversation panes
- Each extra pane has a close button in its header bar
- Panes are resizable -- drag the dividers between them to adjust widths
- The layout uses Allotment for smooth, proportional resizing
