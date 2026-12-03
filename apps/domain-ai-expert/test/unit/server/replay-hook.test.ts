import path from "node:path";
import { describe, expect, it } from "vitest";
import { AnthropicModelClient, ReplayModelClient } from "../../../src/model/index.ts";
import { modelFor } from "../../../src/server/index.ts";
import { FIXTURES } from "../../support/fixtures.ts";

const settings = { modelId: "claude-opus-5-5", effort: "medium" as const, fallbacks: true };
const dir = path.join(FIXTURES, "recordings/e2e");

describe("the test-only replay hook (T23)", () => {
  it("replays the recordings in DOMAIN_EXPERT_REPLAY_DIR when NODE_ENV=test", async () => {
    const warnings: string[] = [];
    const model = await modelFor({ NODE_ENV: "test", DOMAIN_EXPERT_REPLAY_DIR: dir }, settings, (w) => warnings.push(w));
    expect(model).toBeInstanceOf(ReplayModelClient);
    expect(warnings).toEqual([]);
  });

  it("is ignored, with a warning, unless NODE_ENV=test", async () => {
    const warnings: string[] = [];
    const model = await modelFor({ NODE_ENV: "production", DOMAIN_EXPERT_REPLAY_DIR: dir }, settings, (w) => warnings.push(w));
    expect(model).toBeInstanceOf(AnthropicModelClient);
    expect(warnings.join("")).toMatch(/ignored/);
  });

  it("uses the Claude API when the hook is not set", async () => {
    expect(await modelFor({}, settings, () => undefined)).toBeInstanceOf(AnthropicModelClient);
  });

  it("keeps the loop flag of the folder's last recording, so it answers every question (spec 0009, T12)", async () => {
    const model = await modelFor({ NODE_ENV: "test", DOMAIN_EXPERT_REPLAY_DIR: path.join(FIXTURES, "recordings/e2e-layout") }, settings, () => undefined);
    const request = { system: [], messages: [], tools: [] } as unknown as Parameters<typeof model.stream>[0];
    for (let i = 0; i < 3; i++) {
      const events = [];
      for await (const e of model.stream(request)) events.push(e);
      expect(events.at(-1)?.type).toBe("final");
    }
  });
});
