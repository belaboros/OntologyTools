// The drawn outline of a shape (spec 0023 FR-4, ADR-1019): from a placed end to its point and from any point to
// the nearest placed end. An outline is the box with round corners as SVG draws them. An end is measured on the
// box; beside a round corner its point is moved towards the centre of the arc until it is on the arc.
import { cornerRadius, type OutlineSpec } from "../guide/index.ts";
import { frameOf, SIDES, type Box, type FrameTree, type PlacedEnd, type Point, type Side, type VisibleGraph } from "../model/index.ts";
import type { LayoutRules } from "./rules.ts";

export interface Outline {
  spec: OutlineSpec;
  /** Drawn turned by 90°: the heading of a grid's rows. */
  turned?: true;
}

const NO_OUTLINE: Outline = { spec: { kind: "rect", cornerRadius: 0 } };

/** The outlines of the bars and headings of all grids. */
function arrangedOutlines({ frames }: FrameTree, headingOf: (key: string) => Outline, { outlines }: LayoutRules): Map<string, Outline> {
  const arranged = new Map<string, Outline>();
  for (const { grid } of frames) {
    for (const key of grid?.columns ?? []) arranged.set(key, { spec: outlines.column });
    for (const key of grid?.rows ?? []) arranged.set(key, { spec: outlines.row });
    if (grid?.classShapes) arranged.set(grid.rowClass, { ...headingOf(grid.rowClass), turned: true });
  }
  return arranged;
}

/** The outline each shape of a visible graph is drawn with. */
export function outlinesOf(graph: Pick<VisibleGraph, "nodes" | "frames">, rules: LayoutRules): (key: string) => Outline {
  const plain = new Map(graph.nodes.map((n): [string, Outline] => [n.key, { spec: rules.outlines[n.kind] }]));
  const plainOf = (key: string) => plain.get(key) ?? NO_OUTLINE;
  const arranged = arrangedOutlines(graph.frames, plainOf, rules);
  return (key) => arranged.get(key) ?? (frameOf(graph.frames, key) ? { spec: rules.outlines.frame } : plainOf(key));
}

type Vec = [number, number];

/** Size of a box and the radii of its corners, seen from its top-left corner. */
interface Rounded {
  w: number;
  h: number;
  rx: number;
  ry: number;
}

function rounded({ w, h }: Box, { spec, turned }: Outline): Rounded {
  const r = cornerRadius(spec, { h: turned ? w : h }) ?? 0;
  return { w, h, rx: Math.min(r, w / 2), ry: Math.min(r, h / 2) };
}

const isHorizontal = (side: Side) => side === "top" || side === "bottom";

/** The centre of the arc whose corner `p` (on the border of the box) lies beside, if any. */
function arcCentre([x, y]: Vec, { w, h, rx, ry }: Rounded): Vec | undefined {
  const fromX = Math.min(x, w - x);
  const fromY = Math.min(y, h - y);
  if (fromX >= rx || fromY >= ry) return undefined;
  return [x < w / 2 ? rx : w - rx, y < h / 2 ? ry : h - ry];
}

/** The point of a placed end: on the drawn outline, rounded to whole units. It moves with its box exactly. */
export function endPoint({ side, at }: PlacedEnd, box: Box, outline: Outline): Point {
  const shape = rounded(box, outline);
  const { w, h, rx, ry } = shape;
  let p: Vec = isHorizontal(side) ? [at * w, side === "top" ? 0 : h] : [side === "left" ? 0 : w, at * h];
  const c = arcCentre(p, shape);
  if (c) {
    const [dx, dy] = [p[0] - c[0], p[1] - c[1]];
    const scale = 1 / Math.hypot(dx / rx, dy / ry);
    p = [c[0] + dx * scale, c[1] + dy * scale];
  }
  return [box.x + Math.round(p[0]), box.y + Math.round(p[1])];
}

const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value));

/** How far along a side of that length, as a placed end stores it. */
const fraction = (along: number, length: number) => (length > 0 ? clamp(Math.round((along / length) * 10000) / 10000, 0, 1) : 0.5);

