// Fitting a whole arrow to its shapes (spec 0023 FR-8, ADR-1019). A placed end is always exactly at its point on
// the drawn outline; the bends are kept and an automatic end is moved. If that gives no valid route, the arrow
// gets a new one between its fixed ends (detour.ts). Without a placed end it is fitted by fitRoute, as before.
import { hasNoZeroSegment, isOnBorder, isOrthogonal, SIDES, type Box, type EdgeEnd, type EdgeRoute, type Layout, type PlacedEnd, type Point } from "../model/index.ts";
import { detour, type FixedEnd } from "./detour.ts";
import { fitRoute, moveEndBy, slideEnd } from "./fit.ts";
import { endsOf, laneOf, leavesBox, leavesSide, samePoint } from "./geometry.ts";
import { endPoint, type Outline } from "./outline.ts";
import { normaliseRoute } from "./route.ts";
import type { RouteRules } from "./rules.ts";
import { borderToward, isInOrOn } from "./straight.ts";

/** What fitting a route needs besides the layout. A `FrameContext` is one too. */
export interface RouteContext {
  rules: RouteRules;
  /** The outline a shape is drawn with. */
  outlineOf: (key: string) => Outline;
}

/** One end of an arrow: its box, and where the user placed it. */
export interface End {
  box: Box;
  placed?: { end: PlacedEnd; point: Point; outline: Outline };
}

export type BothEnds = Record<EdgeEnd, End>;

function endAt(layout: Layout, key: string, end: PlacedEnd | undefined, ctx: RouteContext): End | undefined {
  const box = layout.nodes[key];
  if (!box) return undefined;
  if (!end) return { box };
  const outline = ctx.outlineOf(key);
  return { box, placed: { end, point: endPoint(end, box, outline), outline } };
}

/** Both ends of an arrow of the layout; undefined if one of its shapes has no box. */
export function bothEnds(layout: Layout, edgeKey: string, ctx: RouteContext): BothEnds | undefined {
  const keys = endsOf(edgeKey);
  const placed = layout.edges[edgeKey]?.placed;
  const source = keys && endAt(layout, keys.source, placed?.source, ctx);
  const target = keys && endAt(layout, keys.target, placed?.target, ctx);
  return source && target && { source, target };
}

/** True if an end is where it belongs; with orthogonal lines it also leaves its shape outward. */
function isEndSettled(point: Point, next: Point, { box, placed }: End, { lineShape }: RouteRules): boolean {
  if (placed ? !samePoint(point, placed.point) : !isOnBorder(point, box)) return false;
  if (lineShape === "straight") return true;
  return placed ? leavesSide(point, next, placed.end.side) : leavesBox(point, next, box);
}

function areSettled(points: readonly Point[], { source, target }: BothEnds, rules: RouteRules): boolean {
  const n = points.length;
  if (n < 2 || !(rules.lineShape === "orthogonal" ? isOrthogonal(points) : hasNoZeroSegment(points))) return false;
  return isEndSettled(points[0]!, points[1]!, source, rules) && isEndSettled(points[n - 1]!, points[n - 2]!, target, rules);
}

/** The route invariant for an arrow that may have placed ends: its route needs no fitting. A straight line may cross its own shapes. */
export function isSettled(layout: Layout, edgeKey: string, ctx: RouteContext): boolean {
  const ends = bothEnds(layout, edgeKey, ctx);
  const route = layout.edges[edgeKey];
  return route !== undefined && ends !== undefined && areSettled(route.points, ends, ctx.rules);
}

/** Where `end` can be: at its place, or for an automatic end in the middle of each side and straight opposite the other end. */
function fixedEnds({ box, placed }: End, other: End): FixedEnd[] {
  if (placed) return [{ box, side: placed.end.side, point: placed.point }];
  const { x, y, w, h } = box;
  const middle: Point = [x + Math.round(w / 2), y + Math.round(h / 2)];
  const places = other.placed && !samePoint(middle, other.placed.point) ? [middle, other.placed.point] : [middle];
  return places.flatMap(([px, py]) =>
    SIDES.flatMap((side): FixedEnd[] => {
      const point: Point = side === "top" || side === "bottom" ? [px, side === "top" ? y : y + h] : [side === "left" ? x : x + w, py];
      return isOnBorder(point, box) ? [{ box, side, point }] : [];
    }),
  );
}

