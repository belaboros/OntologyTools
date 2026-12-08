// Spec 0023 FR-7, FR-8 (ADR-1019): an orthogonal route between two fixed ends, for any two boxes.
import { describe, expect, it } from "vitest";
import { detour, type FixedEnd } from "../../../src/layout/detour.ts";
import { endPoint, type Outline } from "../../../src/layout/index.ts";
import { isOrthogonal, SIDES, type Box, type Point, type Side } from "../../../src/model/index.ts";
import { randomInt, rng } from "./helpers.ts";

const GAP = 24;
const sharp: Outline = { spec: { kind: "rect", cornerRadius: 0 } };
const pill: Outline = { spec: { kind: "pill" } };
const A: Box = { x: 0, y: 0, w: 100, h: 40 };
const B: Box = { x: 300, y: 0, w: 100, h: 40 };
const end = (box: Box, side: Side, at = 0.5, outline = sharp): FixedEnd => ({ box, side, point: endPoint({ side, at }, box, outline) });

const directionOf = ([x, y]: Point, [nx, ny]: Point): Side => (nx === x ? (ny < y ? "top" : "bottom") : nx < x ? "left" : "right");

function expectRoute(points: Point[], s: FixedEnd, e: FixedEnd) {
  const where = JSON.stringify({ s, e, points });
  expect(points[0], where).toEqual(s.point);
  expect(points.at(-1), where).toEqual(e.point);
  expect(points.length >= 2 && isOrthogonal(points), where).toBe(true);
  expect(directionOf(points[0]!, points[1]!), where).toBe(s.side);
  expect(directionOf(points.at(-1)!, points.at(-2)!), where).toBe(e.side);
}

describe("detour", () => {
  it("facing ends: one line, or one step in the middle", () => {
    expect(detour([end(A, "right")], [end(B, "left")], GAP)).toEqual([[100, 20], [300, 20]]);
    expect(detour([end(A, "right", 0.25)], [end(B, "left", 0.75)], GAP)).toEqual([[100, 10], [200, 10], [200, 30], [300, 30]]);
  });

  it("facing ends nearer than two stubs still get the short way", () => {
    const near = { ...B, x: 110 };
    expect(detour([end(A, "right", 0.25)], [end(near, "left", 0.75)], GAP)).toEqual([[100, 10], [105, 10], [105, 30], [110, 30]]);
  });

  it("goes over both shapes between two tops, and around a shape from its far side", () => {
    expect(detour([end(A, "top")], [end(B, "top")], GAP)).toEqual([[50, 0], [50, -24], [350, -24], [350, 0]]);
    const around = detour([end(A, "left")], [end(B, "left")], GAP);
    expectRoute(around, end(A, "left"), end(B, "left"));
    const inside = around.slice(1).some(([x, y], i) => y === around[i]![1] && y > 0 && y < 40 && Math.min(x, around[i]![0]) < 100 && Math.max(x, around[i]![0]) > 0);
    expect(inside).toBe(false);
  });

  it("both ends at the same point of the same side: a small loop", () => {
    for (const side of SIDES) {
      const e = end(A, side);
      const loop = detour([e], [e], GAP);
      expectRoute(loop, e, e);
      expect(new Set(loop.map(String)).size).toBeGreaterThanOrEqual(4);
    }
  });

  it("takes the best of several ends", () => {
    expect(detour([end(A, "bottom")], SIDES.map((side) => end({ ...A, y: 200 }, side)), GAP)).toEqual([[50, 40], [50, 200]]);
  });

  it("always finds a route that leaves both sides outward", () => {
    const next = rng(23);
    const boxes = (): Box => ({ x: randomInt(next, -120, 120), y: randomInt(next, -120, 120), w: randomInt(next, 1, 160), h: randomInt(next, 1, 90) });
    for (let i = 0; i < 4000; i++) {
      const a = boxes();
      const b = i % 4 === 0 ? a : boxes();
      const ends = [a, b].map((box) => end(box, SIDES[randomInt(next, 0, 3)]!, randomInt(next, 0, 8) / 8, i % 2 ? pill : sharp)) as [FixedEnd, FixedEnd];
      expectRoute(detour([ends[0]], [ends[1]], GAP), ...ends);
    }
  });
});
