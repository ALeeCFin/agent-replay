/**
 * CompareStatsBar — shows side-by-side stats for two sessions being compared.
 * Follows the .compare-stats-bar design spec.
 */
import React from "react";
import { useCompare } from "../../api/hooks.js";
import type { SessionComparisonSide } from "@claude-replay/shared";

interface CompareStatsBarProps {
  sessionIdA: number;
  sessionIdB: number;
}

function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function formatCost(usd: number): string {
  if (usd < 0.001) return `$${usd.toFixed(5)}`;
  if (usd < 1) return `$${usd.toFixed(4)}`;
  return `$${usd.toFixed(2)}`;
}

function formatDuration(createdAt: string, modifiedAt: string): string {
  const diffMs = new Date(modifiedAt).getTime() - new Date(createdAt).getTime();
  const mins = Math.round(diffMs / 60_000);
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

interface SessionSideStatsProps {
  side: SessionComparisonSide;
  align: "left" | "right";
}

function SessionSideStats({ side, align }: SessionSideStatsProps): React.ReactElement {
  const { session, stats } = side;
  const label = session.summary ?? session.first_prompt ?? "Untitled";
  const totalTokens = stats.totalInputTokens + stats.totalOutputTokens;
  const duration = formatDuration(session.created_at, session.modified_at);

  const itemStyle: React.CSSProperties = {
    display: "flex",
    flexDirection: "column",
    gap: "1px",
    alignItems: align === "right" ? "flex-end" : "flex-start",
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "6px", overflow: "hidden" }}>
      <div
        style={{
          fontFamily: "var(--font-body)",
          fontSize: "var(--text-sm)",
          color: "var(--text-primary)",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          textAlign: align,
        }}
        title={label}
      >
        {label.length > 50 ? label.slice(0, 50) + "…" : label}
      </div>
      <div
        style={{
          display: "flex",
          gap: "16px",
          flexDirection: align === "right" ? "row-reverse" : "row",
          flexWrap: "wrap",
        }}
      >
        <StatChip label="Tokens" value={formatTokens(totalTokens)} />
        <StatChip label="Cost" value={formatCost(stats.estimatedCostUsd)} />
        <StatChip label="Msgs" value={String(stats.messageCount)} />
        <StatChip label="Duration" value={duration} />
        {session.git_branch && <StatChip label="Branch" value={session.git_branch} />}
      </div>
    </div>
  );
}

function StatChip({ label, value }: { label: string; value: string }): React.ReactElement {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1px" }}>
      <span
        style={{
          fontFamily: "var(--font-display)",
          fontSize: "var(--text-sm)",
          fontWeight: 600,
          fontVariantNumeric: "tabular-nums",
          color: "var(--text-primary)",
        }}
      >
        {value}
      </span>
      <span
        style={{
          fontFamily: "var(--font-body)",
          fontSize: "var(--text-xs)",
          textTransform: "uppercase",
          letterSpacing: "0.08em",
          color: "var(--text-muted)",
        }}
      >
        {label}
      </span>
    </div>
  );
}

export function CompareStatsBar({ sessionIdA, sessionIdB }: CompareStatsBarProps): React.ReactElement {
  const { data, isLoading } = useCompare(sessionIdA, sessionIdB);

  if (isLoading || !data) {
    return (
      <div
        className="compare-stats-bar"
        style={{ padding: "8px 16px", color: "var(--text-muted)", fontSize: "var(--text-xs)" }}
      >
        Loading comparison...
      </div>
    );
  }

  return (
    <div
      className="compare-stats-bar"
      style={{
        background: "var(--bg-secondary)",
        borderBottom: "1px solid var(--border-default)",
        display: "grid",
        gridTemplateColumns: "1fr auto 1fr",
        padding: "8px 16px",
        gap: "12px",
        alignItems: "start",
        flexShrink: 0,
      }}
    >
      <SessionSideStats side={data.sessionA} align="left" />
      <div className="compare-divider" style={{ width: "1px", background: "var(--border-default)", alignSelf: "stretch" }} />
      <SessionSideStats side={data.sessionB} align="right" />
    </div>
  );
}
