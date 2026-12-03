import { describe, expect, it } from "vitest";
import { parseOntology, TripleStore, RDF_TYPE, RDFS, OWL } from "../../../src/graph/index.ts";
import { ACME, fixture } from "../../support/fixtures.ts";

function acme() {
  const result = parseOntology(fixture("acme-v2.owl.ttl"));
  if (!result.ok) throw new Error(result.error.message);
  return result.ontology;
}

describe("TripleStore", () => {
  it("indexes triples by every pattern and ignores duplicates", () => {
    const store = new TripleStore();
    expect(store.add(["a", "p", "b"])).toBe(true);
    expect(store.add(["a", "p", "b"])).toBe(false);
    store.add(["a", "p", "c"]);
    store.add(["d", "q", "b"]);
    expect(store.size).toBe(3);
    expect(store.match("a", "p").map((t) => t[2])).toEqual(["b", "c"]);
    expect(store.match(undefined, "p", "b")).toEqual([["a", "p", "b"]]);
    expect(store.match(undefined, undefined, "b").length).toBe(2);
    expect(store.match("a").length).toBe(2);
    expect(store.match(undefined, "q").length).toBe(1);
    expect(store.match("a", undefined, "c")).toEqual([["a", "p", "c"]]);
    expect(store.match("a", "p", "c")).toEqual([["a", "p", "c"]]);
    expect(store.match().length).toBe(3);
    expect(store.has(["d", "q", "b"])).toBe(true);
    const copy = store.clone();
    copy.add(["x", "y", "z"]);
    expect(store.size).toBe(3);
    expect(copy.size).toBe(4);
  });
});

describe("parseOntology on ACME v2", () => {
  it("keeps triples in file order with encoded terms and prefixes", () => {
    const o = acme();
    expect(o.prefixes[""]).toBe(ACME);
    expect(o.store.has([`${ACME}Dashboard`, RDFS.subClassOf, `${ACME}PlatformResource`])).toBe(true);
    expect(o.store.has([`${ACME}LAB`, RDF_TYPE, `${ACME}Environment`])).toBe(true);
    const labels = o.store.match(`${ACME}Environment`, RDFS.label);
    expect(labels[0]?.[2]).toBe('"Environment"@en');
    const blankSubs = o.store.match(`${ACME}PromotionStep`, RDFS.subClassOf).filter((t) => t[2].startsWith("_:"));
    expect(blankSubs.length).toBe(2);
    expect(o.store.match(undefined, RDF_TYPE, OWL.AllDifferent).length).toBe(2);
  });

  it("builds the element index with labels, status, level and source line", () => {
    const o = acme();
    const env = o.elements.get(`${ACME}Environment`);
    expect(env?.labels).toEqual(["Environment"]);
    expect(env?.status).toBe("CONFIRMED");
    expect(env?.level).toBe(2);
    expect(env?.line).toBe(o.text.split("\n").findIndex((l) => l.startsWith(":Environment a owl:Class")) + 1);
    const dp = o.elements.get(`${ACME}DataProduct`);
    expect(dp?.status).toBe("DRAFT");
    expect(o.elements.get(`${ACME}hasPart`)?.level).toBeUndefined();
  });

  it("collects owl:imports as ignored", () => {
    const result = parseOntology(`@prefix owl: <http://www.w3.org/2002/07/owl#> .
<http://e.org/o> a owl:Ontology ; owl:imports <http://e.org/other> .`);
    expect(result.ok && result.ontology.ignoredImports).toEqual(["http://e.org/other"]);
  });
});
