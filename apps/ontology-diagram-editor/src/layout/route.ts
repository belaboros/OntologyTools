// Simple routes between two boxes in the guide's line shape (plan: routeBetween; spec 0007 FR-6,
// ADR-1011), and route normalisation. Orthogonal routes use 1 to 3 axis-parallel segments; straight
// routes are one segment on the line between the box centres (straight.ts). Lane step and loop
// clearance come from the guide (FR-7).
import type { Box, Point } from "../model/index.ts";
import { laneShift, type RouteRules } from "./rules.ts";
import { straightRoute } from "./straight.ts";

const cx = (b: Box) => b.x + Math.round(b.w / 2);
const cy = (b: Box) => b.y + Math.round(b.h / 2);
const right = (b: Box) => b.x + b.w;
const bottom = (b: Box) => b.y + b.h;

/** The lane's position around `centre`, clamped to [lo, hi]. */
function laneOffset(centre: number, lane: number, lo: number, hi: number, rules: RouteRules): number {
  return Math.min(hi, Math.max(lo, centre + laneShift(lane, rules.laneStep)));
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

function vertical(upper: Box, lower: Box, lane: number, rules: RouteRules): Point[] {
  const lo = Math.max(upper.x, lower.x);
  const hi = Math.min(right(upper), right(lower));
  const y0 = bottom(upper);
  const y1 = lower.y;
  if (lo <= hi) {
    const x = laneOffset(Math.round((lo + hi) / 2), lane, lo, hi, rules);
    return [[x, y0], [x, y1]];
  }
  if (y1 - y0 < 2) return loopRoute(upper, lower, lane, rules); // no room for a bend between them
  const xa = laneOffset(cx(upper), lane, upper.x, right(upper), rules);
  const xb = laneOffset(cx(lower), lane, lower.x, right(lower), rules);
  const mid = Math.round((y0 + y1) / 2);
  return [[xa, y0], [xa, mid], [xb, mid], [xb, y1]];
}

function horizontal(leftBox: Box, rightBox: Box, lane: number, rules: RouteRules): Point[] {
  const lo = Math.max(leftBox.y, rightBox.y);
  const hi = Math.min(bottom(leftBox), bottom(rightBox));
  const x0 = right(leftBox);
  const x1 = rightBox.x;
  if (lo <= hi) {
    const y = laneOffset(Math.round((lo + hi) / 2), lane, lo, hi, rules);
    return [[x0, y], [x1, y]];
  }
  if (x1 - x0 < 2) return loopRoute(leftBox, rightBox, lane, rules);
  const ya = laneOffset(cy(leftBox), lane, leftBox.y, bottom(leftBox), rules);
  const yb = laneOffset(cy(rightBox), lane, rightBox.y, bottom(rightBox), rules);
  const mid = Math.round((x0 + x1) / 2);
  return [[x0, ya], [mid, ya], [mid, yb], [x1, yb]];
}

const reverse = (points: Point[]): Point[] => [...points].reverse();

/**
 * Leaves `a` on the right, goes around above both boxes and enters `b` from the top. Valid for any
 * two boxes, including overlapping ones and a self-loop.
 */
export function loopRoute(a: Box, b: Box, lane: number, rules: RouteRules): Point[] {
  const gap = rules.loopGap + lane * rules.laneStep;
  const x = Math.max(right(a), right(b)) + gap;
  const y = Math.min(a.y, b.y) - gap;
  const ya = laneOffset(cy(a), lane, a.y, bottom(a), rules);
  const xb = laneOffset(cx(b), lane, b.x, right(b), rules);
  return normaliseRoute([[right(a), ya], [x, ya], [x, y], [xb, y], [xb, b.y]]);
}

/**
 * A new route from `a` to `b` in the line shape of `rules`: straight, a single segment between the
 * borders on the line joining the centres; orthogonal, 1 to 3 segments between facing sides. Boxes
 * that overlap, and self-loops, get a loop route in both shapes.
 */
export function routeBetween(a: Box, b: Box, lane: number, rules: RouteRules): Point[] {
  if (rules.lineShape === "straight") return straightRoute(a, b, lane, rules) ?? loopRoute(a, b, lane, rules);
  if (b.y > bottom(a)) return vertical(a, b, lane, rules);
  if (a.y > bottom(b)) return reverse(vertical(b, a, lane, rules));
  if (b.x > right(a)) return horizontal(a, b, lane, rules);
  if (a.x > right(b)) return reverse(horizontal(b, a, lane, rules));
  return loopRoute(a, b, lane, rules);
}
