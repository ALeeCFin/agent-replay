# Search

Claude Replay provides two complementary search features: in-conversation search for the current session, and global search across all imported sessions.

## In-Conversation Search

Press <kbd>/</kbd> or <kbd>Ctrl+F</kbd> to open the floating search bar at the top of the conversation pane.

- Type your search term to see results highlighted instantly in the conversation
- Matching text gets a yellow background highlight in the rendered messages
- The match counter shows your position, for example "3 of 17 matches"
- Press <kbd>Enter</kbd> to jump to the next match
- Press <kbd>Shift+Enter</kbd> to jump to the previous match
- The virtual list scrolls automatically to bring each match into view
- Search looks inside collapsed blocks too -- if a match is inside a collapsed Thinking or Tool Use block, the block expands automatically
- Search is debounced (150ms) for responsive typing
- Press <kbd>Esc</kbd> to close the search bar and clear all highlights

This search is entirely client-side and instant. It searches across the `content_text`, thinking text, and tool result content of all loaded messages.

## Global Search

Press <kbd>Ctrl+Shift+F</kbd> to open the global search dialog.

- Searches across all imported sessions in the database
- Powered by SQLite FTS5 full-text search for fast results even with large datasets
- Results show the matching message snippet, the session name, and the project name
- Click a result to navigate to that session and message
- You can filter results by project or session
- Supports standard search operators recognized by FTS5

Global search is useful for finding specific conversations, techniques, or solutions across your entire Claude Code history.
