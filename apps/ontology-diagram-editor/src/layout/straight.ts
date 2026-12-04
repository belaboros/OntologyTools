// Straight routes (spec 0007 FR-6, AC-7; ADR-1011): a single segment between the two box borders on
// the line joining the box centres, moved sideways by the lane offset for parallel edges. An end has
// one coordinate exactly on the side it crosses and the other rounded, so it is an integer point on
// the border within 1 px of the centre line.
import type { Box, Point } from "../model/index.ts";
import { laneShift, type RouteRules } from "./rules.ts";

type Vec = [number, number];
type Axis = 0 | 1;

interface Span {
  /** Line parameter where the line enters the box, and the axis of the side it enters through. */
  t0: number;
  axis0: Axis;
  /** Line parameter where the line leaves the box, and the axis of the side it leaves through. */
  t1: number;
  axis1: Axis;
}

const lowOf = (box: Box, axis: Axis) => (axis === 0 ? box.x : box.y);
const highOf = (box: Box, axis: Axis) => (axis === 0 ? box.x + box.w : box.y + box.h);

export const centreOf = (b: Box): Vec => [b.x + b.w / 2, b.y + b.h / 2];

/** The part of the line p + t·d inside `box` (slab method), or undefined if the line misses it. */
function spanIn(p: Vec, d: Vec, box: Box): Span | undefined {
  const span: Span = { t0: -Infinity, axis0: 0, t1: Infinity, axis1: 0 };
  for (const axis of [0, 1] as const) {
    const [lo, hi] = [lowOf(box, axis), highOf(box, axis)];
    if (d[axis] === 0) {
      if (p[axis] < lo || p[axis] > hi) return undefined;
      continue;
    }
    const ta = (lo - p[axis]) / d[axis];
    const tb = (hi - p[axis]) / d[axis];
    if (Math.min(ta, tb) > span.t0) [span.t0, span.axis0] = [Math.min(ta, tb), axis];
    if (Math.max(ta, tb) < span.t1) [span.t1, span.axis1] = [Math.max(ta, tb), axis];
  }
  return span.t0 <= span.t1 ? span : undefined;
}

/** The integer border point of `box` where the line p + t·d crosses the side of `axis` at `t`. */
function borderPoint(p: Vec, d: Vec, t: number, axis: Axis, box: Box): Point {
  const other: Axis = axis === 0 ? 1 : 0;
  const exact = p[axis] + t * d[axis];
  const [lo, hi] = [lowOf(box, axis), highOf(box, axis)];
  const side = Math.abs(exact - lo) <= Math.abs(exact - hi) ? lo : hi;
  const along = Math.min(highOf(box, other), Math.max(lowOf(box, other), Math.round(p[other] + t * d[other])));
  return axis === 0 ? [side, along] : [along, side];
}

/** The segment between the borders of `a` and `b` on the centre line moved sideways by `shift`. */
function segmentAt(a: Box, b: Box, shift: number): Point[] | undefined {
  const [ca, cb] = [centreOf(a), centreOf(b)];
  const d: Vec = [cb[0] - ca[0], cb[1] - ca[1]];
  const length = Math.hypot(d[0], d[1]);
  if (length === 0) return undefined;
  const p: Vec = [ca[0] - (d[1] / length) * shift, ca[1] + (d[0] / length) * shift];
  const inA = spanIn(p, d, a);
  const inB = spanIn(p, d, b);
  if (!inA || !inB || inA.t1 >= inB.t0) return undefined; // the boxes overlap along the line
  const start = borderPoint(p, d, inA.t1, inA.axis1, a);
  const end = borderPoint(p, d, inB.t0, inB.axis0, b);
  return start[0] === end[0] && start[1] === end[1] ? undefined : [start, end];
}

/**
 * A single straight segment from the border of `a` to the border of `b`, in lane `lane`; a lane
 * that misses a box is narrowed until it fits. Undefined when there is no segment between the
 * borders (the boxes overlap or touch, or a self-loop): the caller uses a loop route then.
 */
export function straightRoute(a: Box, b: Box, lane: number, rules: Pick<RouteRules, "laneStep">): Point[] | undefined {
  let shift = laneShift(lane, rules.laneStep);
  for (; Math.abs(shift) >= 1; shift /= 2) {
    const segment = segmentAt(a, b, shift);
    if (segment) return segment;
  }
  return segmentAt(a, b, 0);
}

/** True if `p` lies inside `box` or on its border. */
export function isInOrOn([x, y]: Point, box: Box): boolean {
  return x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
}

/** The border point of `box` on the line from its centre to `towards` (a point outside the box). */
export function borderToward(box: Box, towards: Point): Point {
  const c = centreOf(box);
  const d: Vec = [towards[0] - c[0], towards[1] - c[1]];
  const span = spanIn(c, d, box)!; // the centre is inside, so the line always crosses the box
  return borderPoint(c, d, span.t1, span.axis1, box);
}
