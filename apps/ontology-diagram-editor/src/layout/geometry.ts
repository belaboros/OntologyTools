// Small geometric helpers shared by the layout edits.
import { isValidRoute, parseEdgeKey, type Box, type Layout, type LineShape, type Point, type Side } from "../model/index.ts";

export interface Ends {
  source: string;
  target: string;
}

/** Source and target node keys of an edge, from its key. */
export function endsOf(edgeKey: string): Ends | undefined {
  const parts = parseEdgeKey(edgeKey);
  return parts ? { source: parts.subject, target: parts.object } : undefined;
}

export const samePoint = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1];

/** The sides of `box` that the point is on; two at a corner. */
export function sidesOf([x, y]: Point, box: Box): Side[] {
  const sides: Side[] = [];
  if (y === box.y) sides.push("top");
  if (y === box.y + box.h) sides.push("bottom");
  if (x === box.x) sides.push("left");
  if (x === box.x + box.w) sides.push("right");
  return sides;
}

/** True if the segment from `end` to `next` points away from a shape with `end` on that side. */
export function leavesSide(end: Point, next: Point, side: Side): boolean {
  const [dx, dy] = [next[0] - end[0], next[1] - end[1]];
  return (side === "top" && dy < 0) || (side === "bottom" && dy > 0) || (side === "left" && dx < 0) || (side === "right" && dx > 0);
}

/** True if the segment from `end` (on the border of `box`) to `next` points away from the box. */
export function leavesBox(end: Point, next: Point, box: Box): boolean {
  return sidesOf(end, box).some((side) => leavesSide(end, next, side));
}

/** The route invariant for the line shape plus: both end segments leave their box outward. */
export function isCleanRoute(points: readonly Point[], source: Box, target: Box, shape: LineShape): boolean {
  if (!isValidRoute(points, source, target, shape)) return false;
  const n = points.length;
  return leavesBox(points[0]!, points[1]!, source) && leavesBox(points[n - 1]!, points[n - 2]!, target);
}

/** Keys of the edges attached to a node. */
export function attachedEdges(layout: Layout, nodeKey: string): string[] {
  return Object.keys(layout.edges).filter((key) => {
    const ends = endsOf(key);
    return ends !== undefined && (ends.source === nodeKey || ends.target === nodeKey);
  });
}

/** Number of edges with the same two ends that come before `edgeKey` in key order (for lanes). */
export function laneOf(layout: Layout, edgeKey: string): number {
  const ends = endsOf(edgeKey);
  if (!ends) return 0;
  const same = Object.keys(layout.edges)
    .filter((key) => {
      const other = endsOf(key);
      return other !== undefined && ((other.source === ends.source && other.target === ends.target) || (other.source === ends.target && other.target === ends.source));
    })
    .sort();
  return Math.max(0, same.indexOf(edgeKey));
}
