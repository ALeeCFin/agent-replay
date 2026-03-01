/**
 * JSONL record types for Claude Code session files.
 * Each line in a .jsonl file is one of these record types.
 */

// ─── Content Block Types ──────────────────────────────────────────────────────

export interface ThinkingBlock {
  type: "thinking";
  thinking: string;
}

export interface TextBlock {
  type: "text";
  text: string;
}

export interface ToolUseBlock {
  type: "tool_use";
  id: string;
  name: string;
  input: Record<string, unknown>;
}

export interface ToolResultBlock {
  type: "tool_result";
  tool_use_id: string;
  content: string | ContentBlock[];
  is_error?: boolean;
}

export type ContentBlock =
  | ThinkingBlock
  | TextBlock
  | ToolUseBlock
  | ToolResultBlock;

// ─── Message Usage ────────────────────────────────────────────────────────────

export interface MessageUsage {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens?: number;
  cache_creation_input_tokens?: number;
}

// ─── JSONL Record Types ───────────────────────────────────────────────────────

export interface SummaryRecord {
  type: "summary";
  uuid: string;
  timestamp: string;
  summary: string;
  leafUuid?: string;
}

export interface UserMessage {
  role: "user";
  content: string | ContentBlock[];
}

export interface UserRecord {
  type: "user";
  uuid: string;
  parentUuid: string | null;
  timestamp: string;
  sessionId: string;
  message: UserMessage;
  isSidechain?: boolean;
  cwd?: string;
  gitBranch?: string;
}

export interface AssistantMessage {
  id: string;
  role: "assistant";
  content: ContentBlock[];
  model?: string;
  stop_reason?: string;
  usage?: MessageUsage;
}

export interface AssistantRecord {
  type: "assistant";
  uuid: string;
  parentUuid: string | null;
  timestamp: string;
  sessionId: string;
  message: AssistantMessage;
  isSidechain?: boolean;
  cwd?: string;
  gitBranch?: string;
}

export interface ProgressRecord {
  type: "progress";
  uuid: string;
  parentUuid?: string | null;
  timestamp: string;
  [key: string]: unknown;
}

export interface FileHistorySnapshotRecord {
  type: "file-history-snapshot";
  uuid: string;
  timestamp: string;
  [key: string]: unknown;
}

export type JsonlRecord =
  | SummaryRecord
  | UserRecord
  | AssistantRecord
  | ProgressRecord
  | FileHistorySnapshotRecord;

// ─── Type Guards ──────────────────────────────────────────────────────────────

export function isSummaryRecord(r: JsonlRecord): r is SummaryRecord {
  return r.type === "summary";
}

export function isUserRecord(r: JsonlRecord): r is UserRecord {
  return r.type === "user";
}

export function isAssistantRecord(r: JsonlRecord): r is AssistantRecord {
  return r.type === "assistant";
}

export function isProgressRecord(r: JsonlRecord): r is ProgressRecord {
  return r.type === "progress";
}

export function isFileHistorySnapshotRecord(
  r: JsonlRecord
): r is FileHistorySnapshotRecord {
  return r.type === "file-history-snapshot";
}

export function isThinkingBlock(b: ContentBlock): b is ThinkingBlock {
  return b.type === "thinking";
}

export function isTextBlock(b: ContentBlock): b is TextBlock {
  return b.type === "text";
}

export function isToolUseBlock(b: ContentBlock): b is ToolUseBlock {
  return b.type === "tool_use";
}

export function isToolResultBlock(b: ContentBlock): b is ToolResultBlock {
  return b.type === "tool_result";
}
