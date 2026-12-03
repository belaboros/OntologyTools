import { describe as group, expect, it } from "vitest";
import { runTool, type ToolScope } from "../../../src/tools/index.ts";
import { evidenceFor, FULL_SCOPE } from "../../support/reasoning.ts";

const evidence = evidenceFor("acme-v2.owl.ttl");

interface EvidenceTriple {
  triple: string;
  status: "stated" | "inferred";
  unconfirmed?: true;
  chain?: unknown;
}

interface Description {
  element: string;
  superclasses: EvidenceTriple[];
  subclasses: EvidenceTriple[];
  restrictions: EvidenceTriple[];
  instances: EvidenceTriple[];
  properties: { property: string; range?: string; status: string }[];
  triples: EvidenceTriple[];
  incoming: EvidenceTriple[];
}

function call(name: string, input: unknown, scope: ToolScope = FULL_SCOPE): unknown {
  const result = runTool(evidence, scope, name, input);
  if (!result.ok) throw new Error(result.error);
  return result.output;
}

const describeEl = (iri: string, scope?: ToolScope) => call("describe", { iri }, scope) as Description;

group("describe (FR-5, AC-5)", () => {
  it("returns stated and inferred super- and subclasses, restrictions and properties of :PlatformResource", () => {
    const d = describeEl(":PlatformResource");
    expect(d.element).toBe(":PlatformResource");
    expect(d.subclasses.map((t) => t.triple)).toContain(":Dashboard rdfs:subClassOf :PlatformResource");
    expect(d.restrictions.map((t) => t.triple)).toContain(":PlatformResource rdfs:subClassOf (:createdIn value :LAB)");
    expect(d.properties.map((p) => p.property)).toEqual(expect.arrayContaining([":createdBy", ":createdIn"]));
    expect(d).toMatchSnapshot();
  });

  it("marks inferred superclasses with a chain for :LAB_to_DEV", () => {
    const d = describeEl(":LAB_to_DEV");
    const inferred = d.superclasses.find((t) => t.triple === ":LAB_to_DEV rdfs:subClassOf :ProcessStep");
    expect(inferred?.status).toBe("inferred");
    expect(inferred?.chain).toBeDefined();
    expect(d.superclasses.find((t) => t.triple === ":LAB_to_DEV rdfs:subClassOf :PromotionStep")?.status).toBe("stated");
    expect(d).toMatchSnapshot();
  });

  it("lists instances of a class", () => {
    expect(describeEl(":Environment").instances.map((t) => t.triple)).toEqual([":LAB a :Environment", ":DEV a :Environment", ":ACC a :Environment", ":PRD a :Environment"]);
  });

  it("labels evidence from DRAFT elements unconfirmed", () => {
    const d = describeEl(":DataProduct");
    expect(d.superclasses.find((t) => t.triple === ":DataProduct rdfs:subClassOf :PlatformResource")?.unconfirmed).toBe(true);
  });

  it("answers an unknown element with an error that points to search", () => {
    const result = runTool(evidence, FULL_SCOPE, "describe", { iri: ":Kubernetes" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/search/);
  });
});

group("neighbours (FR-5)", () => {
  it("returns connected elements up to the depth asked for", () => {
    const one = call("neighbours", { iri: ":LAB", depth: 1 }) as { neighbours: { iri: string; distance: number }[]; triples: EvidenceTriple[] };
    const iris = one.neighbours.map((n) => n.iri);
    expect(iris).toEqual(expect.arrayContaining([":Environment", ":AcmeAnalyticalPlatform"]));
    expect(one.neighbours.every((n) => n.distance === 1)).toBe(true);
    const two = call("neighbours", { iri: ":LAB", depth: 2 }) as { neighbours: { iri: string; distance: number }[] };
    expect(two.neighbours.length).toBeGreaterThan(one.neighbours.length);
    expect(two.neighbours.some((n) => n.distance === 2)).toBe(true);
  });
});
