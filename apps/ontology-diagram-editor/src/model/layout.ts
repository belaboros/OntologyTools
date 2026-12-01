// The layout model (plan 0001, "Layout model"): node boxes, orthogonal edge routes and label
// offsets, keyed by IRI / edge key. Plain immutable data; every edit is a Layout -> Layout function.

export type Point = [number, number];

/** Top-left corner and size, integers. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Label centre = the point at half the route's length + (dx, dy). */
export interface LabelOffset {
  dx: number;
  dy: number;
}

export interface EdgeRoute {
  points: Point[];
  label?: LabelOffset;
}

export interface Layout {
  nodes: Record<string, Box>;
  edges: Record<string, EdgeRoute>;
  /** Sorted keys of the boxes in `nodes` that are frames (spec 0006, ADR-0007). Absent: none. */
  frames?: string[];
}

export const EMPTY_LAYOUT: Layout = { nodes: {}, edges: {} };

/** True if p lies on the perimeter of box (corners included). */
export function isOnBorder([x, y]: Point, box: Box): boolean {
  const right = box.x + box.w;
  const bottom = box.y + box.h;
  const inX = x >= box.x && x <= right;
  const inY = y >= box.y && y <= bottom;
  return (inX && (y === box.y || y === bottom)) || (inY && (x === box.x || x === right));
}

function isIntegerPoint([x, y]: Point): boolean {
  return Number.isInteger(x) && Number.isInteger(y);
}

/** Every consecutive pair shares x or y, and no segment has zero length. */
export function isOrthogonal(points: readonly Point[]): boolean {
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1]!;
    const [x1, y1] = points[i]!;
    const horizontal = y0 === y1 && x0 !== x1;
    const vertical = x0 === x1 && y0 !== y1;
    if (!horizontal && !vertical) return false;
  }
  return true;
}

/**
 * The route invariant: at least two integer points, orthogonal, no zero-length segment, the first
 * point on the source box border and the last on the target box border.
 */
export function isValidRoute(points: readonly Point[], source: Box, target: Box): boolean {
  if (points.length < 2 || !points.every(isIntegerPoint)) return false;
  if (!isOrthogonal(points)) return false;
  return isOnBorder(points[0]!, source) && isOnBorder(points[points.length - 1]!, target);
}
