// Spec 0025 AC-4, AC-5: every new route is edge-layouter's, in whole units; placed ends, bend points and the
// arrows that aren't asked for stay.
import { layoutEdges } from "@diagram-layout/edge-layouter";
import { describe, expect, it } from "vitest";
import { fitEdges, isSettled, resetEnds, routeEdges, type RouteContext } from "../../../src/layout/index.ts";
import type { Box, EdgeRoute, Layout, Point } from "../../../src/model/index.ts";
import { RULES } from "../../support/guide.ts";
import { randomInt, rng } from "./helpers.ts";

const box = (x: number, y: number, w = 100, h = 40): Box => ({ x, y, w, h });
const key = (from: string, name: string, to: string) => `property ${from} ${name} ${to}`;
const [AB, AB2, BA, BC, AA] = [key("A", "p", "B"), key("A", "q", "B"), key("B", "p", "A"), key("B", "p", "C"), key("A", "p", "A")];
const pill = (id: string) => id === "C";
const ctx: RouteContext = { rules: RULES, outlineOf: (id) => (pill(id) ? { kind: "pill" } : { kind: "rect", radius: 6 }) };
const nodes = { A: box(0, 0), B: box(300, 160), C: box(20, 400) };
const empty = (...keys: string[]): Layout => ({ nodes, edges: Object.fromEntries(keys.map((k) => [k, { points: [] }])) });
const routed = (...keys: string[]) => routeEdges(empty(...keys), keys, ctx);

/** What edge-layouter gives for all arrows of a layout, rounded. */
function expected(layout: Layout): Record<string, Point[]> {
  const shapes = Object.entries(layout.nodes).map(([id, b]) => ({ id, ...b, outline: ctx.outlineOf(id) }));
  const edges = Object.keys(layout.edges).map((id) => ({ id, source: id.split(" ")[1]!, target: id.split(" ")[3]! }));
  const routes = layoutEdges({ shapes, edges }, { algorithm: "center-to-center", parallelGap: RULES.laneStep });
  return Object.fromEntries(Object.entries(routes).map(([id, points]) => [id, points.map(([x, y]): Point => [Math.round(x) + 0, Math.round(y) + 0])]));
}

const pointsOf = (layout: Layout) => Object.fromEntries(Object.entries(layout.edges).map(([k, { points }]) => [k, points]));
const withRoute = (layout: Layout, k: string, route: EdgeRoute): Layout => ({ ...layout, edges: { ...layout.edges, [k]: route } });

describe("routeEdges (AC-4)", () => {
  it("gives the routes of edge-layouter: one arrow, parallel ones, both directions and a loop", () => {
    for (const keys of [[AB], [AB, AB2], [AB, AB2, BA, BC, AA]]) {
      const layout = routed(...keys);
      expect(pointsOf(layout)).toEqual(expected(layout));
      for (const k of keys) expect(isSettled(layout, k, ctx), k).toBe(true);
    }
  });

  it("the same for random boxes that don't overlap", () => {
    const next = rng(25);
    for (let i = 0; i < 200; i++) {
      const place = (column: number) => box(column * 300 + randomInt(next, 0, 100), randomInt(next, 0, 600), randomInt(next, 60, 180), randomInt(next, 30, 90));
      const layout = routeEdges({ nodes: { A: place(0), B: place(1), C: place(2) }, edges: empty(AB, AB2, BC).edges }, [AB, AB2, BC], ctx);
      expect(pointsOf(layout)).toEqual(expected(layout));
      for (const k of [AB, AB2, BC]) expect(isSettled(layout, k, ctx), `${i} ${k}`).toBe(true);
    }
  });

  it("a new arrow gets a line of its own beside one that stays", () => {
    const one = routed(AB);
    const two = routeEdges({ ...one, edges: { ...one.edges, [AB2]: { points: [] } } }, [AB2], ctx);
    expect(two.edges[AB]).toBe(one.edges[AB]);
    const [first, second] = [two.edges[AB]!.points, two.edges[AB2]!.points];
    const middle = (points: readonly Point[]) => [(points[0]![0] + points.at(-1)![0]) / 2, (points[0]![1] + points.at(-1)![1]) / 2] as const;
    expect(Math.hypot(middle(first)[0] - middle(second)[0], middle(first)[1] - middle(second)[1])).toBeGreaterThanOrEqual(RULES.laneStep * 0.75);
  });

  it("does nothing for an unknown arrow or one without a box", () => {
    const layout: Layout = { nodes: { A: box(0, 0) }, edges: { [AB]: { points: [[1, 2], [3, 4]] } } };
    expect(routeEdges(layout, [AB, BC], ctx)).toBe(layout);
  });
});

describe("placed ends (AC-5)", () => {
  const placed = { source: { side: "bottom", at: 0.25 } } as const;

  it("stay at their part of the side when either shape moves", () => {
    const layout = routeEdges(withRoute(empty(AB), AB, { points: [], placed }), [AB], ctx);
    expect(layout.edges[AB]!.points[0]).toEqual([25, 40]);
    const moved = fitEdges({ ...layout, nodes: { ...nodes, A: box(-60, 20), B: box(340, 300) } }, [AB], ctx);
    expect(moved.edges[AB]!.points[0]).toEqual([-35, 60]);
    expect(moved.edges[AB]!.placed).toEqual(placed);
    expect(isSettled(moved, AB, ctx)).toBe(true);
  });

  it("a reset gives the route of edge-layouter again (AC-4)", () => {
    const layout = resetEnds(routeEdges(withRoute(empty(AB), AB, { points: [], placed }), [AB], ctx), AB, ctx);
    expect(layout.edges[AB]).toEqual({ points: expected(layout)[AB] });
    expect(resetEnds(layout, AB, ctx)).toBe(layout);
  });
});

describe("fitEdges and isSettled", () => {
  const bends: Point[] = [[150, 100], [220, 60]];

  it("keeps bend points and fits both ends to the shapes", () => {
    const layout = fitEdges(withRoute(empty(AB), AB, { points: [[100, 20], ...bends, [300, 180]] }), [AB], ctx);
    expect(layout.edges[AB]!.points.slice(1, -1)).toEqual(bends);
    expect(isSettled(layout, AB, ctx)).toBe(true);
  });

  it("drops a bend point that lies in a shape", () => {
    const layout = fitEdges(withRoute(empty(AB), AB, { points: [[100, 20], [50, 20], bends[0]!, [300, 180]] }), [AB], ctx);
    expect(layout.edges[AB]!.points.slice(1, -1)).toEqual([bends[0]]);
  });

  it("the corners of a loop are the router's: a new loop follows the shape", () => {
    const loop = routed(AA);
    const moved = fitEdges({ ...loop, nodes: { ...nodes, A: box(500, 500, 200, 80) } }, [AA], ctx);
    expect(pointsOf(moved)).toEqual(expected(moved));
  });

  it("a route with a free end, an end in its shape, no length or no points is not settled", () => {
    const settled = (points: Point[]) => isSettled(withRoute(empty(AB), AB, { points }), AB, ctx);
    expect(settled([[100, 20], [300, 180]])).toBe(true);
    expect(settled([[110, 20], [300, 180]])).toBe(false);
    expect(settled([[50, 20], [300, 180]])).toBe(false);
    expect(settled([[0, 20], [300, 180]])).toBe(false); // leaves through its own shape
    expect(settled([[100, 20], [100, 20], [300, 180]])).toBe(false);
    expect(settled([])).toBe(false);
  });
});
