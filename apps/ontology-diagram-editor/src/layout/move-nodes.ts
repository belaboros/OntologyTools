// moveNodes (spec 0002 FR-16, FR-23; spec 0001 FR-11): moves a set of boxes by one offset. Edges
// with both ends in the set are translated unchanged (label offsets are relative to the route, so
// labels move with them). Edges with one end in the set keep that end attached: orthogonal, the end
// point moves with the box and the bend next to it slides along; straight, the bends stay and the
// ends are refitted (spec 0007, ADR-1011). If that gives no clean route, fitRoute re-routes the
// edge. Every other edge and box stays as it is.
import type { Box, EdgeRoute, Layout, Point } from "../model/index.ts";
import type { FrameContext } from "./frame-context.ts";
import { growFrames, withDescendants } from "./frames.ts";
import { fitRoute } from "./fit.ts";
import { endsOf, laneOf } from "./geometry.ts";
import { normaliseRoute } from "./route.ts";
import type { RouteRules } from "./rules.ts";

const shift = ([x, y]: Point, dx: number, dy: number): Point => [x + dx, y + dy];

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
  points[0] = shift(p0, dx, dy);
  points[1] = horizontalFirst ? [p1[0], p1[1] + dy] : [p1[0] + dx, p1[1]];
  return points;
}

function adjustRoute(route: EdgeRoute, end: "source" | "target", dx: number, dy: number): Point[] {
  const points = withMiddleBends(route.points);
  if (end === "source") return normaliseRoute(moveFirstEnd(points, dx, dy));
  return normaliseRoute(moveFirstEnd(points.reverse(), dx, dy).reverse());
}

interface Move {
  moved: ReadonlySet<string>;
  dx: number;
  dy: number;
  /** The node boxes after the move. */
  nodes: Layout["nodes"];
  rules: RouteRules;
}

/** The route of an edge with exactly one end in the moved set. */
function rerouted(layout: Layout, key: string, end: "source" | "target", move: Move): EdgeRoute {
  const route = layout.edges[key]!;
  const ends = endsOf(key)!;
  const source = move.nodes[ends.source];
  const target = move.nodes[ends.target];
  if (!source || !target) return route;
  const points = move.rules.lineShape === "orthogonal" ? adjustRoute(route, end, move.dx, move.dy) : route.points;
  return { ...route, points: fitRoute(points, source, target, laneOf(layout, key), move.rules) };
}

function movedEdge(layout: Layout, key: string, move: Move): EdgeRoute {
  const route = layout.edges[key]!;
  const ends = endsOf(key);
  if (!ends) return route;
  const sourceMoved = move.moved.has(ends.source);
  const targetMoved = move.moved.has(ends.target);
  if (sourceMoved && targetMoved) return { ...route, points: route.points.map((p) => shift(p, move.dx, move.dy)) };
  if (sourceMoved) return rerouted(layout, key, "source", move);
  if (targetMoved) return rerouted(layout, key, "target", move);
  return route;
}

/** What a move needs besides the layout: the guide's route rules, and the frames if there are any. */
export interface MoveContext {
  rules: RouteRules;
  frames?: FrameContext;
}

/**
 * Moves boxes by (dx, dy). With a frame context (spec 0006 FR-9) a moved frame takes its members and
 * nested frames along, and the frames around a moved box grow so it stays inside. A bar moves its grid.
 */
export function moveNodes(layout: Layout, keys: readonly string[], dx: number, dy: number, { rules, frames }: MoveContext): Layout {
  if (!frames) return moveBoxes(layout, keys, dx, dy, rules);
  const all = withDescendants(frames, keys);
  const moved = moveBoxes(layout, all, dx, dy, rules);
  return moved === layout ? layout : growFrames(moved, frames, all);
}

function moveBoxes(layout: Layout, keys: readonly string[], dx: number, dy: number, rules: RouteRules): Layout {
  const moved = new Set(keys.filter((k) => layout.nodes[k]));
  const [rx, ry] = [Math.round(dx), Math.round(dy)];
  if (!moved.size || (rx === 0 && ry === 0)) return layout;
  const nodes = { ...layout.nodes };
  for (const key of moved) {
    const box: Box = nodes[key]!;
    nodes[key] = { ...box, x: box.x + rx, y: box.y + ry };
  }
  const move: Move = { moved, dx: rx, dy: ry, nodes, rules };
  const edges: Layout["edges"] = {};
  for (const key of Object.keys(layout.edges)) edges[key] = movedEdge(layout, key, move);
  return { ...layout, nodes, edges };
}
