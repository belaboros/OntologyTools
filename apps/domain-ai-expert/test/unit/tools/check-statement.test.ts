import { describe, expect, it } from "vitest";
import { runTool, type ToolScope } from "../../../src/tools/index.ts";
import { evidenceFor, FULL_SCOPE } from "../../support/reasoning.ts";

const evidence = evidenceFor("acme-v2.owl.ttl");

interface PartOut {
  text: string;
  verdict: string;
  basis: string[];
  hiddenBasis?: number;
  note?: string;
  clash?: unknown;
}

function check(parts: { text: string; given: string[]; claim: string[] }[], scope: ToolScope = FULL_SCOPE) {
  const r = runTool(evidence, scope, "check_statement", { parts });
  if (!r.ok) throw new Error(r.error);
  return r.output as { overall: string; parts: PartOut[] };
}

describe("check_statement (FR-11, AC-10)", () => {
  it("gives a verdict per part and overall, decided by the reasoner", () => {
    const result = check([
      { text: "Every LAB_to_DEV step is a process step", given: [], claim: [":LAB_to_DEV rdfs:subClassOf :ProcessStep"] },
      {
        text: "A PlatformResource can be promoted directly from DEV to PRD",
        given: ["_:s a :PromotionStep", "_:s :promotes _:r", "_:r a :PlatformResource"],
        claim: ["_:s :fromEnvironment :DEV", "_:s :toEnvironment :PRD"],
      },
    ]);
    expect(result.parts.map((p) => p.verdict)).toEqual(["True", "False"]);
    expect(result.overall).toBe("Partly");
    expect(result.parts[1]!.basis).toEqual(expect.arrayContaining([":PromotionStep rdfs:subClassOf (:LAB_to_DEV or :DEV_to_ACC or :ACC_to_PRD)"]));
    expect(result.parts[1]!.basis.every((b) => !b.startsWith("_:"))).toBe(true);
    expect(result.parts[1]!.clash).toBeDefined();
  });

  it("resolves class expressions in the notation to the ontology's own", () => {
    const result = check([{ text: "LAB_to_DEV starts in LAB", given: [], claim: [":LAB_to_DEV rdfs:subClassOf (:fromEnvironment value :LAB)"] }]);
    expect(result.parts[0]!.verdict).toBe("True");
  });

  it("answers Unknown with a note when a triple does not parse", () => {
    const result = check([{ text: "garbage", given: [], claim: ["Dataset is owned by Team"] }]);
    expect(result.parts[0]!.verdict).toBe("Unknown");
    expect(result.parts[0]!.note).toMatch(/notation/);
  });

  it("leaves the chain out below the technical level but keeps the basis within the level", () => {
    const scope = { level: 3, showTechnical: false, named: new Set<string>() };
    const result = check([{ text: "LAB is part of the platform", given: [], claim: [":LAB :partOf :AcmeAnalyticalPlatform"] }], scope);
    expect(result.parts[0]!.verdict).toBe("True");
    expect(JSON.stringify(result)).not.toContain("\"chain\"");
    expect(result.parts[0]!.basis).toEqual([":hasPart owl:inverseOf :partOf", ":AcmeAnalyticalPlatform :hasPart :LAB"]);
    const technical = check([{ text: "x", given: [], claim: [":LAB_to_DEV rdfs:subClassOf :ProcessStep"] }], scope);
    expect(technical.parts[0]!.hiddenBasis).toBeGreaterThan(0);
  });
});
