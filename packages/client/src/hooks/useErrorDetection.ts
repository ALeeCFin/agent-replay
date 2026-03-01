import { useMemo } from "react";
import { useSessionErrors } from "../api/hooks.js";
import type { DetectedErrorRecord, ErrorType } from "@claude-replay/shared";

interface UseErrorDetectionResult {
  errorList: DetectedErrorRecord[];
  errorCount: number;
  hasError: (messageId: number) => boolean;
  errorMessageIds: Set<number>;
  isLoading: boolean;
}

const ERROR_TYPE_ICONS: Record<ErrorType, string> = {
  tool_error: "!",
  bash_nonzero: "X",
  permission_denied: "O",
  retry: "~",
};

export function getErrorTypeIcon(errorType: ErrorType): string {
  return ERROR_TYPE_ICONS[errorType] ?? "!";
}

export function useErrorDetection(sessionId: number | null): UseErrorDetectionResult {
  const { data: errorList = [], isLoading } = useSessionErrors(sessionId);

  const errorMessageIds = useMemo(() => {
    return new Set(errorList.map((e) => e.message_id));
  }, [errorList]);

  const hasError = useMemo(() => {
    return (messageId: number): boolean => errorMessageIds.has(messageId);
  }, [errorMessageIds]);

  return {
    errorList,
    errorCount: errorList.length,
    hasError,
    errorMessageIds,
    isLoading,
  };
}