const around = ({ source, target }: BothEnds, rules: RouteRules): Point[] => detour(fixedEnds(source, target), fixedEnds(target, source), rules.loopGap);

/** The end of a straight line whose next point is `next`; undefined for an automatic end if that point is in its box. */
function straightEnd({ box, placed }: End, next: Point | undefined): Point | undefined {
  if (placed) return placed.point;
  return next && !isInOrOn(next, box) ? borderToward(box, next) : undefined;
}

/** The straight line through the bends outside both boxes, or undefined if it would have no length or no way out. */
function throughBends(points: readonly Point[], { source, target }: BothEnds, isLoop: boolean): Point[] | undefined {
  const outside = points.slice(1, -1).filter((p) => !isInOrOn(p, source.box) && !isInOrOn(p, target.box));
  const bends = outside.filter((p, i) => i === 0 || !samePoint(p, outside[i - 1]!));
  if (isLoop && !bends.length) return undefined;
  const start = straightEnd(source, bends[0] ?? target.placed?.point);
  const end = straightEnd(target, bends.at(-1) ?? source.placed?.point);
  if (!start || !end) return undefined;
  const line = [start, ...bends, end].map(([x, y]): Point => [x, y]);
  return hasNoZeroSegment(line) ? line : undefined;
}

function fitStraight(points: readonly Point[], ends: BothEnds, isLoop: boolean, rules: RouteRules): Point[] {
  const kept = throughBends(points, ends, isLoop);
  if (kept) return kept;
  // A bend of the new route can be in one of the boxes too; without it, fitting again changes nothing.
  const route = around(ends, rules);
  return throughBends(route, ends, isLoop) ?? route;
}

/** The route with a placed end moved to its point; the bend next to it slides along. */
function withPlacedEnd(points: readonly Point[], which: EdgeEnd, { placed }: End): readonly Point[] {
  if (!placed || points.length < 2) return points;
  const at = which === "source" ? points[0]! : points[points.length - 1]!;
  if (samePoint(at, placed.point)) return points;
  return moveEndBy(points, which, placed.point[0] - at[0], placed.point[1] - at[1]);
}

function fitOrthogonal(old: readonly Point[], ends: BothEnds, rules: RouteRules): Point[] {
  const { source, target } = ends;
  const points = withPlacedEnd(withPlacedEnd(old, "source", source), "target", target);
  const n = points.length;
  if (n < 2) return around(ends, rules); // the moved ends met
  const start = source.placed?.point ?? slideEnd(points[0]!, points[1]!, source.box);
  const end = target.placed?.point ?? slideEnd(points[n - 1]!, points[n - 2]!, target.box);
  const route = start && end ? normaliseRoute([start, ...points.slice(1, -1), end]) : [];
  return areSettled(route, ends, rules) ? route : around(ends, rules);
}

/** The route of an arrow after its shapes may have changed: placed ends at their places, the rest fitted around them. */
export function fitEdge(layout: Layout, edgeKey: string, ctx: RouteContext): EdgeRoute {
  const route = layout.edges[edgeKey]!;
  const ends = bothEnds(layout, edgeKey, ctx);
  if (!ends) return route;
  const { source, target } = ends;
  if (!source.placed && !target.placed) return { ...route, points: fitRoute(route.points, source.box, target.box, laneOf(layout, edgeKey), ctx.rules) };
  const points = ctx.rules.lineShape === "straight" ? fitStraight(route.points, ends, source.box === target.box, ctx.rules) : fitOrthogonal(route.points, ends, ctx.rules);
  return { ...route, points };
}
