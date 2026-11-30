import { describe, expect, it } from "vitest";
import { ACME, edgesBetween, readFixture } from "./helpers.ts";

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
});
