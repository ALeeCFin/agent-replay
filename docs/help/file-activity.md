# File Activity

The file activity sidebar shows every file that was touched during a conversation, grouped by the type of action performed.

## Opening the File Sidebar

- Press <kbd>Ctrl+E</kbd> to toggle the file activity panel
- It appears as a collapsible panel on the right side of the conversation pane

## File Groups

Files are organized by the type of action Claude performed on them:

| Group | Icon | Description |
|-------|------|-------------|
| Read | Eye | Files opened with the Read tool |
| Edited | Pencil | Files modified with the Edit tool |
| Created | Plus | Files created with the Write tool |
| Referenced | Terminal | Files mentioned in Bash commands, Glob, or Grep |

A single file may appear in multiple groups if it was both read and edited, for example.

## Mini Heatmap

Each file entry includes a small activity heatmap -- a colored bar with segments showing when during the conversation the file was accessed. This gives you a quick visual sense of which files were active early versus late in the session.

## Frequency Badges

Next to each file name, a frequency badge shows how many times the file was touched. A file displayed as "src/index.ts x7" was accessed seven times during the conversation.

## Click-to-Jump

Click any file in the sidebar to jump to the first message in the conversation where that file was referenced. The message list scrolls automatically to bring it into view.

## How File Activity Is Tracked

File activity is extracted during the session import process. The importer examines every Tool Use block and parses the `file_path` parameter from tools like Read, Edit, Write, Glob, Grep, and Bash. These records are stored in the database so they load instantly when you open the file sidebar.
