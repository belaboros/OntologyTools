import { describe, expect, it } from "vitest";
import { edgeKey, type Layout } from "../../../src/model/index.ts";
import { moveSegment, routeBetween } from "../../../src/layout/index.ts";
import { invalidRoutes, randomInt, rng } from "./helpers.ts";
import { RULES } from "../../support/guide.ts";

const A = "http://x#A";
const B = "http://x#B";
const key = edgeKey("property", A, "http://x#p", B);
const boxA = { x: 0, y: 0, w: 100, h: 40 };
const boxB = { x: 300, y: 200, w: 100, h: 40 };
// Z route: [[50,40],[50,120],[350,120],[350,200]]
const base: Layout = { nodes: { [A]: boxA, [B]: boxB }, edges: { [key]: { points: routeBetween(boxA, boxB, 0, RULES) } } };

describe("moveSegment (FR-12)", () => {
  it("middle segment moves, route stays valid, same end nodes", () => {
    const moved = moveSegment(base, key, 1, 30, RULES);
    expect(moved.edges[key]!.points).toEqual([[50, 40], [50, 150], [350, 150], [350, 200]]);
    expect(invalidRoutes(moved)).toEqual([]);
    expect(Object.keys(moved.edges)).toEqual([key]);
  });

  it("end segment slides along the border while it stays on the side", () => {
    const moved = moveSegment(base, key, 0, 20, RULES);
    expect(moved.edges[key]!.points).toEqual([[70, 40], [70, 120], [350, 120], [350, 200]]);
    expect(invalidRoutes(moved)).toEqual([]);
  });

  it("end segment gets a stub when it would leave the box side", () => {
    const moved = moveSegment(base, key, 0, -80, RULES);
    const points = moved.edges[key]!.points;
    expect(points[0]).toEqual([50, 40]);
    expect(points).toEqual([[50, 40], [50, 56], [-30, 56], [-30, 120], [350, 120], [350, 200]]);
    expect(invalidRoutes(moved)).toEqual([]);
  });

  it("the last segment slides along the target border", () => {
    const moved = moveSegment(base, key, 2, -40, RULES);
    expect(moved.edges[key]!.points).toEqual([[50, 40], [50, 120], [310, 120], [310, 200]]);
  });

  it("a straight edge moved sideways slides both ends or gets stubs", () => {
    const straightB = { x: 40, y: 200, w: 100, h: 40 };
    const layout: Layout = { nodes: { [A]: boxA, [B]: straightB }, edges: { [key]: { points: routeBetween(boxA, straightB, 0, RULES) } } };
    expect(moveSegment(layout, key, 0, 20, RULES).edges[key]!.points).toEqual([[90, 40], [90, 200]]);
    expect(invalidRoutes(moveSegment(layout, key, 0, 200, RULES))).toEqual([]);
  });

  it("keeps the label offset and leaves the input alone", () => {
    const withLabel: Layout = { ...base, edges: { [key]: { ...base.edges[key]!, label: { dx: 3, dy: 4 } } } };
    const copy = structuredClone(withLabel);
    expect(moveSegment(withLabel, key, 1, 10, RULES).edges[key]!.label).toEqual({ dx: 3, dy: 4 });
    expect(withLabel).toEqual(copy);
  });

  it("ignores an unknown edge or segment index", () => {
    expect(moveSegment(base, "nope", 0, 5, RULES)).toBe(base);
    expect(moveSegment(base, key, 7, 5, RULES)).toBe(base);
  });

  it("property-based: random segment drags keep the route valid", () => {
    let layout = base;
    const next = rng(9);
    for (let i = 0; i < 500; i++) {
      const n = layout.edges[key]!.points.length;
      layout = moveSegment(layout, key, randomInt(next, 0, n - 2), randomInt(next, -150, 150), RULES);
      expect(invalidRoutes(layout), `drag ${i}`).toEqual([]);
    }
  });
});
