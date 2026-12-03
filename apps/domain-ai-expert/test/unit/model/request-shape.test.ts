import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { AnthropicModelClient, buildParams, ModelError, type ModelConfig, type ModelRequest } from "../../../src/model/index.ts";

const config: ModelConfig = { model: "claude-opus-5-5", effort: "medium", fallbacks: true, maxTokens: 64000 };
const tool = { name: "search", description: "d", strict: true, input_schema: { type: "object" as const, properties: {}, required: [], additionalProperties: false } };
const request: ModelRequest = { system: "be exact", tools: [tool], messages: [{ role: "user", content: "hi" }] };

describe("the Claude request (plan 0008, model-client)", () => {
  it("uses adaptive thinking, the effort, top-level caching and server-side fallbacks", () => {
    const p = buildParams(config, request);
    expect(p).toMatchObject({
      model: "claude-opus-5-5",
      max_tokens: 64000,
      thinking: { type: "adaptive" },
      output_config: { effort: "medium" },
      cache_control: { type: "ephemeral" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: "be exact",
    });
    expect(p.tools).toEqual([tool]);
    expect(p).not.toHaveProperty("tool_choice");
    expect(JSON.stringify(p.tools)).not.toContain("eager_input_streaming");
  });

  it("leaves fallbacks out when they are off; the final request after the cap forbids tool use but keeps the tools", () => {
    const p = buildParams({ ...config, fallbacks: false }, { ...request, noTools: true });
    expect(p).not.toHaveProperty("fallbacks");
    expect(p).not.toHaveProperty("betas");
    expect(p.tools).toEqual([tool]);
    expect(p.tool_choice).toEqual({ type: "none" });
  });
});

function failingClient(error: Error): Anthropic {
  return { beta: { messages: { stream: () => { throw error; } } } } as unknown as Anthropic;
}

async function drain(client: AnthropicModelClient): Promise<void> {
  for await (const _ of client.stream(request)) void _;
}

describe("SDK errors become ModelErrors, most specific first", () => {
  const headers = new Headers();
  const cases: [Error, string][] = [
    [new Anthropic.AuthenticationError(401, {}, "bad key", headers), "auth"],
    [new Anthropic.RateLimitError(429, {}, "slow", headers), "rate_limit"],
    [new Anthropic.InternalServerError(500, {}, "boom", headers), "api"],
    [new Anthropic.APIConnectionError({ message: "offline" }), "connection"],
  ];
  for (const [error, kind] of cases) {
    it(`${error.constructor.name} -> ${kind}`, async () => {
      const promise = drain(new AnthropicModelClient(config, failingClient(error)));
      await expect(promise).rejects.toBeInstanceOf(ModelError);
      await expect(promise).rejects.toMatchObject({ kind });
    });
  }
});
