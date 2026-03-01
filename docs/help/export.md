# Export

Export lets you save conversations in portable formats for sharing, archiving, or offline reading.

## Export Formats

- **Markdown (.md)** -- Clean, readable format with blockquotes for user messages and preserved code fences. Suitable for pasting into documents or version control.
- **HTML (.html)** -- A styled, self-contained HTML file with embedded CSS that resembles the app's dark theme. Opens in any browser.
- **PDF** -- Currently not available (requires a server-side rendering engine). Use the HTML export and print to PDF from your browser as an alternative.

## Opening the Export Dialog

Click the **Export** button in the conversation toolbar above the message list. This opens the export options dialog.

## Scope Options

- **Full session** -- Exports the entire conversation from start to finish
- **Selected range** -- If you have selected a range of messages, only those messages are exported
- **Bookmarked messages** -- Exports only the messages you have bookmarked

## Filter-Aware Export

The export respects your current content type filter settings. If you have hidden Thinking blocks and Tool Use blocks in the conversation view, the exported file will also exclude those content types. This lets you create a clean export of just the user/assistant text conversation without tool noise.

## Quick Copy

Press <kbd>Ctrl+Shift+C</kbd> to copy the conversation as Markdown directly to your clipboard without opening the export dialog. This is a fast way to grab the conversation text for pasting elsewhere.

## Metadata

The export dialog includes a toggle for metadata. When enabled, the exported file includes:

- Message timestamps
- Model names on assistant messages
- Token usage counts

## File Naming

Exported files are automatically named using the pattern: `{project-name}-{session-summary}-{date}.{ext}`. Special characters are replaced with hyphens for compatibility.
