import { describe, expect, it } from "vitest";
import { parseOntology } from "../../../src/graph/index.ts";
import { reason } from "../../../src/reasoner/index.ts";
import { fixture } from "../../support/fixtures.ts";

// AC-20 (NFR performance): ACME v2 loads and reasons in under 2 s.
describe("timing (AC-20)", () => {
  it("parses and reasons over ACME v2 in under 2 s", () => {
    const text = fixture("acme-v2.owl.ttl");
    const start = performance.now();
    const parsed = parseOntology(text);
    if (!parsed.ok) throw new Error(parsed.error.message);
    const reasoning = reason(parsed.ontology.store);
    const elapsed = performance.now() - start;
    expect(reasoning.inferred().length).toBeGreaterThan(0);
    expect(elapsed).toBeLessThan(2000);
  });
});

import { createEvidence, runTool } from "../../../src/tools/index.ts";

describe("tool timing (AC-20)", () => {
  const parsed = parseOntology(fixture("acme-v2.owl.ttl"));
  if (!parsed.ok) throw new Error(parsed.error.message);
  const evidence = createEvidence(parsed.ontology, reason(parsed.ontology.store));
  const scope = { level: 3, showTechnical: true, named: new Set<string>() };
  const calls: [string, unknown][] = [
    ["search", { terms: ["promotion", "environment", "approval"], limit: 25 }],
    ["describe", { iri: ":PlatformResource" }],
    ["describe", { iri: ":LAB_to_DEV" }],
    ["neighbours", { iri: ":PromotionStep", depth: 3 }],
    ["check_statement", { parts: [{ text: "DEV to PRD", given: ["_:s a :PromotionStep", "_:s :promotes _:r", "_:r a :PlatformResource"], claim: ["_:s :fromEnvironment :DEV", "_:s :toEnvironment :PRD"] }] }],
  ];
  for (const [tool, input] of calls) {
    it(`${tool} answers in under 200 ms`, () => {
      const start = performance.now();
      const result = runTool(evidence, scope, tool, input);
      const elapsed = performance.now() - start;
      expect(result.ok).toBe(true);
      expect(elapsed).toBeLessThan(200);
    });
  }
});
