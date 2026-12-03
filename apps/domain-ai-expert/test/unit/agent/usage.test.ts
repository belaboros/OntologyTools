import { describe, expect, it } from "vitest";
import { estimateCost, priceFor } from "../../../src/agent/index.ts";
import { only, recording, setup } from "../../support/agent.ts";

describe("usage and cost (FR-17, AC-16 usage)", () => {
  it("prices tokens with the built-in table, cache writes at 1.25x input and cache reads at the cache price", () => {
    const price = priceFor("claude-opus-5-5", {})!;
    expect(price).toEqual({ input: 4, output: 20, cacheRead: 0.2 });
    const cost = estimateCost(price, { inputTokens: 1_000_000, outputTokens: 100_000, cacheReadTokens: 1_000_000, cacheWriteTokens: 1_000_000 });
    expect(cost).toBeCloseTo(4 + 2 + 0.2 + 5, 6);
  });

  it("uses the environment overrides, and gives no price for an unknown model", () => {
    expect(priceFor("claude-opus-5-5", { DOMAIN_EXPERT_PRICE_INPUT_PER_MTOK: "1", DOMAIN_EXPERT_PRICE_OUTPUT_PER_MTOK: "2" })).toEqual({ input: 1, output: 2, cacheRead: 0.1 });
    expect(priceFor("some-other-model", {})).toBeUndefined();
  });

  it("emits one usage event per answer with tokens over all steps, cost and elapsed time", async () => {
    const { ask } = setup(recording("not-covered.json"));
    const events = await ask("Kubernetes?");
    const usage = only(events, "usage");
    expect(usage).toHaveLength(1);
    expect(usage[0]).toMatchObject({ inputTokens: 1900, outputTokens: 100, model: "claude-opus-5-5" });
    expect(usage[0]!.costUsd).toBeCloseTo((1900 * 4 + 100 * 20) / 1e6, 9);
    expect(usage[0]!.elapsedMs).toBeGreaterThanOrEqual(0);
    expect(events.at(-1)?.type).toBe("usage");
  });
});
