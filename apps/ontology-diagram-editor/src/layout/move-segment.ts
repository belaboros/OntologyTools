// moveSegment (FR-12): drags one segment of a route perpendicular to itself. A middle segment just
// moves (its neighbours stretch); an end segment slides its end point along the box side, and gets
// a stub segment when the new position would leave that side. A placed end slides along the drawn
// outline and stays placed (spec 0023 FR-7). Orthogonal routes only: with straight lines a drag on a
// line selects it and changes no route (spec 0007, idea Q12).
import { isValidRoute, type EdgeRoute, type Layout, type PlacedEnd, type Point } from "../model/index.ts";
import { bothEnds, isSettled, type BothEnds, type End, type RouteContext } from "./fit-edge.ts";
import { endAlong, endPoint } from "./outline.ts";
import { normaliseRoute } from "./route.ts";

/** Length of the stub that leaves a box before the dragged end segment. */
export const STUB = 16;

type Axis = 0 | 1;

/** The end at the coordinate `target` of its side, or undefined beyond that side. */
function slidEnd(p0: Point, { box, placed }: End, axis: Axis, target: number): { point: Point; placed?: PlacedEnd } | undefined {
  if (placed) {
    const end = endAlong(placed.end.side, target, box, placed.outline);
    return end && { point: endPoint(end, box, placed.outline), placed: end };
  }
  const [lo, hi] = axis === 0 ? [box.x, box.x + box.w] : [box.y, box.y + box.h];
  if (target < lo || target > hi) return undefined;
  return { point: axis === 0 ? [target, p0[1]] : [p0[0], target] };
}

/** The end point of `points[0]` slides along its side, or a stub is inserted. */
function slideStart(points: Point[], end: End, axis: Axis, target: number): { points: Point[]; placed?: PlacedEnd } {
  const p0 = points[0]!;
  const slid = slidEnd(p0, end, axis, target);
  if (slid) return { points: [slid.point, ...points.slice(1)], placed: slid.placed };
  const other: Axis = axis === 0 ? 1 : 0;
  const outward = Math.sign(points[1]![other] - p0[other]) || 1;
  const s1: Point = [...p0];
  s1[other] += outward * STUB;
  const s2: Point = [...s1];
  s2[axis] = target;
  return { points: [p0, s1, s2, ...points.slice(1)], placed: end.placed?.end };
}

/** The route with segment `index` moved by `delta`, before validation. */
function draggedRoute(route: EdgeRoute, index: number, delta: number, ends: BothEnds): EdgeRoute {
  const n = route.points.length;
  let points = route.points.map((p) => [p[0], p[1]] as Point);
  const placed = { ...route.placed };
  const axis: Axis = points[index]![1] === points[index + 1]![1] ? 1 : 0;
  const value = points[index]![axis] + delta;
  if (index > 0) points[index]![axis] = value;
  if (index + 1 < n - 1) points[index + 1]![axis] = value;
  if (index === 0) {
    const start = slideStart(points, ends.source, axis, value);
    points = start.points;
    if (start.placed) placed.source = start.placed;
  }
  if (index + 1 === n - 1) {
    const end = slideStart(points.reverse(), ends.target, axis, value);
    points = end.points.reverse();
    if (end.placed) placed.target = end.placed;
  }
  return { ...route, points: normaliseRoute(points), ...(route.placed ? { placed } : {}) };
}

/** Drags segment `index` of edge `key` by `delta`; a no-op with straight lines. */
export function moveSegment(layout: Layout, key: string, index: number, delta: number, ctx: RouteContext): Layout {
  return ctx.rules.lineShape === "orthogonal" ? dragSegment(layout, key, index, delta, ctx) : layout;
}

function dragSegment(layout: Layout, key: string, index: number, delta: number, ctx: RouteContext): Layout {
  const route = layout.edges[key];
  const ends = bothEnds(layout, key, ctx);
  if (!route || !ends) return layout;
  if (!Number.isInteger(index) || index < 0 || index > route.points.length - 2) return layout;
  const dragged = draggedRoute(route, index, Math.round(delta), ends);
  const after = { ...layout, edges: { ...layout.edges, [key]: dragged } };
  const valid = route.placed ? isSettled(after, key, ctx) : isValidRoute(dragged.points, ends.source.box, ends.target.box, "orthogonal");
  return valid ? after : layout;
}
