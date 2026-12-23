// Spec 0004: hasValue restrictions marked with a level are drawn as `<property> value` edges.
import { describe, expect, it } from "vitest";
import { LEVELS, visibleGraph, type DiagramGraph, type Level } from "../../../src/model/index.ts";
import { edgesBetween, node, readFixture, readText } from "./helpers.ts";

const H = "http://example.org/hv#";
const ACME = "http://analytical.platform.acme.org#";
const ALL_LEVELS = LEVELS.map((l) => l.level);

const valueEdges = (graph: DiagramGraph) => graph.edges.filter((e) => e.kind === "value");
const valueEdgesAt = (graph: DiagramGraph, level: Level) => visibleGraph(graph, level).edges.filter((e) => e.kind === "value");
const levelsWithEdge = (graph: DiagramGraph) => ALL_LEVELS.filter((l) => valueEdgesAt(graph, l).length > 0);

const PREFIXES = `@prefix : <${H}> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
:level a owl:AnnotationProperty .
`;

/** The AC-1 ontology with the restriction's level clause, the property's and LAB's level as given. */
function ac1(marker: string, propertyLevel = "1", labLevel = "1"): DiagramGraph {
  return readText(`${PREFIXES}
:createdIn a owl:ObjectProperty ; rdfs:label "created in"@en ; :level ${propertyLevel} .
:PlatformResource a owl:Class ; :level 1 ;
    rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :createdIn ; owl:hasValue :LAB ; ${marker} ] .
:LAB a owl:NamedIndividual ; :level ${labLevel} .
`);
}

