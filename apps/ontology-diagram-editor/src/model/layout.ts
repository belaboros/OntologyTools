// The layout model (plan 0001, "Layout model"): node boxes, edge routes (straight
// segments) and label offsets, keyed by IRI / edge key. Plain immutable data; every edit is
// a Layout -> Layout function.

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

/** How the corners of a right-angled route are drawn. */
export type Bends = "rounded" | "sharp";

export const BENDS: readonly Bends[] = ["rounded", "sharp"];

export interface EdgeRoute {
  points: Point[];
  label?: LabelOffset;
  /** Absent: both ends are automatic. */
  placed?: PlacedEnds;
  /** Only on a right-angled route from the router (spec 0030, ADR-1022): its corners are no bend points of the user. */
  bends?: Bends;
}

/** True if every line of a route is horizontal or vertical. */
export const isRightAngled = (points: readonly Point[]): boolean => points.every(([x, y], i) => i === 0 || x === points[i - 1]![0] || y === points[i - 1]![1]);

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

/** No two consecutive points are the same (every segment has a length). */
export function hasNoZeroSegment(points: readonly Point[]): boolean {
  for (let i = 1; i < points.length; i++) {
    if (points[i]![0] === points[i - 1]![0] && points[i]![1] === points[i - 1]![1]) return false;
  }
  return true;
}
