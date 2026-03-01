/**
 * Parameter builder for DB INSERT statements.
 * Keeps the mapping from ContentBlock union types to flat tuples in one place.
 */
import type { ContentBlock } from "@claude-replay/shared";

export type MessageInsertParams = [
  number,        // session_id
  string | null, // message_api_id
  string,        // uuid
  string | null, // parent_uuid
  string,        // type
  string,        // role
  number,        // sequence_num
  string,        // timestamp
  string | null, // content_text
  string | null, // content_json
  string | null, // model
  number,        // is_sidechain
  string | null, // cwd
  string | null, // git_branch
  number | null, // input_tokens
  number | null, // output_tokens
  number | null, // cache_read_tokens
  number | null, // cache_creation_tokens
];

export type BlockInsertParams = [
  number,        // message_id
  number,        // block_index
  string,        // block_type
  string | null, // text_content
  string | null, // thinking_text
  string | null, // tool_name
  string | null, // tool_input_json
  string | null, // tool_use_id
  string | null, // tool_result_content
  number,        // is_error
];

export type FileActivityInsertParams = [
  number,        // session_id
  number,        // message_id
  string,        // file_path
  string,        // action
  number,        // sequence_num
  string | null, // tool_use_id
];

export type ErrorInsertParams = [
  number,        // session_id
  number,        // message_id
  number | null, // block_id
  string,        // error_type
  string,        // summary
  number,        // sequence_num
];

export function buildBlockParams(
  messageId: number,
  blockIdx: number,
  block: ContentBlock
): BlockInsertParams {
  switch (block.type) {
    case "thinking":
      return [messageId, blockIdx, "thinking", null, block.thinking, null, null, null, null, 0];

    case "text":
      return [messageId, blockIdx, "text", block.text, null, null, null, null, null, 0];

    case "tool_use":
      return [
        messageId,
        blockIdx,
        "tool_use",
        null,
        null,
        block.name,
        JSON.stringify(block.input),
        block.id,
        null,
        0,
      ];

    case "tool_result": {
      const resultContent = typeof block.content === "string"
        ? block.content
        : JSON.stringify(block.content);
      return [
        messageId,
        blockIdx,
        "tool_result",
        null,
        null,
        null,
        null,
        block.tool_use_id,
        resultContent,
        block.is_error === true ? 1 : 0,
      ];
    }
  }
}