describe("hasValue edges (spec 0004)", () => {
  const graph = readFixture("has-value.owl.ttl");

  it("AC-1: marked restriction → one `created in value` edge PlatformResource → LAB at level 1", () => {
    const at1 = visibleGraph(graph, 1).edges.filter((e) => e.source === `${H}PlatformResource` && e.target === `${H}LAB`);
    expect(at1).toEqual([
      expect.objectContaining({
        kind: "value",
        key: `value ${H}PlatformResource ${H}createdIn ${H}LAB`,
        predicate: `${H}createdIn`,
        label: "created in value",
        definedBy: `${H}PlatformResource`,
        restrictionLevel: 1,
      }),
    ]);
  });

  it("AC-2: v3 unchanged → no value edge at any level, restriction in valueRestrictions without level", () => {
    // test/fixtures/acme-v3.owl.ttl is an unchanged copy of ACME v3 (acme-analytical-platform-v3.owl.ttl, now in git history only).
    const v3 = readFixture("acme-v3.owl.ttl");
    for (const level of ALL_LEVELS) {
      const edges = visibleGraph(v3, level).edges;
      expect(edges.filter((e) => e.source === `${ACME}PlatformResource` && e.target === `${ACME}LAB`)).toEqual([]);
      expect(edges.filter((e) => e.label === "created in value")).toEqual([]);
    }
    expect(v3.details.get(`${ACME}PlatformResource`)?.valueRestrictions).toEqual([
      { property: `${ACME}createdIn`, propertyLabel: "created in", value: `${ACME}LAB`, valueLabel: "LAB environment" },
    ]);
  });

  it("AC-3: restriction level 3; property level 2; value node level 3", () => {
    expect(levelsWithEdge(ac1(":level 1"))).toEqual([1, 2, 3, 4]);
    expect(levelsWithEdge(ac1(":level 3"))).toEqual([3, 4]);
    expect(levelsWithEdge(ac1(":level 1", "2"))).toEqual([2, 3, 4]);
    expect(levelsWithEdge(ac1(":level 1", "1", "3"))).toEqual([3, 4]);
    expect(levelsWithEdge(ac1(":level 2", "3"))).toEqual([3, 4]);
  });

  it("AC-3: a property without a level counts as 1 for the edge level", () => {
    const graph = readText(`${PREFIXES}
:p a owl:ObjectProperty .
:A a owl:Class ; :level 1 ; rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :p ; owl:hasValue :x ; :level 2 ] .
:x a owl:NamedIndividual ; :level 1 .
`);
    expect(levelsWithEdge(graph)).toEqual([2, 3, 4]);
    expect(valueEdges(graph)[0]?.level).toBe(2);
  });

  it("AC-4: levels {3,1} → 1, 'high' → 4, 0 → 1", () => {
    expect(valueEdges(ac1(":level 3 , 1"))[0]?.restrictionLevel).toBe(1);
    expect(levelsWithEdge(ac1(":level 3 ; :level 1"))).toEqual([1, 2, 3, 4]);
    expect(levelsWithEdge(ac1(':level "high"'))).toEqual([4]);
    expect(valueEdges(ac1(':level "high"'))[0]?.restrictionLevel).toBe(4);
    expect(valueEdges(ac1(":level 0"))[0]?.restrictionLevel).toBe(1);
    expect(valueEdges(ac1(":level 9"))[0]?.restrictionLevel).toBe(4);
    expect(valueEdges(ac1(':level "3"@en'))[0]?.restrictionLevel).toBe(4);
    expect(valueEdges(ac1(':level "2"'))[0]?.restrictionLevel).toBe(2);
  });

  it("AC-5: literal, datatype property, nested in allValuesFrom → no edge, listed in undrawn", () => {
    expect(graph.edges.filter((e) => e.source === `${H}NonCand`)).toEqual([]);
    const details = graph.details.get(`${H}NonCand`);
    expect(details?.undrawn).toHaveLength(5);
    expect(details?.undrawn.some((t) => t.startsWith('[ a owl:Restriction ; owl:onProperty :p ; owl:hasValue "LAB" ;'))).toBe(true);
    expect(details?.undrawn.some((t) => t.startsWith("[ a owl:Restriction ; owl:onProperty :dp ; owl:hasValue :X ;"))).toBe(true);
    expect(details?.undrawn.some((t) => t.includes("owl:allValuesFrom [ a owl:Restriction ; owl:onProperty :q ; owl:hasValue :X"))).toBe(true);
    expect(details?.valueRestrictions).toEqual([]);
  });

  it("AC-5: a marked hasValue nested in allValuesFrom, shaped as in platform-option-d.ttl, is not drawn", () => {
    const optionD = readText(`${PREFIXES}
:deployedIn a owl:ObjectProperty . :instanceOfService a owl:ObjectProperty .
:DataPipeline a owl:Class ; :level 1 ;
    rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :deployedIn ;
        owl:allValuesFrom [ a owl:Restriction ; owl:onProperty :instanceOfService ; owl:hasValue :Databricks ; :level 1 ] ] .
:Databricks a owl:NamedIndividual ; :level 1 .
`);
    expect(valueEdges(optionD)).toEqual([]);
    expect(optionD.details.get(`${H}DataPipeline`)?.undrawn).toHaveLength(1);
  });

  it("AC-6: individual rdf:type restriction → edge; without level none", () => {
    expect(edgesBetween(graph, `${H}Inst`, `${H}X`)).toEqual([
      expect.objectContaining({ kind: "value", label: "p value", definedBy: `${H}Inst`, level: 1 }),
    ]);
    expect(valueEdgesAt(graph, 1).some((e) => e.source === `${H}Inst`)).toBe(true);
    const unmarked = readText(`${PREFIXES}
:p a owl:ObjectProperty ; :level 1 .
:i a owl:NamedIndividual , [ a owl:Restriction ; owl:onProperty :p ; owl:hasValue :x ] ; :level 1 .
:x a owl:NamedIndividual ; :level 1 .
`);
    expect(valueEdges(unmarked)).toEqual([]);
    expect(unmarked.details.get(`${H}i`)?.valueRestrictions).toEqual([
      { property: `${H}p`, propertyLabel: ":p", value: `${H}x`, valueLabel: ":x" },
    ]);
  });

  it("FR-3: an unmarked class restriction is never drawn and is listed without level", () => {
    expect(graph.edges.filter((e) => e.source === `${H}Unmarked`)).toEqual([]);
    const details = graph.details.get(`${H}Unmarked`);
    expect(details?.undrawn).toEqual([]);
    expect(details?.valueRestrictions).toEqual([{ property: `${H}p`, propertyLabel: "p", value: `${H}X`, valueLabel: "X" }]);
  });

  it("AC-8: undeclared value → external node and edge", () => {
    expect(node(graph, `${H}Undeclared`)).toEqual(expect.objectContaining({ kind: "external", level: 1 }));
    expect(edgesBetween(graph, `${H}Holder`, `${H}Undeclared`)).toEqual([expect.objectContaining({ kind: "value", label: "p value" })]);
  });

  it("AC-12 (data): the AC-1 restriction is listed with level 1", () => {
    expect(graph.details.get(`${H}PlatformResource`)?.valueRestrictions).toEqual([
      { property: `${H}createdIn`, propertyLabel: "created in", value: `${H}LAB`, valueLabel: "LAB", level: 1 },
    ]);
  });

  it("AC-13: reordered fixture gives the same edges, keys and levels at every level", () => {
    const reordered = readFixture("has-value-reordered.owl.ttl");
    const strip = (g: DiagramGraph) => g.edges.map(({ key, kind, source, target, predicate, label, definedBy, level, restrictionLevel }) => ({ key, kind, source, target, predicate, label, definedBy, level, restrictionLevel }));
    expect(strip(reordered)).toEqual(strip(graph));
    for (const level of ALL_LEVELS) {
      expect(visibleGraph(reordered, level).edges.map((e) => e.key)).toEqual(visibleGraph(graph, level).edges.map((e) => e.key));
    }
    for (const [iri, details] of graph.details) {
      expect(reordered.details.get(iri)?.valueRestrictions).toEqual(details.valueRestrictions);
    }
  });
});

