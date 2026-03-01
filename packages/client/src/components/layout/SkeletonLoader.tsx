/**
 * SkeletonLoader — placeholder UI shown while message list is loading.
 * Uses animated shimmer blocks matching message bubble dimensions.
 */
import React from "react";

interface SkeletonLoaderProps {
  count?: number;
}

export function MessageListSkeleton({ count = 5 }: SkeletonLoaderProps): React.ReactElement {
  return (
    <div style={{ padding: "8px 0" }}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonMessage key={i} isUser={i % 3 === 0} />
      ))}
      <style>{`
        @keyframes shimmer {
          0% { background-position: -400px 0; }
          100% { background-position: 400px 0; }
        }
        .skeleton-shimmer {
          background: linear-gradient(
            90deg,
            var(--bg-surface) 0%,
            var(--bg-elevated) 50%,
            var(--bg-surface) 100%
          );
          background-size: 800px 100%;
          animation: shimmer 1.5s ease-in-out infinite;
          border-radius: 2px;
        }
      `}</style>
    </div>
  );
}

function SkeletonMessage({ isUser }: { isUser: boolean }): React.ReactElement {
  const borderColor = isUser ? "var(--color-user)" : "var(--color-assistant)";

  return (
    <div
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-subtle)",
        borderLeft: `3px solid ${borderColor}`,
        padding: "12px 16px",
        margin: "2px 0",
        display: "flex",
        flexDirection: "column",
        gap: "8px",
      }}
    >
      <div className="skeleton-shimmer" style={{ height: "12px", width: "80px" }} />
      <div className="skeleton-shimmer" style={{ height: "14px", width: "100%" }} />
      <div className="skeleton-shimmer" style={{ height: "14px", width: `${60 + Math.random() * 30}%` }} />
      {!isUser && <div className="skeleton-shimmer" style={{ height: "14px", width: `${40 + Math.random() * 40}%` }} />}
    </div>
  );
}

export function LoadingSpinner({ label = "Loading..." }: { label?: string }): React.ReactElement {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "8px",
        padding: "24px",
        color: "var(--text-muted)",
        fontFamily: "var(--font-body)",
        fontSize: "var(--text-sm)",
      }}
    >
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
      <div
        style={{
          width: "16px",
          height: "16px",
          border: "2px solid var(--border-default)",
          borderTopColor: "var(--accent-primary)",
          borderRadius: "50%",
          animation: "spin 0.7s linear infinite",
        }}
        aria-hidden="true"
      />
      {label}
    </div>
  );
}

export function EmptyState({ message }: { message: string }): React.ReactElement {
  return (
    <div
      style={{
        flex: 1,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "var(--text-muted)",
        fontFamily: "var(--font-body)",
        fontSize: "var(--text-sm)",
        padding: "32px",
        textAlign: "center",
      }}
    >
      {message}
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}): React.ReactElement {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "12px",
        padding: "8px 16px",
        background: "#1a1215",
        border: "1px solid #3a1a1a",
        borderLeft: "3px solid var(--color-error)",
        margin: "8px",
        borderRadius: "2px",
      }}
    >
      <span
        style={{
          fontFamily: "var(--font-body)",
          fontSize: "var(--text-sm)",
          color: "var(--color-error)",
          flex: 1,
        }}
      >
        {message}
      </span>
      {onRetry && (
        <button
          onClick={onRetry}
          style={{
            background: "transparent",
            border: "1px solid var(--color-error)",
            borderRadius: "2px",
            color: "var(--color-error)",
            cursor: "pointer",
            fontFamily: "var(--font-body)",
            fontSize: "var(--text-xs)",
            padding: "2px 8px",
            flexShrink: 0,
          }}
        >
          Retry
        </button>
      )}
    </div>
  );
}
