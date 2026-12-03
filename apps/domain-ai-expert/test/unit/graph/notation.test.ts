import { describe, expect, it } from "vitest";
import {
  canonicalExpr, canonicalTerm, isBlank, OWL, parseOntology, parseTerm, parseTriple, RDFS, renderTerm, renderTriple, termExpr, type Ontology,
} from "../../../src/graph/index.ts";
import { ACME, fixture } from "../../support/fixtures.ts";

function acme(): Ontology {
  const result = parseOntology(fixture("acme-v2.owl.ttl"));
  if (!result.ok) throw new Error(result.error.message);
  return result.ontology;
}

const o = acme();
const render = (term: string) => renderTerm(o.store, term, o.prefixes);
const objectsOf = (s: string, p: string) => o.store.match(`${ACME}${s}`, p).map((t) => render(t[2]));

describe("rendering terms (plan 0008, citation notation)", () => {
  it("renders IRIs as prefixed names, literals with language or datatype", () => {
    expect(render(`${ACME}Dataset`)).toBe(":Dataset");
    expect(render(RDFS.subClassOf)).toBe("rdfs:subClassOf");
    expect(render("http://other.org/x y")).toBe("<http://other.org/x y>");
    expect(objectsOf("Environment", RDFS.label)).toEqual(['"Environment"@en']);
  });

  it("renders blank-node class expressions in Manchester style", () => {
    expect(objectsOf("LAB_to_DEV", RDFS.subClassOf)).toEqual([
      ":PromotionStep",
      "(:fromEnvironment value :LAB)",
      "(:toEnvironment value :DEV)",
      "(:requiresApproval only :Approval1)",
      "(:nextStep only :DEV_to_ACC)",
    ]);
    expect(objectsOf("PromotionStep", RDFS.subClassOf)).toEqual([
      ":ProcessStep",
      "(:promotes exactly 1 :PlatformResource)",
      "(:LAB_to_DEV or :DEV_to_ACC or :ACC_to_PRD)",
    ]);
    expect(objectsOf("Productionization", RDFS.subClassOf)[1]).toBe("(:hasStep some :LAB_to_DEV)");
    expect(objectsOf("Status", OWL.equivalentClass)).toEqual(["{:FROM_SOURCE_ONTOLOGY, :DRAFT, :CONFIRMED, :EXCLUDED}"]);
    expect(objectsOf("nextStep", OWL.propertyChainAxiom)).toEqual(["(:toEnvironment (inverse :fromEnvironment))"]);
  });

  it("renders axiom blank nodes as [] and triples with `a` for rdf:type", () => {
    const allDiff = o.store.match(undefined, OWL.distinctMembers)[1]!;
    expect(renderTriple(o.store, allDiff, o.prefixes)).toBe("[] owl:distinctMembers (:LAB :DEV :ACC :PRD)");
    expect(renderTriple(o.store, [`${ACME}LAB`, "http://www.w3.org/1999/02/22-rdf-syntax-ns#type", `${ACME}Environment`], o.prefixes)).toBe(":LAB a :Environment");
  });
});

describe("parsing the notation", () => {
  it("parses prefixed names, full IRIs, `a`, literals and fresh individuals", () => {
    expect(parseTerm(":Dataset", o.prefixes)).toEqual({ kind: "iri", iri: `${ACME}Dataset` });
    expect(parseTerm("<http://x.org/a>", o.prefixes)).toEqual({ kind: "iri", iri: "http://x.org/a" });
    expect(parseTerm("a", o.prefixes)).toEqual({ kind: "iri", iri: "http://www.w3.org/1999/02/22-rdf-syntax-ns#type" });
    expect(parseTerm("_:s", o.prefixes)).toEqual({ kind: "fresh", name: "s" });
    expect(canonicalExpr(parseTerm('"1"^^xsd:nonNegativeInteger', o.prefixes)!)).toBe('"1"^^http://www.w3.org/2001/XMLSchema#nonNegativeInteger');
    expect(parseTerm("unknown:Thing", o.prefixes)).toBeUndefined();
    expect(parseTerm("Dataset", o.prefixes)).toBeUndefined();
    expect(parseTerm("(:p value", o.prefixes)).toBeUndefined();
  });

  it("parses a triple, tolerating extra whitespace", () => {
    const t = parseTriple("  :LAB_to_DEV   rdfs:subClassOf  ( :fromEnvironment  value :LAB )  ", o.prefixes);
    expect(t).toBeDefined();
    const target = o.store.match(`${ACME}LAB_to_DEV`, RDFS.subClassOf).find((x) => isBlank(x[2]))!;
    expect(canonicalExpr(t![2])).toBe(canonicalTerm(o.store, target[2]));
    expect(parseTriple(":a :b", o.prefixes)).toBeUndefined();
  });

  it("compares class expressions by structure: union members in any order", () => {
    const union = o.store.match(`${ACME}PromotionStep`, RDFS.subClassOf)[2]![2];
    const parsed = parseTerm("(:ACC_to_PRD or :LAB_to_DEV or :DEV_to_ACC)", o.prefixes)!;
    expect(canonicalExpr(parsed)).toBe(canonicalTerm(o.store, union));
  });

  it("round-trips every blank-node class expression and every named-subject triple of ACME", () => {
    let count = 0;
    for (const t of o.store.all()) {
      if (isBlank(t[0])) continue;
      const text = renderTriple(o.store, t, o.prefixes);
      const parsed = parseTriple(text, o.prefixes);
      expect(parsed, text).toBeDefined();
      expect(parsed!.map(canonicalExpr), text).toEqual(t.map((term) => canonicalExpr(termExpr(o.store, term))));
      if (isBlank(t[2])) count += 1;
    }
    expect(count).toBeGreaterThan(20);
  });
});
