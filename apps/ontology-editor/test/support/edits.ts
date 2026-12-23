// Edits and checks of layouts for tests: what a user does in the diagram, without a diagram, and the route invariant.
import { moveNodes, routeEdges, type FrameContext, type LayoutRules, type RouteContext } from "../../src/layout/index.ts";
import { EMPTY_FRAME_TREE, hasNoZeroSegment, parseEdgeKey, type Box, type Layout, type Point } from "../../src/model/index.ts";

/** What moving and routing need, for tests without frames and round corners. */
export const plainContext = (rules: LayoutRules): FrameContext => ({ rules, outlineOf: () => ({ kind: "rect", radius: 0 }), tree: EMPTY_FRAME_TREE, labelWidth: () => 0, gridNames: new Map() });

export const moveNode = (layout: Layout, key: string, dx: number, dy: number, ctx: FrameContext): Layout => moveNodes(layout, [key], dx, dy, ctx);

export function moveLabel(layout: Layout, key: string, dx: number, dy: number): Layout {
  const route = layout.edges[key]!;
  return { ...layout, edges: { ...layout.edges, [key]: { ...route, label: { dx: (route.label?.dx ?? 0) + dx, dy: (route.label?.dy ?? 0) + dy } } } };
}

/** The route of the only arrow between two boxes. */
export function routeBetween(source: Box, target: Box, ctx: RouteContext): Point[] {
  const key = "property s p t";
  return routeEdges({ nodes: { s: source, t: target }, edges: { [key]: { points: [] } } }, [key], ctx).edges[key]!.points;
}

/** True if a point is on the border of a box, or beside a corner as the end at a round one, up to 1.5 units off. */
function isAtBox([x, y]: Point, box: Box): boolean {
  const [left, right, top, bottom] = [x - box.x, box.x + box.w - x, y - box.y, box.y + box.h - y];
  const [across, down] = [Math.min(left, right), Math.min(top, bottom)];
  if (across < -1.5 || down < -1.5) return false;
  const round = Math.min(box.w, box.h) / 2;
  return Math.min(across, down) <= 1.5 || (across < round && down < round && Math.min(across, down) <= 0.3 * round);
}

/** The route invariant for any outline: at least two whole points, no segment without a length, both ends at their boxes. */
export function isValidRoute(points: readonly Point[], source: Box, target: Box): boolean {
  if (points.length < 2 || !points.flat().every(Number.isInteger) || !hasNoZeroSegment(points)) return false;
  return isAtBox(points[0]!, source) && isAtBox(points.at(-1)!, target);
}

/** Keys of the edges whose route breaks the invariant. */
export function invalidRoutes(layout: Layout): string[] {
  return Object.entries(layout.edges)
    .filter(([key, route]) => {
      const parts = parseEdgeKey(key);
      const [source, target] = [layout.nodes[parts?.subject ?? ""], layout.nodes[parts?.object ?? ""]];
      return !source || !target || !isValidRoute(route.points, source, target);
    })
    .map(([key]) => key);
}
