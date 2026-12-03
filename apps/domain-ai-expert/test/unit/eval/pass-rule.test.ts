import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseGolden, report, runGolden, type GoldenItem } from "../../../src/eval/index.ts";
import { parseRecording, ReplayModelClient } from "../../../src/model/index.ts";
import { fixture, FIXTURES } from "../../support/fixtures.ts";

const DIR = path.join(FIXTURES, "recordings/golden");
const APP = path.resolve(import.meta.dirname, "../../..");
const golden = parseGolden(readFileSync(path.join(APP, "eval/golden.yaml"), "utf8"));
const q1 = golden.find((i) => i.id === "Q1-platform-resource")!;

/** Replays the Q1 recording for every item, so the item's own requiredIris decide whether it passes. */
async function run(items: GoldenItem[]) {
  return runGolden({
    items,
    file: "acme-v2.owl.ttl",
    text: fixture("acme-v2.owl.ttl"),
    model: () => new ReplayModelClient(parseRecording(readFileSync(path.join(DIR, "Q1-platform-resource.json"), "utf8"))),
    settings: { modelId: "claude-opus-5-5", maxToolCalls: 10, env: {} },
  });
}

describe("the pass rule (spec 0010, AC-13)", () => {
  it("exits 1 at a 100 % rule when one item of two fails, 0 at 50 %", async () => {
    const results = await run([q1, { ...q1, id: "Q9-unsatisfiable", requiredIris: [":NoSuchElement"] }]);
    expect(results.map((r) => r.pass)).toEqual([true, false]);
    expect(report(results, 1).exitCode).toBe(1);
    expect(report(results, 1).summary).toMatch(/threshold 100 %/);
    expect(report(results, 0.5).exitCode).toBe(0);
  });

  it("exits 0 at a 100 % rule when every item passes", async () => {
    const results = await run([q1, { ...q1, id: "Q9-same" }]);
    expect(report(results, 1).exitCode).toBe(0);
  });

  it("keeps 90 % as the default", async () => {
    const results = await run([q1, { ...q1, id: "Q9-unsatisfiable", requiredIris: [":NoSuchElement"] }]);
    expect(report(results).exitCode).toBe(1);
    expect(report(results).summary).toMatch(/threshold 90 %/);
  });
});
