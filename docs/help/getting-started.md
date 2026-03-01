# Getting Started

## Prerequisites

- **Node.js** 18 or later
- **pnpm** package manager (install with `npm install -g pnpm`)
- **Claude Code** installed and configured (sessions stored in `~/.claude/projects/`)

## Installation

1. Clone the repository:
   ```
   git clone <repo-url>
   cd claude-orch-node.js-cc-only
   ```

2. Install dependencies:
   ```
   pnpm install
   ```

3. Build all packages:
   ```
   pnpm build
   ```

4. Start the server:
   ```
   pnpm dev:server
   ```
   The server starts on `http://localhost:3001` with WebSocket terminal support on `ws://localhost:3001/ws`.

5. Start the client (in a separate terminal):
   ```
   pnpm dev:client
   ```
   The client dev server starts on `http://localhost:5173` by default.

## First Run

### Scan for Projects

When you first open Claude Replay, the sidebar is empty. You need to scan your local Claude Code session files.

- Click **Scan** in the sidebar toolbar to discover all projects from `~/.claude/projects/`
- The scan finds every project directory and its session JSONL files
- Projects appear in the sidebar organized by name

### Import Sessions

After scanning, sessions appear with a "pending" status. To view a conversation, you need to import it.

- Click any session in the sidebar to trigger on-demand import
- Or use the bulk import to process all discovered sessions at once
- Import progress is streamed in real time via the progress indicator

### Quick Tour of the UI

The interface has three main areas:

- **Sidebar** (left) -- Lists your projects and their sessions. Click a project to expand its sessions. Click a session to load it. Use the search box to filter.

- **Conversation Pane** (center) -- Displays the full conversation replay. At the top you will find the timeline scrubber, the stats bar, and the content type filter toolbar. Below that is the scrollable, virtualized message list.

- **Terminal Pane** (right) -- An embedded Claude Code terminal. Select text in the conversation, press <kbd>Ctrl+Shift+A</kbd>, and Claude Code in the terminal receives that context for analysis.

You can resize panes by dragging the divider between them, and add extra panes with the **+ Add Pane** button.
