import { describe, expect, it } from "vitest";
import { ACME, edgesBetween, readFixture, readText } from "./helpers.ts";

describe("object properties (FR-5)", () => {
  const graph = readFixture("acme-v2.owl.ttl");

  it("domain+range property becomes a labelled edge", () => {
    const edges = edgesBetween(graph, `${ACME}PlatformService`, `${ACME}PlatformResource`).filter((e) => e.kind === "property");
    expect(edges).toHaveLength(1);
    expect(edges[0]).toMatchObject({ predicate: `${ACME}allowsCreating`, label: "allows creating", definedBy: `${ACME}allowsCreating` });
  });

  it("draws every property that has both a domain and a range", () => {
    const drawn = graph.edges.filter((e) => e.kind === "property").map((e) => e.predicate).sort();
    expect(drawn).toEqual([`${ACME}allowsCreating`, `${ACME}createdBy`]);
  });

  it("property without domain is listed, not drawn", () => {
    expect(graph.edges.some((e) => e.kind === "property" && e.predicate === `${ACME}exposesPlatformService`)).toBe(false);
    expect(graph.ontology.undrawnProperties).toContain(`${ACME}exposesPlatformService`);
    expect(graph.ontology.undrawnProperties).toContain(`${ACME}ownedBy`);
    expect(graph.ontology.undrawnProperties).not.toContain(`${ACME}allowsCreating`);
  });

  it("does not draw a property whose domain is a blank-node class expression", () => {
    const g = readText(`@prefix : <http://x#> . @prefix owl: <http://www.w3.org/2002/07/owl#> .
      @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
      :A a owl:Class . :B a owl:Class .
      :p a owl:ObjectProperty ; rdfs:domain [ owl:intersectionOf ( :A :B ) ] ; rdfs:range :B .`);
    expect(g.edges).toEqual([]);
    expect(g.ontology.undrawnProperties).toEqual(["http://x#p"]);
  });

  it("annotation and datatype properties never produce edges", () => {
    const g = readText(`@prefix : <http://x#> . @prefix owl: <http://www.w3.org/2002/07/owl#> .
      @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
      :A a owl:Class . :B a owl:Class .
      :d a owl:DatatypeProperty ; rdfs:domain :A ; rdfs:range :B .
      :n a owl:AnnotationProperty ; rdfs:domain :A ; rdfs:range :B .`);
    expect(g.edges).toEqual([]);
    expect(g.ontology.undrawnProperties).toEqual([]);
  });
});
