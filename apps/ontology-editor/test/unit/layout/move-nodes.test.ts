// Spec 0002 FR-16, FR-23 (AC-16, AC-26 geometry): moving several shapes at once.
import { describe, expect, it } from "vitest";
import { edgeKey, type DiagramEdge, type DiagramNode, type Layout, type Point } from "../../../src/model/index.ts";
import { moveNodes } from "../../../src/layout/index.ts";
import { gridLayout, randomInt, rng } from "./helpers.ts";
import { RULES } from "../../support/guide.ts";
import { invalidRoutes, isValidRoute, moveNode, plainContext } from "../../support/edits.ts";

const node = (key: string): DiagramNode => ({ key, kind: "class", label: key, iri: key, level: 1 });
const edge = (source: string, target: string, label = "p"): DiagramEdge => ({
  key: edgeKey("property", source, "http://x#p", target),
  kind: "property",
  source,
  target,
  predicate: "http://x#p",
  label,
  definedBy: "http://x#p",
});

const [A, B, C, D] = ["http://x#A", "http://x#B", "http://x#C", "http://x#D"];
const graph = { nodes: [A, B, C, D].map(node), edges: [edge(A, B), edge(A, C), edge(C, D), edge(A, A)] };
const start = gridLayout(graph, 2);
const shifted = (points: Point[], dx: number, dy: number) => points.map(([x, y]) => [x + dx, y + dy]);

describe("moveNodes (FR-16)", () => {
  it("inner edges translated exactly, boundary edges valid, outside node fixed", () => {
    const moved = moveNodes(start, [A, B], 40, 30, plainContext(RULES));
    expect(moved.nodes[A]).toEqual({ ...start.nodes[A], x: start.nodes[A]!.x + 40, y: start.nodes[A]!.y + 30 });
    expect(moved.nodes[B]).toEqual({ ...start.nodes[B], x: start.nodes[B]!.x + 40, y: start.nodes[B]!.y + 30 });
    expect(moved.nodes[C]).toEqual(start.nodes[C]);
    expect(moved.nodes[D]).toEqual(start.nodes[D]);
    const ab = edge(A, B).key;
    expect(moved.edges[ab]!.points).toEqual(shifted(start.edges[ab]!.points, 40, 30));
    expect(moved.edges[ab]!.label).toEqual(start.edges[ab]!.label);
    const ac = edge(A, C).key;
    expect(isValidRoute(moved.edges[ac]!.points, moved.nodes[A]!, moved.nodes[C]!)).toBe(true);
    expect(moved.edges[ac]!.label).toEqual(start.edges[ac]!.label);
    expect(moved.edges[edge(C, D).key]).toBe(start.edges[edge(C, D).key]);
    expect(moved.edges[edge(A, A).key]!.points).toEqual(shifted(start.edges[edge(A, A).key]!.points, 40, 30));
    expect(invalidRoutes(moved)).toEqual([]);
  });

  it("all shapes: every shape and edge moved by the same offset", () => {
    const moved = moveNodes(start, [A, B, C, D], -25, 60, plainContext(RULES));
    for (const key of [A, B, C, D]) expect(moved.nodes[key]).toEqual({ ...start.nodes[key], x: start.nodes[key]!.x - 25, y: start.nodes[key]!.y + 60 });
    for (const [key, route] of Object.entries(start.edges)) expect(moved.edges[key]).toEqual({ ...route, points: shifted(route.points, -25, 60) });
  });

  it("no keys, unknown keys or a zero offset change nothing", () => {
    expect(moveNodes(start, [], 10, 10, plainContext(RULES))).toBe(start);
    expect(moveNodes(start, ["http://x#nope"], 10, 10, plainContext(RULES))).toBe(start);
    expect(moveNodes(start, [A, B], 0, 0, plainContext(RULES))).toBe(start);
  });

  it("one key is the same as moveNode", () => {
    expect(moveNode(start, A, 33, -17, plainContext(RULES))).toEqual(moveNodes(start, [A], 33, -17, plainContext(RULES)));
  });

  it("property: random group moves keep every route valid and leave unselected boxes alone", () => {
    const next = rng(2002);
    const keys = [A, B, C, D];
    let layout: Layout = start;
    for (let i = 0; i < 300; i++) {
      const group = keys.filter(() => next() < 0.5);
      const before = layout;
      layout = moveNodes(layout, group, randomInt(next, -200, 200), randomInt(next, -200, 200), plainContext(RULES));
      expect(invalidRoutes(layout), `step ${i}`).toEqual([]);
      for (const key of keys.filter((k) => !group.includes(k))) expect(layout.nodes[key]).toEqual(before.nodes[key]);
    }
  });
});
