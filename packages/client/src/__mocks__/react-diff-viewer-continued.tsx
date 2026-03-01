/**
 * Mock for react-diff-viewer-continued in test environment.
 * The real library uses web workers which are not available in jsdom.
 */
import React from "react";

export enum DiffMethod {
  CHARS = "diffChars",
  WORDS = "diffWords",
  WORDS_WITH_SPACE = "diffWordsWithSpace",
  LINES = "diffLines",
  TRIMMED_LINES = "diffTrimmedLines",
  SENTENCES = "diffSentences",
  CSS = "diffCss",
}

interface DiffViewerProps {
  oldValue: string;
  newValue: string;
  splitView?: boolean;
  leftTitle?: string;
  rightTitle?: string;
}

const ReactDiffViewer = React.forwardRef<HTMLDivElement, DiffViewerProps>(
  ({ oldValue, newValue, leftTitle, rightTitle }, ref) => (
    <div ref={ref} data-testid="diff-viewer">
      {leftTitle != null && <div data-testid="diff-left-title">{leftTitle}</div>}
      {rightTitle != null && <div data-testid="diff-right-title">{rightTitle}</div>}
      <div data-testid="diff-old">{oldValue}</div>
      <div data-testid="diff-new">{newValue}</div>
    </div>
  )
);

ReactDiffViewer.displayName = "ReactDiffViewer";

export default ReactDiffViewer;
