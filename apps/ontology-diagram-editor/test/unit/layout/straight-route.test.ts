// Spec 0007 FR-6, AC-7 (router), edge cases loop and parallel edges: straight routes.
import { describe, expect, it } from "vitest";
import { isValidRoute, type Box, type Point } from "../../../src/model/index.ts";
import { routeBetween, straightRoute } from "../../../src/layout/index.ts";
import { STRAIGHT, WIDE } from "../../support/guide.ts";
import { layoutRules } from "../../../src/layout/index.ts";
import { randomInt, rng } from "./helpers.ts";

const centre = (b: Box): [number, number] => [b.x + b.w / 2, b.y + b.h / 2];

/** Distance of p from the infinite line through c1 and c2. */
function distanceToLine(p: Point, c1: [number, number], c2: [number, number]): number {
  const [dx, dy] = [c2[0] - c1[0], c2[1] - c1[1]];
  return Math.abs(dy * (p[0] - c1[0]) - dx * (p[1] - c1[1])) / Math.hypot(dx, dy);
}

describe("straightRoute (AC-7)", () => {
  const a: Box = { x: 0, y: 0, w: 150, h: 50 };
  const b: Box = { x: 300, y: 220, w: 150, h: 50 };

  it("is a single segment with both ends on the borders, on the centre line (within 1 px)", () => {
    const route = routeBetween(a, b, 0, STRAIGHT);
    expect(route).toHaveLength(2);
    expect(isValidRoute(route, a, b, "straight")).toBe(true);
    for (const p of route) expect(distanceToLine(p, centre(a), centre(b))).toBeLessThanOrEqual(1);
  });

  it("holds for many random pairs of boxes that do not overlap", () => {
    const next = rng(7);
    for (let i = 0; i < 500; i++) {
      const p: Box = { x: randomInt(next, -400, 400), y: randomInt(next, -400, 400), w: randomInt(next, 20, 200), h: randomInt(next, 20, 80) };
      const q: Box = { x: randomInt(next, -400, 400), y: randomInt(next, -400, 400), w: randomInt(next, 20, 200), h: randomInt(next, 20, 80) };
      const route = straightRoute(p, q, 0, STRAIGHT);
      const apart = p.x + p.w < q.x || q.x + q.w < p.x || p.y + p.h < q.y || q.y + q.h < p.y;
      if (!apart) continue;
      expect(route, JSON.stringify([p, q])).toHaveLength(2);
      expect(isValidRoute(route!, p, q, "straight")).toBe(true);
      for (const end of route!) expect(distanceToLine(end, centre(p), centre(q))).toBeLessThanOrEqual(1);
    }
  });

  it("parallel edges are spread by the lane step", () => {
    const lane0 = routeBetween(a, b, 0, STRAIGHT);
    const lane1 = routeBetween(a, b, 1, STRAIGHT);
    const lane2 = routeBetween(a, b, 2, STRAIGHT);
    const d1 = distanceToLine(lane1[0]!, lane0[0]!, lane0[1]!);
    const d2 = distanceToLine(lane2[0]!, lane0[0]!, lane0[1]!);
    expect(d1).toBeCloseTo(STRAIGHT.laneStep, 0);
    expect(d2).toBeCloseTo(STRAIGHT.laneStep, 0);
    expect(lane1).not.toEqual(lane2);
    for (const r of [lane1, lane2]) expect(isValidRoute(r, a, b, "straight")).toBe(true);
  });

  it("uses the guide's lane step", () => {
    const wide = layoutRules(WIDE);
    const lane0 = routeBetween(a, b, 0, wide);
    const lane1 = routeBetween(a, b, 1, wide);
    expect(distanceToLine(lane1[0]!, lane0[0]!, lane0[1]!)).toBeCloseTo(WIDE.spacing.laneStep, 0);
  });

  it("loop: boxes that overlap, and a self-loop, get the loop route", () => {
    const overlap: Box = { x: 100, y: 20, w: 150, h: 50 };
    expect(straightRoute(a, overlap, 0, STRAIGHT)).toBeUndefined();
    const loop = routeBetween(a, overlap, 0, STRAIGHT);
    expect(loop.length).toBeGreaterThan(2);
    expect(isValidRoute(loop, a, overlap, "straight")).toBe(true);
    const self = routeBetween(a, a, 0, STRAIGHT);
    expect(isValidRoute(self, a, a, "straight")).toBe(true);
    expect(self.length).toBeGreaterThan(2);
  });

  it("a vertical and a horizontal pair give axis-parallel straight segments", () => {
    expect(routeBetween(a, { x: 0, y: 200, w: 150, h: 50 }, 0, STRAIGHT)).toEqual([[75, 50], [75, 200]]);
    expect(routeBetween(a, { x: 300, y: 0, w: 150, h: 50 }, 0, STRAIGHT)).toEqual([[150, 25], [300, 25]]);
  });
});
