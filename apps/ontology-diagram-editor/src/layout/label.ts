// Edge labels (FR-13): a label's centre is the point at half the route's length plus its offset,
// so it moves with its edge.
import type { EdgeRoute, Layout, Point } from "../model/index.ts";

const segmentLength = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Euclidean length of a route (spec 0007: straight segments may be diagonal). */
export function routeLength(points: readonly Point[]): number {
  let length = 0;
  for (let i = 1; i < points.length; i++) length += segmentLength(points[i - 1]!, points[i]!);
  return length;
}

/** The point at half the route's length (rounded to integers). */
export function labelAnchor(points: readonly Point[]): Point {
  let remaining = routeLength(points) / 2;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1]!;
    const [x1, y1] = points[i]!;
    const length = segmentLength([x0, y0], [x1, y1]);
    if (remaining <= length && length > 0) {
      const t = remaining / length;
      return [Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t)];
    }
    remaining -= length;
  }
  const last = points[points.length - 1];
  return last ? [last[0], last[1]] : [0, 0];
}

export function labelPosition(route: EdgeRoute): Point {
  const [x, y] = labelAnchor(route.points);
  return [x + (route.label?.dx ?? 0), y + (route.label?.dy ?? 0)];
}

export function moveLabel(layout: Layout, key: string, dx: number, dy: number): Layout {
  const route = layout.edges[key];
  if (!route) return layout;
  const label = { dx: (route.label?.dx ?? 0) + Math.round(dx), dy: (route.label?.dy ?? 0) + Math.round(dy) };
  return { ...layout, edges: { ...layout.edges, [key]: { ...route, label } } };
}
