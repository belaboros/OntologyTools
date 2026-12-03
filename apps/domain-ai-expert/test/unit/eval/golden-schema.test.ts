import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseGolden } from "../../../src/eval/index.ts";
import { runTool } from "../../../src/tools/index.ts";
import { evidenceFor, FULL_SCOPE, loadFixture } from "../../support/reasoning.ts";

const APP = path.resolve(import.meta.dirname, "../../..");
const items = parseGolden(readFileSync(path.join(APP, "eval/golden.yaml"), "utf8"));
const ontology = loadFixture("acme-v2.owl.ttl");
const evidence = evidenceFor("acme-v2.owl.ttl");

describe("the golden set (T24)", () => {
  it("loads and has the kinds the plan asks for", () => {
    const count = (kind: string) => items.filter((i) => i.kind === kind).length;
    expect(items.length).toBeGreaterThanOrEqual(18);
    expect([count("question"), count("statement"), count("consultation"), count("out-of-scope"), count("teacher")]).toEqual([6, 6, 3, 2, 2]);
  });

  it("covers True, False by disjointness and by cardinality, Unknown, Partly, and DEV→PRD (AC-10)", () => {
    const overall = items.flatMap((i) => (i.expect ? [i.expect.overall] : []));
    expect(new Set(overall)).toEqual(new Set(["True", "False", "Partly"]));
    expect(items.some((i) => i.expect?.parts.includes("Unknown"))).toBe(true);
    expect(items.find((i) => i.id === "S5-dev-to-prd")?.expect?.overall).toBe("False");
  });

  it("names only IRIs that exist in the fixture", () => {
    const expand = (name: string) => (name.startsWith(":") ? ontology.prefixes[""] + name.slice(1) : name);
    const missing = items.flatMap((i) => [...i.requiredIris, ...i.forbiddenCitations]).filter((name) => !ontology.elements.has(expand(name)));
    expect(missing).toEqual([]);
  });

  it("expects the verdicts the reasoner gives for each reference hypothesis", () => {
    for (const item of items.filter((i) => i.reference)) {
      const run = runTool(evidence, FULL_SCOPE, "check_statement", { parts: item.reference!.map((r, n) => ({ text: `part ${n + 1}`, ...r })) });
      if (!run.ok) throw new Error(`${item.id}: ${run.error}`);
      const result = run.output as { overall: string; parts: { verdict: string }[] };
      expect({ id: item.id, overall: result.overall, parts: result.parts.map((p) => p.verdict) }).toEqual({ id: item.id, ...item.expect });
    }
  });

  it("rejects an item without expect for a statement, and duplicate ids", () => {
    expect(() => parseGolden("- { id: S9, kind: statement, input: x }")).toThrow();
    expect(() => parseGolden("- { id: Q9, kind: question, input: x }\n- { id: Q9, kind: question, input: y }")).toThrow();
  });
});
