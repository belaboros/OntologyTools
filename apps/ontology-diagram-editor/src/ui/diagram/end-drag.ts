// Where a dragged end of an arrow goes (spec 0023 FR-1, FR-3): to the point of its own shape's outline nearest to
// the pointer, and from there to the middle or a quarter point of that side if one is near. Pure.
import { nearestEnd, type Outline } from "../../layout/index.ts";
import type { Box, PlacedEnd, Point } from "../../model/index.ts";

/** Screen pixels along the side within which an end snaps (FR-3). */
export const END_SNAP = 6;
const SNAP_POINTS = [0.25, 0.5, 0.75];

export interface EndDrag {
  /** The pointer in world coordinates. */
  pointer: Point;
  box: Box;
  outline: Outline;
  scale: number;
  /** Alt is held: no snapping. */
  alt: boolean;
}

export function draggedEnd({ pointer, box, outline, scale, alt }: EndDrag): PlacedEnd {
  const end = nearestEnd(pointer, box, outline);
  if (alt) return end;
  const length = end.side === "top" || end.side === "bottom" ? box.w : box.h;
  const distance = (at: number) => Math.abs(end.at - at) * length * scale;
  const nearest = SNAP_POINTS.reduce((a, b) => (distance(b) < distance(a) ? b : a));
  return distance(nearest) <= END_SNAP ? { side: end.side, at: nearest } : end;
}
