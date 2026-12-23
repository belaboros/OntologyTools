import { describe, expect, it } from "vitest";
import { edgeKey } from "../../../src/model/index.ts";
import { ACME, RDFS_SUBCLASS, edgesBetween, node, readFixture, readText } from "./helpers.ts";

const CLASSES = [
  "Status", "PlatformService", "PlatformTeam", "ProductTeam", "PlatformResource",
  "TDS", "Dashboard", "MLModel", "AnalyticalApplication", "AIModel", "AIApplication",
];

describe("classes (FR-4)", () => {
  const graph = readFixture("acme-v2.owl.ttl");

  it("acme v2: a node per named class", () => {
    const classNodes = graph.nodes.filter((n) => n.kind === "class").map((n) => n.key).sort();
    expect(classNodes).toEqual(CLASSES.map((c) => ACME + c).sort());
  });

  it("subclass edges to :PlatformResource", () => {
    for (const sub of ["TDS", "Dashboard", "MLModel", "AnalyticalApplication", "AIModel", "AIApplication"]) {
      const edges = edgesBetween(graph, ACME + sub, `${ACME}PlatformResource`).filter((e) => e.kind === "subclass");
      expect(edges, sub).toEqual([
        {
          key: edgeKey("subclass", ACME + sub, RDFS_SUBCLASS, `${ACME}PlatformResource`),
          kind: "subclass",
          source: ACME + sub,
          target: `${ACME}PlatformResource`,
          predicate: RDFS_SUBCLASS,
          label: "",
          definedBy: ACME + sub,
        },
      ]);
    }
  });

  it("draws no blank-node class and no subclass edge to a restriction", () => {
    expect(graph.nodes.every((n) => !n.key.startsWith("_:") && n.key.includes(":"))).toBe(true);
    expect(graph.edges.filter((e) => e.kind === "subclass")).toHaveLength(6);
  });

  it("an empty ontology gives an empty graph", () => {
    const empty = readText("@prefix owl: <http://www.w3.org/2002/07/owl#> .\n");
    expect(empty.nodes).toEqual([]);
    expect(empty.edges).toEqual([]);
  });
});

describe("superclasses (spec 0007 FR-4)", () => {
  it("a class carries the sorted labels of its named superclasses", () => {
    const graph = readFixture("acme-v2.owl.ttl");
    expect(node(graph, `${ACME}TDS`)?.superclasses).toEqual([node(graph, `${ACME}PlatformResource`)!.label]);
  });

  it("a class without a named superclass has none; owl:Thing does not count", () => {
    const graph = readText(`@prefix : <http://e.org#> . @prefix owl: <http://www.w3.org/2002/07/owl#> .
      @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
      :A a owl:Class . :B a owl:Class ; rdfs:subClassOf owl:Thing . :C a owl:Class ; rdfs:subClassOf :B , :A .`);
    expect(node(graph, "http://e.org#A")?.superclasses).toBeUndefined();
    expect(node(graph, "http://e.org#B")?.superclasses).toBeUndefined();
    expect(node(graph, "http://e.org#C")?.superclasses).toEqual([":A", ":B"]);
  });
});
