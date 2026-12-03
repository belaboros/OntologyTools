import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { checkReferences, parseGolden } from "../../../src/eval/index.ts";
import { fixture } from "../../support/fixtures.ts";

const APP = path.resolve(import.meta.dirname, "../../..");
const items = parseGolden(readFileSync(path.join(APP, "eval/golden.yaml"), "utf8"));
const checked = checkReferences(items, fixture("acme-v2.owl.ttl"));
if (!checked.ok) throw new Error(checked.error);
const failures = (match: RegExp) => checked.results.flatMap((r) => r.reasons.filter((reason) => match.test(reason)).map((reason) => `${r.id}: ${reason}`));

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
    expect(failures(/^no element /)).toEqual([]);
  });

  it("expects the verdicts the reasoner gives for each reference hypothesis", () => {
    expect(checked.results.filter((r) => items.find((i) => i.id === r.id)?.reference).length).toBeGreaterThan(0);
    expect(failures(/^(verdict|check_statement)/)).toEqual([]);
  });

  it("rejects an item without expect for a statement, and duplicate ids", () => {
    expect(() => parseGolden("- { id: S9, kind: statement, input: x }")).toThrow();
    expect(() => parseGolden("- { id: Q9, kind: question, input: x }\n- { id: Q9, kind: question, input: y }")).toThrow();
  });
});
