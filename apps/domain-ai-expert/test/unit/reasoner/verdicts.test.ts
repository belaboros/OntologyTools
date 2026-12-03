import { describe, expect, it } from "vitest";
import { FRESH_PREFIX, OWL, RDF_TYPE, RDFS, type Triple } from "../../../src/graph/index.ts";
import { checkHypotheses, type ChainNode, type ClashChain, type HypothesisPart } from "../../../src/reasoner/index.ts";
import { ACME } from "../../support/fixtures.ts";
import { reasonFixture } from "../../support/reasoning.ts";

const { reasoning } = reasonFixture("acme-v2.owl.ttl");
const a = (name: string) => `${ACME}${name}`;
const f = (name: string) => `${FRESH_PREFIX}${name}`;
const type = (s: string, c: string): Triple => [s, RDF_TYPE, c];

function leafKinds(node: ChainNode | ClashChain): string[] {
  const own = node.children.flatMap((c) => (c.children.length === 0 ? [c.kind] : leafKinds(c)));
  return [...own, ...(node.refutations ?? []).flatMap((r) => leafKinds(r.clash))];
}

const devToPrd: HypothesisPart = {
  given: [type(f("s"), a("PromotionStep")), [f("s"), a("promotes"), f("r")], type(f("r"), a("PlatformResource"))],
  claim: [[f("s"), a("fromEnvironment"), a("DEV")], [f("s"), a("toEnvironment"), a("PRD")]],
};

describe("hypothesis verdicts (FR-11, AC-10 deterministic part)", () => {
  it("True: a triple that holds only by inference", () => {
    const result = checkHypotheses(reasoning, [{ claim: [[a("LAB_to_DEV"), RDFS.subClassOf, a("ProcessStep")]] }]);
    expect(result.parts[0]!.verdict).toBe("True");
    expect(result.parts[0]!.evidence[0]!.rule).toBe("scm-sco");
    expect(result.overall).toBe("True");
  });

  it("True: a claim about a fresh individual that follows from what is given", () => {
    const result = checkHypotheses(reasoning, [{ given: [type(f("s"), a("LAB_to_DEV"))], claim: [[f("s"), a("fromEnvironment"), a("LAB")]] }]);
    expect(result.parts[0]!.verdict).toBe("True");
    expect(leafKinds(result.parts[0]!.evidence[0]!)).toContain("hypothesis");
  });

  it("False by disjointness", () => {
    const result = checkHypotheses(reasoning, [{ given: [type(f("s"), a("LAB_to_DEV"))], claim: [type(f("s"), a("DEV_to_ACC"))] }]);
    expect(result.parts[0]!.verdict).toBe("False");
    expect(result.parts[0]!.clash!.rule).toBe("cax-adc");
  });

  it("False by cardinality: a PlatformResource owned by two different ProductTeams", () => {
    const result = checkHypotheses(reasoning, [{
      given: [type(f("r"), a("PlatformResource")), type(f("t1"), a("ProductTeam")), type(f("t2"), a("ProductTeam")), [f("t1"), OWL.differentFrom, f("t2")]],
      claim: [[f("r"), a("ownedBy"), f("t1")], [f("r"), a("ownedBy"), f("t2")]],
    }]);
    expect(result.parts[0]!.verdict).toBe("False");
    expect(result.parts[0]!.clash!.rule).toBe("eq-diff1");
  });

  it("Unknown when a fact is merely missing, never False (open world)", () => {
    const result = checkHypotheses(reasoning, [
      { given: [type(f("r"), a("Dashboard"))], claim: [[f("r"), a("createdBy"), f("team")]] },
      { claim: [[a("DEV_to_ACC"), RDFS.subClassOf, a("Dashboard")]] },
    ]);
    expect(result.parts.map((p) => p.verdict)).toEqual(["Unknown", "Unknown"]);
    expect(result.overall).toBe("Unknown");
  });

  it("Partly when parts disagree", () => {
    const result = checkHypotheses(reasoning, [{ claim: [[a("LAB_to_DEV"), RDFS.subClassOf, a("ProcessStep")]] }, devToPrd]);
    expect(result.parts.map((p) => p.verdict)).toEqual(["True", "False"]);
    expect(result.overall).toBe("Partly");
  });

  it("DEV -> PRD promotion is False through the covering axiom (cov-none), with hypothesis leaves", () => {
    const result = checkHypotheses(reasoning, [devToPrd]);
    const part = result.parts[0]!;
    expect(part.verdict).toBe("False");
    expect(part.clash!.rule).toBe("cov-none");
    expect(part.clash!.refutations).toHaveLength(3);
    expect(leafKinds(part.clash!)).toContain("hypothesis");
    expect(leafKinds(part.clash!).every((k) => ["stated", "hypothesis", "assumption"].includes(k))).toBe(true);
    expect(result.overall).toBe("False");
  });

  it("leaves the ontology's own closure untouched", () => {
    const before = reasoning.store.size;
    checkHypotheses(reasoning, [devToPrd]);
    expect(reasoning.store.size).toBe(before);
  });
});
