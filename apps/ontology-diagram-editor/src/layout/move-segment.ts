// moveSegment (FR-12): drags one segment of a route perpendicular to itself. A middle segment just
// moves (its neighbours stretch); an end segment slides its end point along the box side, and gets
// a stub segment when the new position would leave that side. Orthogonal routes only: with straight
// lines a drag on a line selects it and changes no route (spec 0007, idea Q12).
import { isValidRoute, type Box, type Layout, type Point } from "../model/index.ts";
import { endsOf } from "./geometry.ts";
import { normaliseRoute } from "./route.ts";
import type { RouteRules } from "./rules.ts";

/** Length of the stub that leaves a box before the dragged end segment. */
export const STUB = 16;

type Axis = 0 | 1;

/** The end point of `points[0]` slides along its side of `box`, or a stub is inserted. */
function slideStart(points: Point[], box: Box, axis: Axis, target: number): Point[] {
  const p0 = points[0]!;
  const lo = axis === 0 ? box.x : box.y;
  const hi = axis === 0 ? box.x + box.w : box.y + box.h;
  if (target >= lo && target <= hi) {
    points[0] = axis === 0 ? [target, p0[1]] : [p0[0], target];
    return points;
  }
  const other: Axis = axis === 0 ? 1 : 0;
  const outward = Math.sign(points[1]![other] - p0[other]) || 1;
  const s1: Point = [...p0];
  s1[other] += outward * STUB;
  const s2: Point = [...s1];
  s2[axis] = target;
  return [p0, s1, s2, ...points.slice(1)];
}

/** The route with segment `index` moved by `delta`, before normalisation and validation. */
function draggedPoints(original: readonly Point[], index: number, delta: number, boxes: [Box, Box]): Point[] {
  const n = original.length;
  let points = original.map((p) => [p[0], p[1]] as Point);
  const axis: Axis = points[index]![1] === points[index + 1]![1] ? 1 : 0;
  const value = points[index]![axis] + delta;
  if (index > 0) points[index]![axis] = value;
  if (index + 1 < n - 1) points[index + 1]![axis] = value;
  if (index === 0) points = slideStart(points, boxes[0], axis, value);
  if (index + 1 === n - 1) points = slideStart(points.reverse(), boxes[1], axis, value).reverse();
  return points;
}

/** Drags segment `index` of edge `key` by `delta`; a no-op with straight lines. */
export function moveSegment(layout: Layout, key: string, index: number, delta: number, rules: Pick<RouteRules, "lineShape">): Layout {
  return rules.lineShape === "orthogonal" ? dragSegment(layout, key, index, delta) : layout;
}

function dragSegment(layout: Layout, key: string, index: number, delta: number): Layout {
  const route = layout.edges[key];
  const ends = endsOf(key);
  const source = ends && layout.nodes[ends.source];
  const target = ends && layout.nodes[ends.target];
  if (!route || !source || !target) return layout;
  if (!Number.isInteger(index) || index < 0 || index > route.points.length - 2) return layout;
  const points = normaliseRoute(draggedPoints(route.points, index, Math.round(delta), [source, target]));
  if (!isValidRoute(points, source, target, "orthogonal")) return layout;
  return { ...layout, edges: { ...layout.edges, [key]: { ...route, points } } };
}
