import { describe, expect, it } from "vitest";
import { edgeKey, SIDES, type Layout, type PlacedEnd, type Point } from "../../../src/model/index.ts";
import { endPoint, fitEdge, isSettled, moveEnd, moveSegment, routeBetween, type RouteContext } from "../../../src/layout/index.ts";
import { invalidRoutes, randomInt, rng } from "./helpers.ts";
import { RULES, routesOf } from "../../support/guide.ts";

const routes = routesOf(RULES);
const A = "http://x#A";
const B = "http://x#B";
const key = edgeKey("property", A, "http://x#p", B);
const boxA = { x: 0, y: 0, w: 100, h: 40 };
const boxB = { x: 300, y: 200, w: 100, h: 40 };
// Z route: [[50,40],[50,120],[350,120],[350,200]]
const base: Layout = { nodes: { [A]: boxA, [B]: boxB }, edges: { [key]: { points: routeBetween(boxA, boxB, 0, RULES) } } };

describe("moveSegment (FR-12)", () => {
  it("middle segment moves, route stays valid, same end nodes", () => {
    const moved = moveSegment(base, key, 1, 30, routes);
    expect(moved.edges[key]!.points).toEqual([[50, 40], [50, 150], [350, 150], [350, 200]]);
    expect(invalidRoutes(moved)).toEqual([]);
    expect(Object.keys(moved.edges)).toEqual([key]);
  });

  it("end segment slides along the border while it stays on the side", () => {
    const moved = moveSegment(base, key, 0, 20, routes);
    expect(moved.edges[key]!.points).toEqual([[70, 40], [70, 120], [350, 120], [350, 200]]);
    expect(invalidRoutes(moved)).toEqual([]);
  });

  it("end segment gets a stub when it would leave the box side", () => {
    const moved = moveSegment(base, key, 0, -80, routes);
    const points = moved.edges[key]!.points;
    expect(points[0]).toEqual([50, 40]);
    expect(points).toEqual([[50, 40], [50, 56], [-30, 56], [-30, 120], [350, 120], [350, 200]]);
    expect(invalidRoutes(moved)).toEqual([]);
  });

  it("the last segment slides along the target border", () => {
    const moved = moveSegment(base, key, 2, -40, routes);
    expect(moved.edges[key]!.points).toEqual([[50, 40], [50, 120], [310, 120], [310, 200]]);
  });

  it("a straight edge moved sideways slides both ends or gets stubs", () => {
    const straightB = { x: 40, y: 200, w: 100, h: 40 };
    const layout: Layout = { nodes: { [A]: boxA, [B]: straightB }, edges: { [key]: { points: routeBetween(boxA, straightB, 0, RULES) } } };
    expect(moveSegment(layout, key, 0, 20, routes).edges[key]!.points).toEqual([[90, 40], [90, 200]]);
    expect(invalidRoutes(moveSegment(layout, key, 0, 200, routes))).toEqual([]);
  });

  it("keeps the label offset and leaves the input alone", () => {
    const withLabel: Layout = { ...base, edges: { [key]: { ...base.edges[key]!, label: { dx: 3, dy: 4 } } } };
    const copy = structuredClone(withLabel);
    expect(moveSegment(withLabel, key, 1, 10, routes).edges[key]!.label).toEqual({ dx: 3, dy: 4 });
    expect(withLabel).toEqual(copy);
  });

  it("ignores an unknown edge or segment index", () => {
    expect(moveSegment(base, "nope", 0, 5, routes)).toBe(base);
    expect(moveSegment(base, key, 7, 5, routes)).toBe(base);
  });

  it("property-based: random segment drags keep the route valid", () => {
    let layout = base;
    const next = rng(9);
    for (let i = 0; i < 500; i++) {
      const n = layout.edges[key]!.points.length;
      layout = moveSegment(layout, key, randomInt(next, 0, n - 2), randomInt(next, -150, 150), routes);
      expect(invalidRoutes(layout), `drag ${i}`).toEqual([]);
    }
  });
});

