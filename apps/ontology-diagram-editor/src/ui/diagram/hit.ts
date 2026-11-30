// Pure hit tests of the diagram view (spec 0002 FR-13, drawio-reference S5, S6, S44): which shapes a
// rubberband catches (full containment, or any overlap with Alt), which shapes lie under a point,
// and screen <-> world rectangles.
import type { Box, Point } from "../../model/index.ts";
import { toWorld, type Viewport } from "./viewport.ts";

export type CatchRule = "contain" | "intersect";

/** The rectangle spanned by two corner points, with a non-negative size. */
export function normRect([x1, y1]: Point, [x2, y2]: Point): Box {
  return { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) };
}

/** A rectangle in screen coordinates (relative to the SVG) as world coordinates. */
export function worldRect(vp: Viewport, r: Box): Box {
  const [x, y] = toWorld(vp, [r.x, r.y]);
  return { x, y, w: r.w / vp.scale, h: r.h / vp.scale };
}

const contains = (r: Box, b: Box) => b.x >= r.x && b.y >= r.y && b.x + b.w <= r.x + r.w && b.y + b.h <= r.y + r.h;
const intersects = (r: Box, b: Box) => b.x < r.x + r.w && b.x + b.w > r.x && b.y < r.y + r.h && b.y + b.h > r.y;

/** Keys of the boxes a rubberband rectangle catches (world coordinates). */
export function caught(boxes: Readonly<Record<string, Box>>, rect: Box, rule: CatchRule): string[] {
  const test = rule === "contain" ? contains : intersects;
  return Object.keys(boxes).filter((k) => test(rect, boxes[k]!));
}

/** Keys of the shapes under a world point, topmost (drawn last) first. */
export function shapesAt(boxes: Readonly<Record<string, Box>>, drawOrder: readonly string[], [px, py]: Point): string[] {
  const under = drawOrder.filter((k) => {
    const b = boxes[k];
    return b !== undefined && px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h;
  });
  return under.reverse();
}
