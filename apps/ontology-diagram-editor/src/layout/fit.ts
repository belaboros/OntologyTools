// Fitting a route to its boxes after an edit (spec 0007 FR-6, FR-10; ADR-1011). The interior points
// of a route are the bends the user placed (or auto-layout made); an edit that moves or resizes a box
// keeps them and recomputes only the two ends. Only when that gives no clean route is the edge
// routed anew with routeBetween.
import type { Box, EdgeEnd, Point } from "../model/index.ts";
import { isCleanRoute } from "./geometry.ts";
import { normaliseRoute, routeBetween } from "./route.ts";
import type { RouteRules } from "./rules.ts";
import { borderToward, isInOrOn } from "./straight.ts";

/** Straight: each end is the border point on the line from its box centre to the nearest bend. */
function refitStraight(points: readonly Point[], source: Box, target: Box): Point[] | undefined {
  const bends = points.slice(1, -1).filter((p) => !isInOrOn(p, source) && !isInOrOn(p, target));
  if (!bends.length) return undefined;
  return [borderToward(source, bends[0]!), ...bends.map((p) => [p[0], p[1]] as Point), borderToward(target, bends[bends.length - 1]!)];
}

type Axis = 0 | 1;

const span = (box: Box, axis: Axis): [number, number] => (axis === 0 ? [box.x, box.x + box.w] : [box.y, box.y + box.h]);

/** The axis a segment runs along, or undefined for a diagonal or zero-length one. */
function axisOf(a: Point, b: Point): Axis | undefined {
  if (a[1] === b[1] && a[0] !== b[0]) return 0;
  if (a[0] === b[0] && a[1] !== b[1]) return 1;
  return undefined;
}

/** Orthogonal: `end` slides along its segment towards `next` until it meets the border of `box`. */
export function slideEnd(end: Point, next: Point, box: Box): Point | undefined {
  const axis = axisOf(end, next);
  if (axis === undefined) return undefined;
  const other: Axis = axis === 0 ? 1 : 0;
  const [olo, ohi] = span(box, other);
  if (end[other] < olo || end[other] > ohi) return undefined;
  const [lo, hi] = span(box, axis);
  if (next[axis] >= lo && next[axis] <= hi) return undefined; // the segment does not leave the box
  const moved: Point = [end[0], end[1]];
  moved[axis] = next[axis] > hi ? hi : lo;
  return moved;
}

function refitOrthogonal(points: readonly Point[], source: Box, target: Box): Point[] | undefined {
  const n = points.length;
  const start = slideEnd(points[0]!, points[1]!, source);
  const end = slideEnd(points[n - 1]!, points[n - 2]!, target);
  if (!start || !end) return undefined;
  return normaliseRoute([start, ...points.slice(1, -1), end]);
}

/** A two-point route gets two bends in its middle, so one end can move without the other. */
function withMiddleBends(points: readonly Point[]): Point[] {
  if (points.length !== 2) return points.map((p) => [p[0], p[1]] as Point);
  const [p0, p1] = points as [Point, Point];
  const mid: Point = [Math.round((p0[0] + p1[0]) / 2), Math.round((p0[1] + p1[1]) / 2)];
  return [p0, [...mid], [...mid], p1];
}

/** Moves the first point by (dx, dy) and slides its neighbour so the first segment keeps its direction. */
function moveFirstEnd(points: Point[], dx: number, dy: number): Point[] {
  const [p0, p1] = points as [Point, Point];
  const horizontalFirst = p0[1] === p1[1];
  points[0] = [p0[0] + dx, p0[1] + dy];
  points[1] = horizontalFirst ? [p1[0], p1[1] + dy] : [p1[0] + dx, p1[1]];
  return points;
}

/** Orthogonal: the route with one end moved by (dx, dy); the bend next to it slides along. */
export function moveEndBy(route: readonly Point[], end: EdgeEnd, dx: number, dy: number): Point[] {
  const points = withMiddleBends(route);
  if (end === "source") return normaliseRoute(moveFirstEnd(points, dx, dy));
  return normaliseRoute(moveFirstEnd(points.reverse(), dx, dy).reverse());
}

/**
 * The route with its interior points kept and its two ends recomputed for the current boxes, or
 * undefined when the ends cannot be refitted (no bend left outside the boxes, or an orthogonal end
 * segment that no longer crosses its box).
 */
export function refitEnds(points: readonly Point[], source: Box, target: Box, rules: Pick<RouteRules, "lineShape">): Point[] | undefined {
  if (points.length < 2) return undefined;
  return rules.lineShape === "straight" ? refitStraight(points, source, target) : refitOrthogonal(points, source, target);
}

/**
 * The route of an edge after its boxes may have changed. Orthogonal: kept if it still leaves both
 * boxes cleanly. Straight: the ends always follow the box centres, so they are always refitted (a
 * route that already fits comes back unchanged). Otherwise the ends are refitted if that gives a
 * clean route, else the edge gets a new route in lane `lane`.
 */
export function fitRoute(points: readonly Point[], source: Box, target: Box, lane: number, rules: RouteRules): Point[] {
  const keep = rules.lineShape === "orthogonal" && isCleanRoute(points, source, target, rules.lineShape);
  if (keep) return points.map((p) => [p[0], p[1]] as Point);
  const refitted = refitEnds(points, source, target, rules);
  if (refitted && isCleanRoute(refitted, source, target, rules.lineShape)) return refitted;
  return routeBetween(source, target, lane, rules);
}