describe("moveSegment with a placed end (spec 0023 FR-7, AC-6)", () => {
  const pills: RouteContext = { rules: RULES, outlineOf: () => ({ spec: { kind: "pill" } }) };
  const placedAt = (source: PlacedEnd) => moveEnd(base, key, "source", source, pills);

  it("a placed end stays placed, at its new position", () => {
    for (const side of SIDES) {
      const start = placedAt({ side, at: 0.5 });
      const delta = side === "top" || side === "bottom" ? 25 : 5;
      const after = moveSegment(start, key, 0, delta, pills);
      const at = delta === 25 ? 0.75 : 0.625;
      const { points, placed } = after.edges[key]!;
      expect(placed!.source!.side).toBe(side);
      if (delta === 25) expect(placed).toEqual({ source: { side, at } });
      else expect(placed!.source!.at).toBeGreaterThanOrEqual(at);
      expect(points[0]).toEqual(endPoint(placed!.source!, boxA, { spec: { kind: "pill" } }));
      expect(points.at(-1)).toEqual(start.edges[key]!.points.at(-1));
      expect(isSettled(after, key, pills)).toBe(true);
    }
  });

  it("on a round part the segment is where it was dragged to, and the end is on the outline", () => {
    const start = placedAt({ side: "bottom", at: 0.5 });
    const { points, placed } = moveSegment(start, key, 0, -40, pills).edges[key]!;
    expect(points[0]![0]).toBe(10);
    expect(points[1]![0]).toBe(10);
    expect(Math.abs(Math.hypot(points[0]![0] - 20, points[0]![1] - 20) - 20)).toBeLessThanOrEqual(1);
    expect(placed!.source!.side).toBe("bottom");
  });

  it("beyond its side the end stays and gets a stub", () => {
    const start = placedAt({ side: "bottom", at: 0.5 });
    const after = moveSegment(start, key, 0, -48, pills).edges[key]!;
    expect(after.placed).toEqual({ source: { side: "bottom", at: 0.5 } });
    expect(after.points.slice(0, 3)).toEqual([[50, 40], [50, 56], [2, 56]]);
  });

  it("a single segment slides both ends; only the placed one stays placed", () => {
    const below = { x: 0, y: 200, w: 100, h: 40 };
    const points: Point[] = [[50, 40], [50, 200]];
    const layout: Layout = { nodes: { [A]: boxA, [B]: below }, edges: { [key]: { points, placed: { target: { side: "top", at: 0.5 } } } } };
    expect(moveSegment(layout, key, 0, 20, pills).edges[key]).toEqual({ points: [[70, 40], [70, 200]], placed: { target: { side: "top", at: 0.7 } } });
  });

  it("is refused if the arrow would leave a placed end into its shape", () => {
    const start = placedAt({ side: "bottom", at: 0.5 });
    expect(start.edges[key]!.points[1]).toEqual([50, 176]);
    expect(moveSegment(start, key, 1, -156, pills)).toBe(start);
  });

  it("random segment drags keep the arrow settled", () => {
    const next = rng(31);
    const placed = { source: { side: "top", at: 0.1 }, target: { side: "left", at: 0.9 } } as const;
    for (const ends of [placed, { source: placed.source }, { target: placed.target }]) {
      const unfitted: Layout = { ...base, edges: { [key]: { points: base.edges[key]!.points, placed: ends } } };
      let layout: Layout = { ...base, edges: { [key]: fitEdge(unfitted, key, pills) } };
      let moved = 0;
      for (let i = 0; i < 300; i++) {
        const after = moveSegment(layout, key, randomInt(next, 0, layout.edges[key]!.points.length - 2), randomInt(next, -60, 60), pills);
        if (after !== layout) moved++;
        layout = after;
        expect(isSettled(layout, key, pills), `drag ${i} ${JSON.stringify(layout.edges)}`).toBe(true);
        expect(Object.keys(layout.edges[key]!.placed!)).toEqual(Object.keys(ends));
      }
      expect(moved).toBeGreaterThan(100);
    }
  });
});
