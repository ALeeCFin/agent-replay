/**
 * Model pricing constants for cost calculation.
 * All rates are in USD per 1 million tokens.
 *
 * Sources: Anthropic pricing page (as of early 2025).
 * Update these values when Anthropic changes pricing.
 */

export interface ModelPricing {
  /** Cost per 1M input tokens in USD */
  input: number;
  /** Cost per 1M output tokens in USD */
  output: number;
  /** Cost per 1M cache read tokens in USD */
  cacheRead: number;
  /** Cost per 1M cache creation tokens in USD */
  cacheCreation: number;
}

/**
 * Pricing table keyed by model ID string.
 * Model IDs follow the pattern: claude-{family}-{version}-{date}
 */
export const MODEL_PRICING: Record<string, ModelPricing> = {
  // ─── Claude 4 Series ──────────────────────────────────────────────────────

  "claude-opus-4-20250514": {
    input: 15.0,
    output: 75.0,
    cacheRead: 1.5,
    cacheCreation: 18.75,
  },

  "claude-opus-4-5": {
    input: 15.0,
    output: 75.0,
    cacheRead: 1.5,
    cacheCreation: 18.75,
  },

  "claude-sonnet-4-20250514": {
    input: 3.0,
    output: 15.0,
    cacheRead: 0.3,
    cacheCreation: 3.75,
  },

  "claude-sonnet-4-5": {
    input: 3.0,
    output: 15.0,
    cacheRead: 0.3,
    cacheCreation: 3.75,
  },

  // ─── Claude 3.7 Series ────────────────────────────────────────────────────

  "claude-sonnet-3-7-20250219": {
    input: 3.0,
    output: 15.0,
    cacheRead: 0.3,
    cacheCreation: 3.75,
  },

  // ─── Claude 3.5 Series ────────────────────────────────────────────────────

  "claude-sonnet-3-5-20241022": {
    input: 3.0,
    output: 15.0,
    cacheRead: 0.3,
    cacheCreation: 3.75,
  },

  "claude-sonnet-3-5-20240620": {
    input: 3.0,
    output: 15.0,
    cacheRead: 0.3,
    cacheCreation: 3.75,
  },

  "claude-haiku-3-5-20241022": {
    input: 0.8,
    output: 4.0,
    cacheRead: 0.08,
    cacheCreation: 1.0,
  },

  // Alternate key format used in some API responses
  "claude-haiku-3.5-20241022": {
    input: 0.8,
    output: 4.0,
    cacheRead: 0.08,
    cacheCreation: 1.0,
  },

  // ─── Claude 3 Series ──────────────────────────────────────────────────────

  "claude-opus-3-20240229": {
    input: 15.0,
    output: 75.0,
    cacheRead: 1.5,
    cacheCreation: 18.75,
  },

  "claude-sonnet-3-20240229": {
    input: 3.0,
    output: 15.0,
    cacheRead: 0.3,
    cacheCreation: 3.75,
  },

  "claude-haiku-3-20240307": {
    input: 0.25,
    output: 1.25,
    cacheRead: 0.03,
    cacheCreation: 0.3,
  },

  // ─── Fallback / Unknown ───────────────────────────────────────────────────
  // Used when model ID doesn't match any known entry
  "unknown": {
    input: 0,
    output: 0,
    cacheRead: 0,
    cacheCreation: 0,
  },
} as const;

/**
 * Look up pricing for a model ID, with fallback to "unknown" if not found.
 * Handles both exact matches and fuzzy prefix matches for variant model IDs.
 */
export function getModelPricing(modelId: string): ModelPricing {
  // Exact match first
  const exact = MODEL_PRICING[modelId];
  if (exact !== undefined) {
    return exact;
  }

  // Try prefix match (e.g. "claude-sonnet-4-20250514-..." variants)
  for (const [key, pricing] of Object.entries(MODEL_PRICING)) {
    if (modelId.startsWith(key) || key.startsWith(modelId)) {
      return pricing;
    }
  }

  return MODEL_PRICING["unknown"];
}

/**
 * Calculate the estimated USD cost for a set of token counts.
 */
export function calculateCost(
  modelId: string,
  inputTokens: number,
  outputTokens: number,
  cacheReadTokens: number = 0,
  cacheCreationTokens: number = 0
): number {
  const pricing = getModelPricing(modelId);
  const costPerMillion = (tokens: number, rate: number): number =>
    (tokens / 1_000_000) * rate;

  return (
    costPerMillion(inputTokens, pricing.input) +
    costPerMillion(outputTokens, pricing.output) +
    costPerMillion(cacheReadTokens, pricing.cacheRead) +
    costPerMillion(cacheCreationTokens, pricing.cacheCreation)
  );
}
