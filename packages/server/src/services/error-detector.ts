/**
 * Error detector — identifies errors and failure patterns in content blocks
 * during session import.
 */
import type { ContentBlock, ToolResultBlock } from "@claude-replay/shared";
import { isToolResultBlock, isToolUseBlock } from "@claude-replay/shared";
import type { ErrorType } from "@claude-replay/shared";

export interface DetectedError {
  error_type: ErrorType;
  summary: string;
  block_index: number;
}

/**
 * Bash output error patterns to detect.
 */
const BASH_ERROR_PATTERNS: ReadonlyArray<{ pattern: RegExp; label: string }> = [
  { pattern: /\bENOENT\b/i, label: "ENOENT: file not found" },
  { pattern: /\bPermission denied\b/i, label: "Permission denied" },
  { pattern: /\bcommand not found\b/i, label: "Command not found" },
  { pattern: /\berror:/i, label: "Error in output" },
  { pattern: /\bnpm ERR!\b/i, label: "npm error" },
  { pattern: /\bFATAL ERROR\b/i, label: "Fatal error" },
  { pattern: /exit code [1-9]\d*/i, label: "Non-zero exit code" },
  { pattern: /\bfailed with exit code\b/i, label: "Non-zero exit code" },
  { pattern: /\breturn code: [1-9]\d*/i, label: "Non-zero exit code" },
  { pattern: /\bprocess exited with code [1-9]\d*/i, label: "Non-zero exit code" },
];

const PERMISSION_DENIAL_PATTERNS: ReadonlyArray<RegExp> = [
  /\bdo you want to allow\b/i,
  /\bI don['']t have permission\b/i,
  /\baccess denied\b/i,
  /\boperation not permitted\b/i,
];

/**
 * Checks if a tool result's content string contains bash error patterns.
 */
function getBashErrorLabel(content: string): string | null {
  for (const { pattern, label } of BASH_ERROR_PATTERNS) {
    if (pattern.test(content)) {
      return label;
    }
  }
  return null;
}

/**
 * Checks if content contains a permission denial pattern.
 */
function hasPermissionDenial(content: string): boolean {
  return PERMISSION_DENIAL_PATTERNS.some((p) => p.test(content));
}

/**
 * Extracts the text content from a ToolResultBlock for inspection.
 */
function extractResultText(block: ToolResultBlock): string {
  if (typeof block.content === "string") {
    return block.content;
  }
  // Content can be an array of ContentBlock — collect text
  return block.content
    .map((b) => {
      if (b.type === "text") return b.text;
      return "";
    })
    .join("\n");
}

/**
 * Detects errors in a single content block.
 * Returns an array of DetectedError objects (may be empty).
 */
export function detectErrors(
  block: ContentBlock,
  blockIndex: number,
  toolNameForBlock?: string
): DetectedError[] {
  const errors: DetectedError[] = [];

  if (!isToolResultBlock(block)) {
    return errors;
  }

  const resultText = extractResultText(block);

  // Explicit is_error flag
  if (block.is_error === true) {
    errors.push({
      error_type: "tool_error",
      summary: resultText.slice(0, 200) || "Tool returned an error",
      block_index: blockIndex,
    });
    return errors; // No need to check further patterns for explicit errors
  }

  // Permission denial patterns
  if (hasPermissionDenial(resultText)) {
    errors.push({
      error_type: "permission_denied",
      summary: resultText.slice(0, 200) || "Permission denied",
      block_index: blockIndex,
    });
    return errors;
  }

  // Bash-specific error patterns (only for Bash tool results)
  const isBashTool = toolNameForBlock === "Bash" || toolNameForBlock === "bash";
  if (isBashTool) {
    const label = getBashErrorLabel(resultText);
    if (label !== null) {
      errors.push({
        error_type: "bash_nonzero",
        summary: label,
        block_index: blockIndex,
      });
    }
  }

  return errors;
}

/**
 * Context for a single tool call — used for retry detection.
 */
interface ToolCallContext {
  toolName: string;
  filePath: string | null;
}

/**
 * Extracts a file path from a tool_use block's input, if present.
 */
function extractFilePathFromInput(input: Record<string, unknown>): string | null {
  for (const key of ["file_path", "path", "command"]) {
    const val = input[key];
    if (typeof val === "string") {
      return val;
    }
  }
  return null;
}

/**
 * Detects retry patterns in a flat list of content blocks from a session's messages.
 * A retry is: same tool_name called 3+ times in a row on the same file.
 *
 * Returns array of { blockIndex, toolName, filePath } for each retry sequence found.
 */
export interface RetryPattern {
  tool_name: string;
  file_path: string | null;
  count: number;
  first_block_index: number;
}

export function detectRetryPatterns(blocks: ContentBlock[]): RetryPattern[] {
  const retries: RetryPattern[] = [];

  const toolCalls: Array<{ context: ToolCallContext; index: number }> = [];

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    if (block === undefined) continue;
    if (!isToolUseBlock(block)) continue;

    const filePath = extractFilePathFromInput(block.input);
    toolCalls.push({
      context: { toolName: block.name, filePath },
      index: i,
    });
  }

  // Scan for consecutive same-tool + same-file runs of length >= 3
  let runStart = 0;
  while (runStart < toolCalls.length) {
    const startCall = toolCalls[runStart];
    if (startCall === undefined) break;

    let runEnd = runStart + 1;
    while (runEnd < toolCalls.length) {
      const call = toolCalls[runEnd];
      if (call === undefined) break;
      if (
        call.context.toolName !== startCall.context.toolName ||
        call.context.filePath !== startCall.context.filePath
      ) {
        break;
      }
      runEnd++;
    }

    const runLength = runEnd - runStart;
    if (runLength >= 3) {
      retries.push({
        tool_name: startCall.context.toolName,
        file_path: startCall.context.filePath,
        count: runLength,
        first_block_index: startCall.index,
      });
    }

    runStart = runEnd;
  }

  return retries;
}
