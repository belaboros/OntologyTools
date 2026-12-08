// The layout model (plan 0001, "Layout model"): node boxes, edge routes (straight or orthogonal,
// spec 0007 FR-6) and label offsets, keyed by IRI / edge key. Plain immutable data; every edit is
// a Layout -> Layout function.

export type Point = [number, number];

/** How edges are drawn (spec 0007 FR-6, ADR-1011): one straight segment per pair of points, or orthogonal. */
export type LineShape = "straight" | "orthogonal";

export const LINE_SHAPES: readonly LineShape[] = ["straight", "orthogonal"];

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

export type Side = "top" | "right" | "bottom" | "left";

/** In the order that decides between equally near sides. */
export const SIDES: readonly Side[] = ["top", "right", "bottom", "left"];

/** An end the user placed (spec 0023, ADR-1019): how far along a side of the shape's box, 0 to 1 from the left or the top, 4 decimals. */
export interface PlacedEnd {
  side: Side;
  at: number;
}

export type EdgeEnd = "source" | "target";

/** The placed ends of an arrow, at least one; the other end is automatic. */
export type PlacedEnds = Partial<Record<EdgeEnd, PlacedEnd>>;

export interface EdgeRoute {
  points: Point[];
  label?: LabelOffset;
  /** Absent: both ends are automatic. */
  placed?: PlacedEnds;
}

export interface Layout {
  nodes: Record<string, Box>;
  edges: Record<string, EdgeRoute>;
  /** Sorted keys of the boxes in `nodes` that are frames (spec 0006, ADR-1007). Absent: none. */
  frames?: string[];
  /** Grid -> what is arranged in it, sorted: its bars and headings (spec 0021, spec 0022; ADR-1016). The boxes of both are in `nodes`. Absent: none. */
  grids?: Record<string, string[]>;
}

/** `bar`: arranged in a grid, as a column, a row or a heading (ADR-1017). */
export type BoxKind = "shape" | "frame" | "grid" | "bar";

/** What each box in `nodes` is. */
export function boxKinds(layout: Layout): Map<string, BoxKind> {
  const kinds = new Map<string, BoxKind>(Object.keys(layout.nodes).map((key) => [key, "shape"]));
  for (const key of layout.frames ?? []) kinds.set(key, "frame");
  for (const [grid, bars] of Object.entries(layout.grids ?? {})) {
    kinds.set(grid, "grid");
    for (const bar of bars) kinds.set(bar, "bar");
  }
  return kinds;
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

/** No two consecutive points are the same (every segment has a length). */
export function hasNoZeroSegment(points: readonly Point[]): boolean {
  for (let i = 1; i < points.length; i++) {
    if (points[i]![0] === points[i - 1]![0] && points[i]![1] === points[i - 1]![1]) return false;
  }
  return true;
}

/**
 * The route invariant (ADR-1011): at least two integer points, no zero-length segment, the first
 * point on the source box border and the last on the target box border; with `orthogonal` every
 * segment is also horizontal or vertical, with `straight` segments may be diagonal.
 */
export function isValidRoute(points: readonly Point[], source: Box, target: Box, shape: LineShape): boolean {
  if (points.length < 2 || !points.every(isIntegerPoint)) return false;
  if (!(shape === "orthogonal" ? isOrthogonal(points) : hasNoZeroSegment(points))) return false;
  return isOnBorder(points[0]!, source) && isOnBorder(points[points.length - 1]!, target);
}
