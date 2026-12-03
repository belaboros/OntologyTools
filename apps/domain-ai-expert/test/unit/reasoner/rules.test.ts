import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { RULES } from "../../../src/reasoner/index.ts";
import { FIXTURES } from "../../support/fixtures.ts";
import { reasonFixture, renderClashes, renderInferred, type RenderedFinding } from "../../support/reasoning.ts";

interface Expected {
  inferred: RenderedFinding[];
  clashes?: RenderedFinding[];
}

// AC-3: one case per entry of RULES, each from test/fixtures/rules/<rule>.ttl vs <rule>.expected.json.
// The expected list is the exact set of inferred triples, each with its rule and premises.
describe("reasoner rules (AC-3)", () => {
  for (const rule of RULES) {
    it(`${rule.name}: produces exactly the expected inferences`, () => {
      const expected = JSON.parse(readFileSync(path.join(FIXTURES, "rules", `${rule.name}.expected.json`), "utf8")) as Expected;
      const { ontology, reasoning } = reasonFixture(`rules/${rule.name}.ttl`);
      expect(renderInferred(ontology, reasoning)).toEqual(expected.inferred);
      expect(renderClashes(ontology, reasoning)).toEqual(expected.clashes ?? []);
      const fired = [...renderInferred(ontology, reasoning), ...renderClashes(ontology, reasoning)].map((f) => f.rule);
      expect(fired).toContain(rule.name);
    });
  }
});
