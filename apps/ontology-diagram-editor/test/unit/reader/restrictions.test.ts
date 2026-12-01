import { describe, expect, it } from "vitest";
import { ACME, edgesBetween, readFixture, readText } from "./helpers.ts";

const R = "http://example.org/r#";

describe("restrictions (FR-6)", () => {
  const graph = readFixture("restrictions.owl.ttl");

  it("some → `<p> some` edge", () => {
    expect(edgesBetween(graph, `${R}A`, `${R}B`)).toEqual([
      expect.objectContaining({ kind: "some", predicate: `${R}p`, label: "p some", definedBy: `${R}A` }),
    ]);
  });

  it("only → `<p> only` edge, labelled with the prefixed name when there is no label", () => {
    expect(edgesBetween(graph, `${R}D`, `${R}C`)).toEqual([
      expect.objectContaining({ kind: "only", predicate: `${R}q`, label: ":q only", definedBy: `${R}D` }),
    ]);
  });

  it("cardinality restriction is in details, not drawn", () => {
    expect(graph.edges.filter((e) => e.source === `${R}E`)).toEqual([]);
    const undrawn = graph.details.get(`${R}E`)?.undrawn ?? [];
    expect(undrawn).toHaveLength(2);
    expect(undrawn[0]).toBe('[ a owl:Restriction ; owl:onProperty :p ; owl:qualifiedCardinality "1"^^xsd:nonNegativeInteger ; owl:onClass :B ]');
    expect(undrawn[1]).toBe("[ a owl:Restriction ; owl:onProperty :p ; owl:someValuesFrom [ owl:unionOf ( :B :C ) ] ]");
  });

  it("spec 0004 non-goal: a some restriction carrying a :level stays undrawn, as before", () => {
    const marked = readText(`@prefix : <${R}> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
:p a owl:ObjectProperty .
:A a owl:Class ; rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :p ; owl:someValuesFrom :B ; :level 1 ] .
:B a owl:Class .
`);
    expect(edgesBetween(marked, `${R}A`, `${R}B`)).toEqual([]);
    expect(marked.details.get(`${R}A`)?.undrawn).toHaveLength(1);
  });

  it("acme v2: someValuesFrom restrictions on classes become edges", () => {
    expect(edgesBetween(graph, `${R}A`, `${R}B`)).toHaveLength(1);
    const acme = readFixture("acme-v2.owl.ttl");
    expect(edgesBetween(acme, `${ACME}PlatformService`, `${ACME}PlatformTeam`)).toEqual([
      expect.objectContaining({ kind: "some", label: "owned by some" }),
    ]);
    expect(edgesBetween(acme, `${ACME}PlatformResource`, `${ACME}PlatformService`)).toEqual([
      expect.objectContaining({ kind: "some", label: "created with some" }),
    ]);
    expect(acme.details.get(`${ACME}PlatformResource`)?.undrawn).toHaveLength(2);
  });

  it("spec 0006 FR-3: a restriction with drawAs is still drawn, marked as a frame link only for container", () => {
    const text = (value: string) => `@prefix : <${R}> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
:p a owl:ObjectProperty .
:A a owl:Class ; rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :p ; owl:someValuesFrom :B ; :drawAs ${value} ] .
:B a owl:Class .
`;
    const marked = readText(text('"container"'));
    expect(edgesBetween(marked, `${R}A`, `${R}B`)).toEqual([expect.objectContaining({ kind: "some", frameLink: true })]);
    expect(marked.details.get(`${R}A`)?.undrawn ?? []).toEqual([]);
    const other = readText(text('"frame"'));
    const [edge] = edgesBetween(other, `${R}A`, `${R}B`);
    expect(edge?.kind).toBe("some");
    expect(edge?.frameLink).toBeUndefined();
  });
});
