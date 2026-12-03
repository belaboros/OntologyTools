// The cost estimate (FR-17): USD per million tokens, input / output / cache read; cache writes cost 1.25x
// input. Source: the Claude API model table cached 2026-11-03. DOMAIN_EXPERT_PRICE_*_PER_MTOK override it.
export interface Price {
  input: number;
  output: number;
  cacheRead: number;
}

export interface TokenCounts {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

const TABLE: Readonly<Record<string, Price>> = {
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01 },
  "claude-fable-5-2": { input: 8, output: 40, cacheRead: 0.2 },
};

function number(value: string | undefined): number | undefined {
  if (value === undefined || value.trim() === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

export function priceFor(model: string, env: Readonly<Record<string, string | undefined>>): Price | undefined {
  const input = number(env.DOMAIN_EXPERT_PRICE_INPUT_PER_MTOK);
  const output = number(env.DOMAIN_EXPERT_PRICE_OUTPUT_PER_MTOK);
  const table = Object.hasOwn(TABLE, model) ? TABLE[model] : undefined;
  if (input !== undefined && output !== undefined) return { input, output, cacheRead: input * 0.1 };
  return table;
}

export function estimateCost(price: Price, t: TokenCounts): number {
  return (t.inputTokens * price.input + t.cacheWriteTokens * price.input * 1.25 + t.cacheReadTokens * price.cacheRead + t.outputTokens * price.output) / 1e6;
}
