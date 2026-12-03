import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseGolden, report, runGolden } from "../../../src/eval/index.ts";
import { parseRecording, ReplayModelClient } from "../../../src/model/index.ts";
import { fixture, FIXTURES } from "../../support/fixtures.ts";

const APP = path.resolve(import.meta.dirname, "../../..");
const DIR = path.join(FIXTURES, "recordings/golden");
const items = parseGolden(readFileSync(path.join(APP, "eval/golden.yaml"), "utf8"));

// The live golden run of 2026-12-03 (claude-opus-5-5, `npm run eval -- --record`), replayed through the
// same tools, citation checks and scoring, so the AC-9/10/14/18 result can be checked without a key.
describe("the recorded live golden run (AC-18)", () => {
  it("has one recording per golden item", () => {
    expect(readdirSync(DIR).map((f) => f.replace(/\.json$/, "")).sort()).toEqual(items.map((i) => i.id).sort());
  });

  it("passes at least 90 % when replayed", async () => {
    const results = await runGolden({
      items,
      file: "acme-v2.owl.ttl",
      text: fixture("acme-v2.owl.ttl"),
      model: (item) => new ReplayModelClient(parseRecording(readFileSync(path.join(DIR, `${item.id}.json`), "utf8"))),
      settings: { modelId: "claude-opus-5-5", maxToolCalls: 10, env: {} },
    });
    const out = report(results);
    expect(out.lines.filter((l) => l.startsWith("FAIL"))).toEqual([]);
    expect(out.exitCode).toBe(0);
  });
});
