/**
 * API request and response types shared between server and client.
 * All endpoints live under /api/.
 */

// ─── Common ───────────────────────────────────────────────────────────────────

export interface PaginationParams {
  limit?: number;
  offset?: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

// ─── Projects ─────────────────────────────────────────────────────────────────

export interface ProjectRecord {
  id: number;
  encoded_path: string;
  original_path: string;
  display_name: string;
  session_count: number;
  last_modified: string;
  created_at: string;
}

export type ProjectListResponse = ProjectRecord[];

// ─── Sessions ─────────────────────────────────────────────────────────────────

export type ImportStatus = "pending" | "importing" | "complete" | "error";

export interface SessionRecord {
  id: number;
  project_id: number;
  session_uuid: string;
  jsonl_path: string | null;
  summary: string | null;
  first_prompt: string | null;
  message_count: number;
  git_branch: string | null;
  created_at: string;
  modified_at: string;
  import_status: ImportStatus;
  import_error: string | null;
  file_size_bytes: number | null;
  imported_at: string | null;
}

export type SessionListResponse = PaginatedResponse<SessionRecord>;

export type SessionDetailResponse = SessionRecord;

export interface SessionListParams extends PaginationParams {
  sort?: string;
  order?: "asc" | "desc";
}

// ─── Messages ────────────────────────────────────────────────────────────────

export interface ContentBlockRecord {
  id: number;
  message_id: number;
  block_index: number;
  block_type: "thinking" | "text" | "tool_use" | "tool_result";
  text_content: string | null;
  thinking_text: string | null;
  tool_name: string | null;
  tool_input_json: string | null;
  tool_use_id: string | null;
  tool_result_content: string | null;
  is_error: number;
}

export interface MessageRecord {
  id: number;
  session_id: number;
  message_api_id: string | null;
  uuid: string;
  parent_uuid: string | null;
  type: "user" | "assistant";
  role: string | null;
  sequence_num: number;
  timestamp: string;
  content_text: string | null;
  content_json: string | null;
  model: string | null;
  is_sidechain: number;
  cwd: string | null;
  git_branch: string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  cache_read_tokens: number | null;
  cache_creation_tokens: number | null;
  content_blocks: ContentBlockRecord[];
}

export type MessageListResponse = PaginatedResponse<MessageRecord>;

// ─── Timeline ────────────────────────────────────────────────────────────────

export interface TimelineMarker {
  messageId: number;
  sequenceNum: number;
  type: "user" | "assistant";
  timestamp: string;
  hasError: boolean;
}

export type TimelineResponse = TimelineMarker[];

// ─── Scan & Import ────────────────────────────────────────────────────────────

export interface ScanResult {
  projects_found: number;
  sessions_found: number;
  projects: ProjectRecord[];
}

export type ScanResponse = ScanResult;

export interface ImportRequest {
  sessionIds?: number[];
  all?: boolean;
}

export interface ImportAcknowledgment {
  queued: number;
  sessionIds: number[];
}

export type ImportResponse = ImportAcknowledgment;

export interface ImportProgressEvent {
  sessionId: number;
  sessionUuid: string;
  status: ImportStatus;
  current: number;
  total: number;
  message: string;
}

// ─── Search ──────────────────────────────────────────────────────────────────

export interface SearchRequest extends PaginationParams {
  q: string;
  projectId?: number;
  sessionId?: number;
}

export interface SearchResultItem {
  messageId: number;
  sessionId: number;
  sessionUuid: string;
  sessionSummary: string | null;
  projectId: number;
  projectDisplayName: string;
  contentSnippet: string;
  timestamp: string;
}

export type SearchResponse = PaginatedResponse<SearchResultItem>;

// ─── Bookmarks ────────────────────────────────────────────────────────────────

export type BookmarkColor = "yellow" | "red" | "green" | "blue";

export interface BookmarkRecord {
  id: number;
  session_id: number;
  message_id: number;
  message_id_end: number | null;
  note: string | null;
  color: BookmarkColor;
  created_at: string;
}

export interface BookmarkCreateRequest {
  sessionId: number;
  messageId: number;
  messageIdEnd?: number;
  note?: string;
  color?: BookmarkColor;
}

export interface BookmarkUpdateRequest {
  note?: string;
  color?: BookmarkColor;
}

export type BookmarkResponse = BookmarkRecord;

export type BookmarkListResponse = BookmarkRecord[];

// ─── Stats & Cost ─────────────────────────────────────────────────────────────

export interface ModelBreakdown {
  model: string;
  messageCount: number;
  inputTokens: number;
  outputTokens: number;
  estimatedCost: number;
}

export interface SessionStatsResponse {
  sessionId: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCacheReadTokens: number;
  totalCacheCreationTokens: number;
  estimatedCostUsd: number;
  cacheHitRate: number;
  messageCount: number;
  modelBreakdown: ModelBreakdown[];
}

export interface PerMessageCost {
  messageId: number;
  sequenceNum: number;
  timestamp: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheCreationTokens: number;
  estimatedCostUsd: number;
  model: string | null;
}

export type PerMessageCostResponse = PerMessageCost[];

// ─── File Activity ────────────────────────────────────────────────────────────

export type FileAction =
  | "read"
  | "edit"
  | "write"
  | "bash_ref"
  | "glob"
  | "grep";

export interface FileActivityRecord {
  id: number;
  session_id: number;
  message_id: number;
  file_path: string;
  action: FileAction;
  sequence_num: number;
  tool_use_id: string | null;
}

export interface FileActivitySummary {
  file_path: string;
  actions: FileAction[];
  frequency: number;
  first_message_id: number;
  first_sequence_num: number;
}

export interface FileActivityResponse {
  files: FileActivitySummary[];
  total: number;
}

// ─── Error Detection ──────────────────────────────────────────────────────────

export type ErrorType =
  | "tool_error"
  | "bash_nonzero"
  | "permission_denied"
  | "retry";

export interface DetectedErrorRecord {
  id: number;
  session_id: number;
  message_id: number;
  block_id: number | null;
  error_type: ErrorType;
  summary: string;
  sequence_num: number;
}

export type ErrorListResponse = DetectedErrorRecord[];

// ─── Export ──────────────────────────────────────────────────────────────────

export type ExportFormat = "md" | "html" | "pdf";

export interface ExportRequest {
  format: ExportFormat;
  filters?: {
    excludeThinking?: boolean;
    excludeToolUse?: boolean;
    excludeToolResult?: boolean;
  };
  scope?: {
    messageIdStart?: number;
    messageIdEnd?: number;
    bookmarkedOnly?: boolean;
  };
  includeMetadata?: boolean;
}

// ─── Compare ─────────────────────────────────────────────────────────────────

export interface SessionComparisonSide {
  session: SessionRecord;
  stats: SessionStatsResponse;
}

export interface CompareResponse {
  sessionA: SessionComparisonSide;
  sessionB: SessionComparisonSide;
}

// ─── Error Responses ─────────────────────────────────────────────────────────

export interface ApiError {
  error: string;
  message: string;
  statusCode: number;
}
