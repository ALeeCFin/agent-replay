/**
 * ErrorBoundary — React class error boundary.
 * Wraps children; on uncaught render error shows a styled error banner with retry.
 */
import React from "react";

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error("[ErrorBoundary]", error, info.componentStack);
  }

  handleRetry = (): void => {
    this.setState({ hasError: false, error: null });
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <ErrorFallback
          error={this.state.error}
          onRetry={this.handleRetry}
        />
      );
    }
    return this.props.children;
  }
}

function ErrorFallback({
  error,
  onRetry,
}: {
  error: Error | null;
  onRetry: () => void;
}): React.ReactElement {
  return (
    <div
      className="error-summary"
      style={{
        margin: "16px",
        background: "#1a1215",
        border: "1px solid #3a1a1a",
        borderLeft: "3px solid var(--color-error)",
        padding: "12px 16px",
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        borderRadius: "2px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <span
          className="error-type-badge"
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: "var(--text-xs)",
            padding: "1px 4px",
            background: "#2a1515",
            border: "1px solid var(--color-error)",
            borderRadius: "2px",
            color: "var(--color-error)",
          }}
        >
          RENDER ERROR
        </span>
        <span
          style={{
            fontFamily: "var(--font-body)",
            fontSize: "var(--text-sm)",
            color: "var(--text-primary)",
          }}
        >
          {error?.message ?? "An unexpected error occurred"}
        </span>
      </div>
      <button
        onClick={onRetry}
        style={{
          alignSelf: "flex-start",
          background: "transparent",
          border: "1px solid var(--color-error)",
          borderRadius: "2px",
          color: "var(--color-error)",
          cursor: "pointer",
          fontFamily: "var(--font-body)",
          fontSize: "var(--text-xs)",
          padding: "3px 10px",
          transition: "background var(--duration-fast)",
        }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "#2a1515"; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "transparent"; }}
      >
        Retry
      </button>
    </div>
  );
}
