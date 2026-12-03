import { describe, expect, it } from "vitest";
import { checkReferences, parseGolden } from "../../../src/eval/index.ts";
import { fixture } from "../../support/fixtures.ts";

const ontology = fixture("acme-v2.owl.ttl");
const items = parseGolden(`
- id: S1-ok
  kind: statement
  input: LAB is an Environment.
  expect: { overall: "True", parts: ["True"] }
  reference: [{ claim: [":LAB a :Environment"] }]
- id: S2-wrong-verdict
  kind: statement
  input: LAB is an Environment.
  expect: { overall: "False", parts: ["False"] }
  reference: [{ claim: [":LAB a :Environment"] }]
- id: Q1-missing-iri
  kind: question
  input: What is a Gizmo?
  requiredIris: [":Gizmo"]
  forbiddenCitations: [":Widget"]
`);

describe("checkReferences (spec 0010, FR-12)", () => {
  it("passes an item whose IRIs exist and whose reference gives its verdict, and names what fails", () => {
    const out = checkReferences(items, ontology);
    if (!out.ok) throw new Error(out.error);
    expect(out.results).toEqual([
      { id: "S1-ok", pass: true, reasons: [] },
      { id: "S2-wrong-verdict", pass: false, reasons: ["verdict True [True], expected False [False]"] },
      { id: "Q1-missing-iri", pass: false, reasons: ["no element :Gizmo", "no element :Widget"] },
    ]);
  });

  it("reports an ontology that does not parse", () => {
    const out = checkReferences(items, "@prefix : <urn:x#> .\n:a :b");
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.error).toMatch(/line \d+/);
  });
});
