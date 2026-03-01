# Conversation Replay

## Browsing Projects and Sessions

The sidebar on the left lists all discovered projects. Each project represents a directory where you have used Claude Code.

- Click a project name to expand it and see its sessions
- Each session shows its summary, creation date, and git branch (if available)
- Sessions are sorted by last modified date, most recent first
- Use the search box at the top of the sidebar to filter projects and sessions

Click any session to load its conversation into the main pane.

## Reading Conversations

The conversation pane displays messages in a virtualized, scrollable list. Messages load in pages of 50 and additional pages load automatically as you scroll down.

Each message is displayed as a bubble with the following types:

- **User messages** -- Your prompts and inputs, rendered with Markdown formatting
- **Assistant messages** -- Claude's responses, containing one or more content blocks:
  - **Thinking** blocks -- Claude's reasoning process (collapsed by default, displayed in a muted monospace style)
  - **Text** blocks -- Claude's written response with full Markdown and syntax-highlighted code
  - **Tool Use** blocks -- Tool calls like Read, Edit, Bash, Grep (collapsed by default, showing tool name and input)
  - **Tool Result** blocks -- The output returned by tools

Tool Use blocks that involve file edits display an inline diff view showing the before and after of each change.

## Content Type Filtering

A filter toolbar sits above the message list. It contains toggle chips for each content type:

| Tag | Color | What it controls |
|-----|-------|-----------------|
| Thinking | Purple | Thinking/reasoning blocks |
| Tool Use | Orange | Tool call blocks |
| Tool Result | Gray | Tool output blocks |
| Text | Green | Assistant text responses |
| User | Blue | User messages |
| Code | Amber | Code blocks within text |
| Tokens | Dim | Token usage metadata |

- All content types are visible by default
- Click a chip to hide that type; click again to show it
- Active chips are filled with their color; disabled chips appear dimmed
- Clicking a content tag badge on an individual block also toggles that type globally
- The message list re-measures its layout after filtering to maintain smooth scrolling

This makes it easy to, for example, see just the clean conversation by hiding Thinking and Tool Use blocks.

## Timeline Scrubber

At the top of the conversation pane is a horizontal timeline bar. It provides an overview of the entire session.

- **Blue markers** represent user messages
- **Green markers** represent assistant messages
- **Orange markers** indicate tool use activity
- **Red markers** flag detected errors
- **Diamond markers** (in various colors) show bookmarked messages

Click or drag on the timeline to jump to any point in the conversation.

## Smart Time Gaps

When there is a pause between consecutive messages, a divider appears between them. The appearance of the divider reflects the length of the gap:

- **30 seconds to 2 minutes** -- Thin line with a brief label like "45s pause"
- **2 to 10 minutes** -- Slightly more prominent, showing "5 min gap"
- **10 minutes to 1 hour** -- Dashed line with explanatory text like "23 min gap"
- **Over 1 hour** -- Bold divider with text like "2 hours later"

These dividers help you understand where you paused to think, where long operations ran, or where you resumed the session after a break.
