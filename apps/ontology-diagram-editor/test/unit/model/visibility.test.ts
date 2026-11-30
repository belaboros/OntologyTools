// Spec 0002 FR-1 (clamping), FR-2 (labels), FR-3 / FR-4 (visibility): AC-3, AC-4.
import { describe, expect, it } from "vitest";
import {
  clampLevel,
  DEFAULT_LEVEL,
  LEVELS,
  visibleGraph,
  type DiagramEdge,
  type DiagramGraph,
  type DiagramNode,
  type EdgeKind,
  type Level,
} from "../../../src/model/index.ts";
import { ACME, readFixture } from "../reader/helpers.ts";

const node = (key: string, level: Level): DiagramNode => ({ key, kind: "class", label: key, iri: key, level });

function edge(kind: EdgeKind, source: string, target: string, level?: Level): DiagramEdge {
  const e: DiagramEdge = { key: `${kind} ${source} p ${target}`, kind, source, target, predicate: "p", label: "", definedBy: source };
  return level === undefined ? e : { ...e, level };
}

function graph(nodes: DiagramNode[], edges: DiagramEdge[]): Pick<DiagramGraph, "nodes" | "edges"> {
  return { nodes, edges };
}

const keys = (items: { key: string }[]) => items.map((i) => i.key).sort();

describe("levels (diagram-model)", () => {
  it("has exactly four labelled levels", () => {
    expect(LEVELS.map((l) => l.label)).toEqual(["1: core", "2: basic", "3: detailed", "4: technical"]);
    expect(LEVELS.map((l) => l.level)).toEqual([1, 2, 3, 4]);
  });

  it("clamps to 1-4 and defaults to 4", () => {
    expect([clampLevel(-3), clampLevel(0), clampLevel(1), clampLevel(3), clampLevel(4), clampLevel(7)]).toEqual([1, 1, 1, 3, 4, 4]);
    expect(DEFAULT_LEVEL).toBe(4);
  });
});

describe("visibleGraph (FR-3, FR-4)", () => {
  it("a node is visible when its level <= the selected level", () => {
    const g = graph([node("a", 1), node("b", 2), node("d", 4)], []);
    expect(keys(visibleGraph(g, 1).nodes)).toEqual(["a"]);
    expect(keys(visibleGraph(g, 2).nodes)).toEqual(["a", "b"]);
    expect(keys(visibleGraph(g, 4).nodes)).toEqual(["a", "b", "d"]);
  });

  it("edge rule at levels 1, 2, 3", () => {
    const sub = edge("subclass", "A", "B");
    const propAB = edge("property", "A", "B", 2);
    const propAC = edge("property", "A", "C", 1);
    const g = graph([node("A", 1), node("B", 1), node("C", 3)], [sub, propAB, propAC]);
    expect(keys(visibleGraph(g, 1).edges)).toEqual([sub.key]);
    expect(keys(visibleGraph(g, 2).edges)).toEqual(keys([sub, propAB]));
    expect(keys(visibleGraph(g, 3).edges)).toEqual(keys([sub, propAB, propAC]));
  });

  it("an edge with a hidden end is hidden even if its own level is lower", () => {
    const g = graph([node("A", 1), node("C", 3)], [edge("property", "A", "C", 1)]);
    expect(visibleGraph(g, 2).edges).toEqual([]);
  });

  it("keeps the graph's order", () => {
    const g = graph([node("z", 1), node("a", 1)], []);
    expect(visibleGraph(g, 1).nodes.map((n) => n.key)).toEqual(["z", "a"]);
  });
});

describe("visibleGraph on real fixtures (AC-3, AC-4)", () => {
  it("acme v2: level 1 shows platform and PlatformService, hides Status and members; level 4 shows all", () => {
    const acme = readFixture("acme-v2.owl.ttl");
    const shown = (level: Level) => new Set(visibleGraph(acme, level).nodes.map((n) => n.key));
    const status = ["Status", "FROM_SOURCE_ONTOLOGY", "DRAFT", "CONFIRMED", "EXCLUDED"].map((s) => ACME + s);
    const core = ["AcmeAnalyticalPlatform", "PlatformService"].map((s) => ACME + s);
    for (const iri of core) expect(shown(1).has(iri), iri).toBe(true);
    for (const iri of status) expect(shown(1).has(iri), iri).toBe(false);
    for (const iri of [...core, ...status]) expect(shown(4).has(iri), iri).toBe(true);
  });

  it("edge-levels fixture: edge rule at levels 1, 2, 3", () => {
    const g = readFixture("edge-levels.owl.ttl");
    const E = "http://example.org/edge-levels#";
    const visible = (level: Level) => visibleGraph(g, level).edges.map((e) => `${e.kind} ${e.target.slice(E.length)}`).sort();
    expect(visible(1)).toEqual(["subclass B"]);
    expect(visible(2)).toEqual(["property B", "subclass B"]);
    expect(visible(3)).toEqual(["property B", "property C", "subclass B"]);
  });
});
