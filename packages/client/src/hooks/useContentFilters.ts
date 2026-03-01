import { useCallback } from "react";
import {
  useLayoutStore,
  type ContentType,
} from "../stores/layout-store.js";
import type { ContentBlockRecord } from "@claude-replay/shared";

export function useContentFilters() {
  const visibleContentTypes = useLayoutStore((s) => s.visibleContentTypes);
  const toggleContentType = useLayoutStore((s) => s.toggleContentType);

  const isVisible = useCallback(
    (blockType: ContentBlockRecord["block_type"] | "user" | "code" | "tokens") => {
      return visibleContentTypes.has(blockType as ContentType);
    },
    [visibleContentTypes]
  );

  const toggleType = useCallback(
    (type: ContentType) => {
      toggleContentType(type);
    },
    [toggleContentType]
  );

  const filteredBlocks = useCallback(
    (blocks: ContentBlockRecord[]): ContentBlockRecord[] => {
      return blocks.filter((block) => {
        return visibleContentTypes.has(block.block_type as ContentType);
      });
    },
    [visibleContentTypes]
  );

  return { isVisible, toggleType, filteredBlocks, visibleContentTypes };
}
