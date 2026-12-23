// Spec 0003 T1: the drawio-kinds fixture has every node kind and every edge kind, all at level 1.
import { describe, expect, it } from "vitest";
import { EDGE_KINDS } from "../../../src/model/index.ts";
import { edgesBetween, readFixture } from "./helpers.ts";

const K = "http://example.org/kinds#";

describe("drawio-kinds fixture (spec 0003 T1)", () => {
  const graph = readFixture("drawio-kinds.owl.ttl");

  it("has all three node kinds and all six edge kinds", () => {
    expect(new Set(graph.nodes.map((n) => n.kind))).toEqual(new Set(["class", "individual", "external"]));
    expect(new Set(graph.edges.map((e) => e.kind))).toEqual(new Set(EDGE_KINDS));
  });

  it("puts every node and edge at level 1", () => {
    expect(graph.nodes.every((n) => n.level === 1)).toBe(true);
    expect(graph.edges.every((e) => (e.level ?? 1) === 1)).toBe(true);
  });

  it("has a label with special characters and a line break, and two parallel edges", () => {
    expect(graph.nodes.find((n) => n.key === `${K}Team`)?.label).toBe('Team <A> & "B" é\nsecond line');
    expect(edgesBetween(graph, `${K}Dataset`, `${K}Team`).filter((e) => e.kind === "property")).toHaveLength(2);
  });
});
