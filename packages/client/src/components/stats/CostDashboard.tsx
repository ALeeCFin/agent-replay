import React from "react";
import { useSessionStats, usePerMessageCost } from "../../api/hooks.js";
import { CostSparkline } from "./CostSparkline.js";
import type { ModelBreakdown } from "@claude-replay/shared";

interface CostDashboardProps {
  sessionId: number;
  onJumpToMessage: (messageId: number) => void;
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

function cacheHitClass(rate: number): string {
  if (rate > 70) return "cache-hit-high";
  if (rate > 30) return "cache-hit-medium";
  return "cache-hit-low";
}

function StatItem({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
      <div
        className={`stat-value ${className ?? ""}`}
        style={{
          font: "600 var(--text-xl) var(--font-display)",
          fontVariantNumeric: "tabular-nums",
          color: "var(--text-primary)",
        }}
      >
        {value}
      </div>
      <div
        className="stat-label"
        style={{
          font: "500 var(--text-xs) var(--font-body)",
          textTransform: "uppercase",
          letterSpacing: "0.08em",
          color: "var(--text-muted)",
        }}
      >
        {label}
      </div>
    </div>
  );
}

function ModelRow({ breakdown }: { breakdown: ModelBreakdown }) {
  const shortName = breakdown.model.replace("claude-", "").slice(0, 20);
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "3px 0" }}>
      <span style={{ font: "400 var(--text-xs) var(--font-mono)", color: "var(--text-secondary)" }}>
        {shortName}
      </span>
      <span style={{ font: "500 var(--text-xs) var(--font-mono)", color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" }}>
        {breakdown.messageCount} msgs · {formatCost(breakdown.estimatedCost)}
      </span>
    </div>
  );
}

export function CostDashboard({ sessionId, onJumpToMessage }: CostDashboardProps): React.ReactElement {
  const { data: stats, isLoading: statsLoading } = useSessionStats(sessionId);
  const { data: perMsg = [] } = usePerMessageCost(sessionId);

  if (statsLoading || !stats) {
    return (
      <div className="cost-dashboard" style={{ background: "var(--bg-secondary)", borderBottom: "1px solid var(--border-default)", padding: "10px 16px" }}>
        <span style={{ color: "var(--text-muted)", fontSize: "var(--text-xs)" }}>Loading stats...</span>
      </div>
    );
  }

  const cacheClass = cacheHitClass(stats.cacheHitRate);
  const totalTokens = stats.totalInputTokens + stats.totalOutputTokens;

  return (
    <div
      className="cost-dashboard"
      style={{
        background: "var(--bg-secondary)",
        borderBottom: "1px solid var(--border-default)",
        padding: "10px 16px",
        display: "flex",
        gap: "24px",
        alignItems: "flex-start",
        flexWrap: "wrap",
      }}
    >
      <StatItem label="Total Tokens" value={formatTokens(totalTokens)} />
      <StatItem label="Est. Cost (USD)" value={formatCost(stats.estimatedCostUsd)} />
      <StatItem
        label="Cache Hit Rate"
        value={`${stats.cacheHitRate.toFixed(1)}%`}
        className={cacheClass}
      />
      <StatItem label="Messages" value={String(stats.messageCount)} />

      {stats.modelBreakdown.length > 0 && (
        <div style={{ borderLeft: "1px solid var(--border-subtle)", paddingLeft: "24px", minWidth: "200px" }}>
          <div style={{ font: "500 var(--text-xs) var(--font-body)", textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--text-muted)", marginBottom: "6px" }}>
            Models
          </div>
          {stats.modelBreakdown.map((b) => (
            <ModelRow key={b.model} breakdown={b} />
          ))}
        </div>
      )}

      {perMsg.length > 0 && (
        <div style={{ borderLeft: "1px solid var(--border-subtle)", paddingLeft: "24px" }}>
          <div style={{ font: "500 var(--text-xs) var(--font-body)", textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--text-muted)", marginBottom: "6px" }}>
            Cost / Turn
          </div>
          <CostSparkline data={perMsg} onJumpToMessage={onJumpToMessage} width={180} height={40} />
        </div>
      )}
    </div>
  );
}
