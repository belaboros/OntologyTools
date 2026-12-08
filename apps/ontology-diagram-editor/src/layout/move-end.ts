// The edits of an arrow's connection points (spec 0023 FR-1, FR-5 to FR-7, FR-9): placing one end on the outline
// of its shape, and making both ends automatic again. The shapes an arrow connects never change.
import type { EdgeEnd, EdgeRoute, Layout, PlacedEnd, Point } from "../model/index.ts";
import { detour, type FixedEnd } from "./detour.ts";
import { bothEnds, isSettled, type BothEnds, type End, type RouteContext } from "./fit-edge.ts";
import { fitRoute } from "./fit.ts";
import { laneOf, leavesSide, samePoint, sidesOf } from "./geometry.ts";
import { routeBetween } from "./route.ts";
import type { RouteRules } from "./rules.ts";

const withRoute = (layout: Layout, key: string, route: EdgeRoute): Layout => ({ ...layout, edges: { ...layout.edges, [key]: route } });

/** The end as it is: at its point, with the side its line leaves from. */
function keptEnd(point: Point, next: Point, { box, placed }: End): FixedEnd {
  if (placed) return { box, point: placed.point, side: placed.end.side };
  const sides = sidesOf(point, box);
  return { box, point, side: sides.find((side) => leavesSide(point, next, side)) ?? sides[0]! };
}

/** A new orthogonal route between the ends; `ends` has the moved one at its new place, whatever `old` says. */
function reroute(old: readonly Point[], ends: BothEnds, loopGap: number): Point[] {
  const n = old.length;
  const source = keptEnd(old[0]!, old[1]!, ends.source);
  const target = keptEnd(old[n - 1]!, old[n - 2]!, ends.target);
  return detour([source], [target], loopGap);
}

/** The route of `old` with one end at its new place in `ends`; undefined if that is where the other end is. */
function movedPoints(old: readonly Point[], which: EdgeEnd, ends: BothEnds, rules: RouteRules): Point[] | undefined {
  const point = ends[which].placed!.point;
  const last = old.length - 1;
  const [index, other] = which === "source" ? [0, last] : [last, 0];
  if (samePoint(point, old[other]!)) return undefined;
  return rules.lineShape === "straight" ? old.map((p, i) => (i === index ? point : p)) : reroute(old, ends, rules.loopGap);
}

/**
 * Places one end of an arrow; the other end does not move. Straight: nothing else changes. Orthogonal: the arrow
 * gets a new route. Returns the same layout if the arrow would have no length there.
 */
export function moveEnd(layout: Layout, edgeKey: string, which: EdgeEnd, to: PlacedEnd, ctx: RouteContext): Layout {
  const route = layout.edges[edgeKey];
  if (!route || route.points.length < 2) return layout;
  const moved: EdgeRoute = { ...route, placed: { ...route.placed, [which]: to } };
  const ends = bothEnds(withRoute(layout, edgeKey, moved), edgeKey, ctx);
  const points = ends && movedPoints(route.points, which, ends, ctx.rules);
  if (!points) return layout;
  const after = withRoute(layout, edgeKey, { ...moved, points });
  return isSettled(after, edgeKey, ctx) ? after : layout;
}

/** Makes both ends automatic and chooses them at once. A straight arrow keeps its bends, an orthogonal one gets a new route. */
export function resetEnds(layout: Layout, edgeKey: string, ctx: RouteContext): Layout {
  const route = layout.edges[edgeKey];
  const ends = bothEnds(layout, edgeKey, ctx);
  if (!route?.placed || !ends) return layout;
  const { placed: _, ...automatic } = route;
  const [source, target, lane] = [ends.source.box, ends.target.box, laneOf(layout, edgeKey)];
  const points = ctx.rules.lineShape === "straight" ? fitRoute(route.points, source, target, lane, ctx.rules) : routeBetween(source, target, lane, ctx.rules);
  return withRoute(layout, edgeKey, { ...automatic, points });
}