describe("hasValue edge cases (spec 0004)", () => {
  const graph = readFixture("has-value.owl.ttl");

  it("duplicate restriction → one edge, lower level", () => {
    expect(edgesBetween(graph, `${H}Dup`, `${H}X`)).toEqual([expect.objectContaining({ kind: "value", restrictionLevel: 1 })]);
    expect(graph.details.get(`${H}Dup`)?.valueRestrictions).toEqual([
      { property: `${H}q`, propertyLabel: "q", value: `${H}X`, valueLabel: "X", level: 1 },
    ]);
  });

  it("self-loop", () => {
    expect(edgesBetween(graph, `${H}Self`, `${H}Self`)).toEqual([expect.objectContaining({ kind: "value", label: "p value" })]);
  });

  it("named restriction IRI", () => {
    expect(edgesBetween(graph, `${H}Named`, `${H}LAB`)).toEqual([expect.objectContaining({ kind: "value", label: "q value", restrictionLevel: 2, level: 2 })]);
    expect(edgesBetween(graph, `${H}Inst3`, `${H}LAB`)).toEqual([expect.objectContaining({ kind: "value", restrictionLevel: 2 })]);
    expect(graph.edges.filter((e) => e.target === `${H}NamedRestriction`)).toEqual([]);
    expect(node(graph, `${H}NamedRestriction`)).toBeUndefined();
  });

  it("two onProperty/hasValue → undrawn", () => {
    const two = readText(`${PREFIXES}
:p a owl:ObjectProperty . :q a owl:ObjectProperty .
:A a owl:Class ; rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :p , :q ; owl:hasValue :x ; :level 1 ] .
`);
    expect(valueEdges(two)).toEqual([]);
    expect(two.details.get(`${H}A`)?.undrawn).toHaveLength(1);
    expect(valueEdges(graph).some((e) => e.source === `${H}NonCand`)).toBe(false);
  });

  it("inverse property → undrawn", () => {
    expect(graph.details.get(`${H}NonCand`)?.undrawn.some((t) => t.includes("owl:inverseOf :p"))).toBe(true);
  });

  it("assertion and value with the same triple → two keys", () => {
    const both = edgesBetween(graph, `${H}Both`, `${H}X`);
    expect(both.map((e) => e.kind).sort()).toEqual(["assertion", "value"]);
    expect(new Set(both.map((e) => e.key)).size).toBe(2);
  });

  it("a restriction with another owl: predicate is not a candidate", () => {
    const extra = readText(`${PREFIXES}
:p a owl:ObjectProperty .
:A a owl:Class ; rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :p ; owl:hasValue :x ; owl:onClass :B ; :level 1 ] .
`);
    expect(valueEdges(extra)).toEqual([]);
    expect(extra.details.get(`${H}A`)?.undrawn).toHaveLength(1);
  });

  it("an rdfs:comment on the restriction does not stop it", () => {
    const commented = readText(`${PREFIXES}
:p a owl:ObjectProperty .
:A a owl:Class ; rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :p ; owl:hasValue :x ; rdfs:comment "why" ; :level 1 ] .
`);
    expect(valueEdges(commented)).toHaveLength(1);
  });
});
