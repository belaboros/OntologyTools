// detour (spec 0023 FR-7, FR-8; ADR-1019): an orthogonal route between two fixed ends, each leaving its shape in
// the direction of its side. A small search over routes with few bends that avoids the two shapes, not others.
import { isOrthogonal, type Box, type Point, type Side } from "../model/index.ts";
import { leavesSide } from "./geometry.ts";
import { normaliseRoute } from "./route.ts";

/** An end that stays where it is, with the side it leaves its box from. */
export interface FixedEnd {
  point: Point;
  side: Side;
  box: Box;
}

const OUTWARD: Record<Side, Point> = { top: [0, -1], right: [1, 0], bottom: [0, 1], left: [-1, 0] };

const stubOf = ({ point: [x, y], side }: FixedEnd, gap: number): Point => [x + OUTWARD[side][0] * gap, y + OUTWARD[side][1] * gap];

/** Where the free line can be along one axis: halfway between the stubs, at the stubs, and outside both boxes. */
function places(a: number, b: number, lo: number, hi: number, gap: number): number[] {
  return [...new Set([Math.round((a + b) / 2), a, b, lo - gap, hi + gap])];
}

const isSameEnd = (s: FixedEnd, e: FixedEnd) => s.side === e.side && s.point[0] === e.point[0] && s.point[1] === e.point[1];

/** The routes from `s` to `e` whose stubs are joined with one free vertical or horizontal line; none if both are the same. */
function candidates(s: FixedEnd, e: FixedEnd, gap: number): Point[][] {
  if (isSameEnd(s, e)) return [];
  const [a, b] = [stubOf(s, gap), stubOf(e, gap)];
  const boxes = [s.box, e.box];
  const xs = places(a[0], b[0], Math.min(...boxes.map((o) => o.x)), Math.max(...boxes.map((o) => o.x + o.w)), gap);
  const ys = places(a[1], b[1], Math.min(...boxes.map((o) => o.y)), Math.max(...boxes.map((o) => o.y + o.h)), gap);
  const joined = [...xs.map((x): Point[] => [[x, a[1]], [x, b[1]]]), ...ys.map((y): Point[] => [[a[0], y], [b[0], y]])];
  return joined.map((line) => normaliseRoute([s.point, a, ...line, b, e.point])).filter((points) => leavesBoth(points, s, e));
}

function leavesBoth(points: readonly Point[], s: FixedEnd, e: FixedEnd): boolean {
  const n = points.length;
  return n >= 2 && isOrthogonal(points) && leavesSide(points[0]!, points[1]!, s.side) && leavesSide(points[n - 1]!, points[n - 2]!, e.side);
}

const overlap = (a: number, b: number, lo: number, hi: number) => Math.max(0, Math.min(Math.max(a, b), hi) - Math.max(Math.min(a, b), lo));

/** The length of a horizontal or vertical segment inside a box, not on its border. */
function lengthInside([x0, y0]: Point, [x1, y1]: Point, { x, y, w, h }: Box): number {
  if (y0 === y1) return y0 > y && y0 < y + h ? overlap(x0, x1, x, x + w) : 0;
  return x0 > x && x0 < x + w ? overlap(y0, y1, y, y + h) : 0;
}

/** Smaller is better, the first number first: length inside the two boxes, number of points, length. */
function costOf(points: readonly Point[], boxes: readonly Box[]): number[] {
  let [inside, length] = [0, 0];
  for (let i = 1; i < points.length; i++) {
    const [p, q] = [points[i - 1]!, points[i]!];
    length += Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]);
    for (const box of boxes) inside += lengthInside(p, q, box);
  }
  return [inside, points.length, length];
}

function isCheaper(a: readonly number[], b: readonly number[]): boolean {
  const i = a.findIndex((value, k) => value !== b[k]);
  return i >= 0 && a[i]! < b[i]!;
}

/** Out of the side, around a small square and back in: for two ends at the same point of the same side. */
function smallLoop({ point: [x, y], side }: FixedEnd, gap: number): Point[] {
  const [ox, oy] = OUTWARD[side];
  const at = (out: number, aside: number): Point => [x + (ox * out + Math.abs(oy) * aside) * gap, y + (oy * out + Math.abs(ox) * aside) * gap];
  return [at(0, 0), at(1, 0), at(1, 1), at(2, 1), at(2, 0), at(0, 0)];
}

/**
 * The best route from one of `starts` to one of `ends` (an automatic end has several places to choose from):
 * least length inside the two boxes, then fewest bends, then shortest, then first.
 */
export function detour(starts: readonly FixedEnd[], ends: readonly FixedEnd[], loopGap: number): Point[] {
  const gap = Math.max(1, Math.round(loopGap));
  let best: { points: Point[]; cost: number[] } | undefined;
  for (const s of starts) {
    for (const e of ends) {
      for (const points of candidates(s, e, gap)) {
        const cost = costOf(points, [s.box, e.box]);
        if (!best || isCheaper(cost, best.cost)) best = { points, cost };
      }
    }
  }
  return best?.points ?? smallLoop(starts[0]!, gap);
}