/** The end on `side` whose point has the coordinate `value` along that side; undefined beyond the part of the outline that belongs to the side. */
export function endAlong(side: Side, value: number, box: Box, outline: Outline): PlacedEnd | undefined {
  const axis = isHorizontal(side) ? 0 : 1;
  if (value < endPoint({ side, at: 0 }, box, outline)[axis] || value > endPoint({ side, at: 1 }, box, outline)[axis]) return undefined;
  const { w, h, rx, ry } = rounded(box, outline);
  const [from, length, r] = axis === 0 ? [value - box.x, w, rx] : [value - box.y, h, ry];
  const centre = clamp(from, r, length - r);
  if (centre === from) return { side, at: fraction(from, length) };
  const u = (from - centre) / r;
  return { side, at: fraction(centre + r * clamp(u / Math.sqrt(1 - u * u), -1, 1), length) };
}

interface Candidate {
  end: { side: Side; along: number };
  distance: number;
}

/** The nearest point of the straight part of a side. */
function onSide([x, y]: Vec, side: Side, { w, h, rx, ry }: Rounded): Candidate {
  if (isHorizontal(side)) {
    const along = clamp(x, rx, w - rx);
    return { end: { side, along }, distance: Math.hypot(x - along, y - (side === "top" ? 0 : h)) };
  }
  const along = clamp(y, ry, h - ry);
  return { end: { side, along }, distance: Math.hypot(x - (side === "left" ? 0 : w), y - along) };
}

/** The angle (0 to 90°) of the point of a quarter ellipse that is nearest to (x, y), both seen from its centre. */
function nearestAngle(x: number, y: number, rx: number, ry: number): number {
  const distance = (angle: number) => Math.hypot(rx * Math.cos(angle) - x, ry * Math.sin(angle) - y);
  const steps = 16;
  const step = Math.PI / 2 / steps;
  let best = 0;
  for (let i = 1; i <= steps; i++) if (distance(i * step) < distance(best * step)) best = i;
  let [lo, hi] = [Math.max(0, best - 1) * step, Math.min(steps, best + 1) * step];
  for (let i = 0; i < 40; i++) {
    const [a, b] = [lo + (hi - lo) / 3, hi - (hi - lo) / 3];
    if (distance(a) <= distance(b)) hi = b;
    else lo = a;
  }
  return (lo + hi) / 2;
}

/** The nearest point of the arc between the sides `across` and `down`, as the place on the box it belongs to. */
function onArc([x, y]: Vec, across: "top" | "bottom", down: "left" | "right", { w, h, rx, ry }: Rounded): Candidate {
  const [cx, cy] = [down === "left" ? rx : w - rx, across === "top" ? ry : h - ry];
  const [sx, sy] = [down === "left" ? -1 : 1, across === "top" ? -1 : 1];
  const angle = nearestAngle((x - cx) * sx, (y - cy) * sy, rx, ry);
  const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
  const distance = Math.hypot(cx + sx * rx * ux - x, cy + sy * ry * uy - y);
  // Away from the centre of the arc to the box; on the diagonal both sides are equally near.
  const earlier = SIDES.indexOf(across) < SIDES.indexOf(down);
  const toAcross = Math.abs(uy - ux) < 1e-6 ? earlier : uy > ux;
  const end = toAcross ? { side: across, along: cx + sx * rx * Math.min(1, ux / uy) } : { side: down, along: cy + sy * ry * Math.min(1, uy / ux) };
  return { end, distance };
}

/** The placed end whose point is nearest to `p`, from inside or outside the shape. Equal distances: in the order of `SIDES`. */
export function nearestEnd(p: Point, box: Box, outline: Outline): PlacedEnd {
  const shape = rounded(box, outline);
  const from: Vec = [p[0] - box.x, p[1] - box.y];
  const candidates = SIDES.map((side) => onSide(from, side, shape));
  if (shape.rx > 0 && shape.ry > 0) {
    for (const across of ["top", "bottom"] as const) for (const down of ["right", "left"] as const) candidates.push(onArc(from, across, down, shape));
  }
  const best = candidates.reduce((a, b) => (b.distance < a.distance - 1e-6 ? b : a));
  const { side, along } = best.end;
  return { side, at: fraction(along, isHorizontal(side) ? box.w : box.h) };
}
