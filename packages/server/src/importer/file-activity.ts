/**
 * File activity extraction from tool_use content blocks.
 */
import type { FileAction } from "@claude-replay/shared";
import type { ToolUseBlock } from "@claude-replay/shared";

export interface FileActivityInsert {
  file_path: string;
  action: FileAction;
  tool_use_id: string | null;
}

const TOOL_ACTION_MAP: Record<string, FileAction> = {
  Read: "read",
  Edit: "edit",
  Write: "write",
  Glob: "glob",
  Grep: "grep",
  Bash: "bash_ref",
  MultiEdit: "edit",
};

function extractFileRefsFromBash(command: string): string[] {
  const results: string[] = [];
  const pathRegex = /(?:^|\s)((?:\.{0,2}\/|[A-Za-z]:[\\/]|\/)[\w./\\-]+|\S+\.(?:ts|js|json|md|txt|py|rs|go|yaml|yml|sh|env|toml|lock))/g;
  let match: RegExpExecArray | null;
  while ((match = pathRegex.exec(command)) !== null) {
    const token = match[1]?.trim();
    if (token !== undefined && token.length > 0) {
      results.push(token);
    }
  }
  return results.slice(0, 10);
}

export function extractFileActivity(block: ToolUseBlock): FileActivityInsert[] {
  const action = TOOL_ACTION_MAP[block.name];
  if (action === undefined) return [];

  const input = block.input;
  const results: FileActivityInsert[] = [];

  if (action !== "bash_ref") {
    const filePath =
      (input["file_path"] as string | undefined) ??
      (input["path"] as string | undefined);
    if (typeof filePath === "string" && filePath.length > 0) {
      results.push({ file_path: filePath, action, tool_use_id: block.id });
    }
  } else {
    const command = input["command"] as string | undefined;
    if (typeof command === "string") {
      for (const fp of extractFileRefsFromBash(command)) {
        results.push({ file_path: fp, action: "bash_ref", tool_use_id: block.id });
      }
    }
  }

  return results;
}
