// Simple orthogonal routes between two boxes, and route normalisation (plan: routeBetween).
import type { Box, Point } from "../model/index.ts";

/** Clearance of a loop route around boxes that overlap or are the same box. */
export const LOOP_GAP = 24;
const LANE_STEP = 12;

const cx = (b: Box) => b.x + Math.round(b.w / 2);
const cy = (b: Box) => b.y + Math.round(b.h / 2);
const right = (b: Box) => b.x + b.w;
const bottom = (b: Box) => b.y + b.h;

/** Lane 0 is the centre; lanes 1, 2, 3, ... alternate +12, -12, +24, ... clamped to [lo, hi]. */
function laneOffset(centre: number, lane: number, lo: number, hi: number): number {
  const step = Math.ceil(lane / 2) * LANE_STEP * (lane % 2 === 1 ? 1 : -1);
  return Math.min(hi, Math.max(lo, centre + step));
}

/** Drops zero-length segments and points in the middle of a straight run. */
export function normaliseRoute(points: readonly Point[]): Point[] {
  const out: Point[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (last && last[0] === p[0] && last[1] === p[1]) continue;
    const prev = out[out.length - 2];
    if (prev && last && collinear(prev, last, p)) out.pop();
    out.push([p[0], p[1]]);
  }
  return out;
}

function collinear(a: Point, b: Point, c: Point): boolean {
  return (a[0] === b[0] && b[0] === c[0]) || (a[1] === b[1] && b[1] === c[1]);
}

function vertical(upper: Box, lower: Box, lane: number): Point[] {
  const lo = Math.max(upper.x, lower.x);
  const hi = Math.min(right(upper), right(lower));
  const y0 = bottom(upper);
  const y1 = lower.y;
  if (lo <= hi) {
    const x = laneOffset(Math.round((lo + hi) / 2), lane, lo, hi);
    return [[x, y0], [x, y1]];
  }
  if (y1 - y0 < 2) return loopRoute(upper, lower, lane); // no room for a bend between them
  const xa = laneOffset(cx(upper), lane, upper.x, right(upper));
  const xb = laneOffset(cx(lower), lane, lower.x, right(lower));
  const mid = Math.round((y0 + y1) / 2);
  return [[xa, y0], [xa, mid], [xb, mid], [xb, y1]];
}

function horizontal(leftBox: Box, rightBox: Box, lane: number): Point[] {
  const lo = Math.max(leftBox.y, rightBox.y);
  const hi = Math.min(bottom(leftBox), bottom(rightBox));
  const x0 = right(leftBox);
  const x1 = rightBox.x;
  if (lo <= hi) {
    const y = laneOffset(Math.round((lo + hi) / 2), lane, lo, hi);
    return [[x0, y], [x1, y]];
  }
  if (x1 - x0 < 2) return loopRoute(leftBox, rightBox, lane);
  const ya = laneOffset(cy(leftBox), lane, leftBox.y, bottom(leftBox));
  const yb = laneOffset(cy(rightBox), lane, rightBox.y, bottom(rightBox));
  const mid = Math.round((x0 + x1) / 2);
  return [[x0, ya], [mid, ya], [mid, yb], [x1, yb]];
}

const reverse = (points: Point[]): Point[] => [...points].reverse();

/**
 * Leaves `a` on the right, goes around above both boxes and enters `b` from the top. Valid for any
 * two boxes, including overlapping ones and a self-loop.
 */
export function loopRoute(a: Box, b: Box, lane = 0): Point[] {
  const gap = LOOP_GAP + lane * LANE_STEP;
  const x = Math.max(right(a), right(b)) + gap;
  const y = Math.min(a.y, b.y) - gap;
  const ya = laneOffset(cy(a), lane, a.y, bottom(a));
  const xb = laneOffset(cx(b), lane, b.x, right(b));
  return normaliseRoute([[right(a), ya], [x, ya], [x, y], [xb, y], [xb, b.y]]);
}

/** A 1- to 3-segment route between facing sides of `a` and `b` (a loop if they overlap). */
export function routeBetween(a: Box, b: Box, lane = 0): Point[] {
  if (b.y > bottom(a)) return vertical(a, b, lane);
  if (a.y > bottom(b)) return reverse(vertical(b, a, lane));
  if (b.x > right(a)) return horizontal(a, b, lane);
  if (a.x > right(b)) return reverse(horizontal(b, a, lane));
  return loopRoute(a, b, lane);
}
