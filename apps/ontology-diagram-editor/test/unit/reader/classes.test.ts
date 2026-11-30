import { describe, expect, it } from "vitest";
import { edgeKey } from "../../../src/model/index.ts";
import { ACME, RDFS_SUBCLASS, edgesBetween, readFixture, readText } from "./helpers.ts";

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
