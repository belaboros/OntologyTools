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
});
