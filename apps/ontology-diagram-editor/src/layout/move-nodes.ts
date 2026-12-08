// moveNodes (spec 0002 FR-16, FR-23; spec 0001 FR-11): moves a set of boxes by one offset. Edges
// with both ends in the set are translated unchanged (label offsets are relative to the route, so
// labels move with them). Edges with one end in the set keep that end attached: orthogonal, the end
// point moves with the box and the bend next to it slides along; straight, the bends stay and the
// ends are refitted (spec 0007, ADR-1011). A placed end keeps its place on its shape (spec 0023). If that
// gives no valid route, fitEdge re-routes the edge. Every other edge and box stays as it is.
import type { Box, EdgeEnd, EdgeRoute, Layout, Point } from "../model/index.ts";
import type { FrameContext } from "./frame-context.ts";
import { growFrames, withDescendants } from "./frames.ts";
import { moveEndBy } from "./fit.ts";
import { fitEdge, type RouteContext } from "./fit-edge.ts";
import { endsOf } from "./geometry.ts";

const shift = ([x, y]: Point, dx: number, dy: number): Point => [x + dx, y + dy];

interface Move {
  moved: ReadonlySet<string>;
  dx: number;
  dy: number;
  /** The node boxes after the move. */
  nodes: Layout["nodes"];
  ctx: RouteContext;
}

/** The route of an edge with exactly one end in the moved set. */
function rerouted(layout: Layout, key: string, end: EdgeEnd, move: Move): EdgeRoute {
  const route = layout.edges[key]!;
  const points = move.ctx.rules.lineShape === "orthogonal" ? moveEndBy(route.points, end, move.dx, move.dy) : route.points;
  return fitEdge({ ...layout, nodes: move.nodes, edges: { ...layout.edges, [key]: { ...route, points } } }, key, move.ctx);
}

function movedEdge(layout: Layout, key: string, move: Move): EdgeRoute {
  const route = layout.edges[key]!;
  const ends = endsOf(key);
  if (!ends || !move.nodes[ends.source] || !move.nodes[ends.target]) return route;
  const sourceMoved = move.moved.has(ends.source);
  const targetMoved = move.moved.has(ends.target);
  if (sourceMoved && targetMoved) return { ...route, points: route.points.map((p) => shift(p, move.dx, move.dy)) };
  if (sourceMoved) return rerouted(layout, key, "source", move);
  if (targetMoved) return rerouted(layout, key, "target", move);
  return route;
}

/** What a move needs besides the layout: how to fit routes, or the frames too. */
export type MoveContext = RouteContext | { frames: FrameContext };

/**
 * Moves boxes by (dx, dy). With a frame context (spec 0006 FR-9) a moved frame takes its members and
 * nested frames along, and the frames around a moved box grow so it stays inside. A bar moves its grid.
 */
export function moveNodes(layout: Layout, keys: readonly string[], dx: number, dy: number, context: MoveContext): Layout {
  if (!("frames" in context)) return moveBoxes(layout, keys, dx, dy, context);
  const { frames } = context;
  const all = withDescendants(frames, keys);
  const moved = moveBoxes(layout, all, dx, dy, frames);
  return moved === layout ? layout : growFrames(moved, frames, all);
}

function moveBoxes(layout: Layout, keys: readonly string[], dx: number, dy: number, ctx: RouteContext): Layout {
  const moved = new Set(keys.filter((k) => layout.nodes[k]));
  const [rx, ry] = [Math.round(dx), Math.round(dy)];
  if (!moved.size || (rx === 0 && ry === 0)) return layout;
  const nodes = { ...layout.nodes };
  for (const key of moved) {
    const box: Box = nodes[key]!;
    nodes[key] = { ...box, x: box.x + rx, y: box.y + ry };
  }
  const move: Move = { moved, dx: rx, dy: ry, nodes, ctx };
  const edges: Layout["edges"] = {};
  for (const key of Object.keys(layout.edges)) edges[key] = movedEdge(layout, key, move);
  return { ...layout, nodes, edges };
}
