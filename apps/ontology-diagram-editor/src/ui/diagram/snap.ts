// Grid snapping and alignment guides while shapes are dragged (spec 0002 FR-24; drawio-reference
// "Values copied", S18 - S22). Pure: given the drawn boxes, the moving keys and the raw offset, it
// returns the snapped offset and the guide lines to show. Only boxes passed in count, and the
// caller passes only drawn (visible) shapes, so a hidden shape never gives a guide.
//   - The bounds of the moving shapes snap their top-left to the grid (the design guide's
//     spacing.grid, spec 0007 FR-7).
//   - A guide (edge to edge, centre to centre, or equal spacing between two shapes, which is
//     preferred) within the tolerance overrides the grid on its axis.
//   - Shift locks the move to its main axis, without guides; Alt turns snapping and guides off.
import type { Box } from "../../model/index.ts";
import type { Mods } from "./selection.ts";

const MIN_TOLERANCE_PX = 2;

/** A guide line in world coordinates. */
export interface Guide {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface SnapInput {
  boxes: Readonly<Record<string, Box>>;
  moving: readonly string[];
  dx: number;
  dy: number;
  mods: Mods;
  /** Zoom; the tolerance is never below 2 screen pixels. */
  scale: number;
  /** Grid step in world units; the guide tolerance is half of it. */
  grid: number;
}

export interface Snapped {
  dx: number;
  dy: number;
  guides: Guide[];
}

type Axis = "x" | "y";

/** A box seen along one axis: start and size on that axis, and on the other ("cross") axis. */
interface Span {
  s: number;
  size: number;
  cs: number;
  csize: number;
}

const span = (b: Box, axis: Axis): Span => (axis === "x" ? { s: b.x, size: b.w, cs: b.y, csize: b.h } : { s: b.y, size: b.h, cs: b.x, csize: b.w });

/** An alignment guide across `axis` at position `at`, spanning `from`..`to` on the other axis. */
function line(axis: Axis, at: number, from: number, to: number): Guide {
  return axis === "x" ? { x1: at, y1: from, x2: at, y2: to } : { x1: from, y1: at, x2: to, y2: at };
}

function gap(axis: Axis, crossAt: number, from: number, to: number): Guide {
  return axis === "x" ? { x1: from, y1: crossAt, x2: to, y2: crossAt } : { x1: crossAt, y1: from, x2: crossAt, y2: to };
}

function union(boxes: Box[]): Box | undefined {
  if (!boxes.length) return undefined;
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return { x, y, w: Math.max(...boxes.map((b) => b.x + b.w)) - x, h: Math.max(...boxes.map((b) => b.y + b.h)) - y };
}

const overlaps = (a: Span, b: Span) => a.cs < b.cs + b.csize && b.cs < a.cs + a.csize;

interface AxisCase {
  axis: Axis;
  /** The moving bounds after the raw move. */
  moved: Span;
  others: Span[];
  tolerance: number;
  grid: number;
}

/** The position between two shapes with equal gaps on both sides (preferred guide, S22). */
function equalSpacing(c: AxisCase): { pos: number; guides: Guide[] } | undefined {
  const { moved, others, tolerance, axis } = c;
  let best: { pos: number; guides: Guide[]; diff: number } | undefined;
  const rowmates = others.filter((o) => overlaps(o, moved));
  for (const l of rowmates) {
    for (const r of rowmates) {
      const pos = Math.round((l.s + l.size + r.s - moved.size) / 2);
      const diff = Math.abs(pos - moved.s);
      if (l.s + l.size >= r.s || pos <= l.s + l.size || diff > tolerance || (best && diff >= best.diff)) continue;
      const at = moved.cs + moved.csize / 2;
      best = { pos, diff, guides: [gap(axis, at, l.s + l.size, pos), gap(axis, at, pos + moved.size, r.s)] };
    }
  }
  return best;
}

/** The nearest edge-to-edge or centre-to-centre alignment within the tolerance (S21). */
function edgeGuide(c: AxisCase): { pos: number; guides: Guide[] } | undefined {
  const { moved, others, tolerance, axis } = c;
  let best: { pos: number; guides: Guide[]; diff: number } | undefined;
  for (const o of others) {
    const pairs: [number, number][] = [
      [moved.s, o.s],
      [moved.s, o.s + o.size],
      [moved.s + moved.size, o.s],
      [moved.s + moved.size, o.s + o.size],
      [moved.s + moved.size / 2, o.s + o.size / 2],
    ];
    for (const [mine, theirs] of pairs) {
      const diff = Math.abs(theirs - mine);
      if (diff > tolerance || (best && diff >= best.diff)) continue;
      const from = Math.min(moved.cs, o.cs);
      const to = Math.max(moved.cs + moved.csize, o.cs + o.csize);
      best = { pos: moved.s + theirs - mine, diff, guides: [line(axis, theirs, from, to)] };
    }
  }
  return best;
}

/** The snapped offset on one axis, for bounds that start at `start` before the move. */
function snapAxis(c: AxisCase, start: number, guides: boolean): { d: number; guides: Guide[] } {
  const found = guides ? (equalSpacing(c) ?? edgeGuide(c)) : undefined;
  if (found) return { d: Math.round(found.pos - start), guides: found.guides };
  return { d: Math.round(c.moved.s / c.grid) * c.grid - start, guides: [] };
}

function lockAxis(dx: number, dy: number): [number, number] {
  return Math.abs(dx) >= Math.abs(dy) ? [dx, 0] : [0, dy];
}

export function snapMove(input: SnapInput): Snapped {
  const { boxes, moving, mods, scale } = input;
  const bounds = union(moving.map((k) => boxes[k]).filter((b): b is Box => b !== undefined));
  if (mods.alt || !bounds) return { dx: Math.round(input.dx), dy: Math.round(input.dy), guides: [] };
  const [dx, dy] = mods.shift ? lockAxis(input.dx, input.dy) : [input.dx, input.dy];
  const moved = { ...bounds, x: bounds.x + dx, y: bounds.y + dy };
  const skip = new Set(moving);
  const otherBoxes = Object.keys(boxes)
    .filter((k) => !skip.has(k))
    .map((k) => boxes[k]!);
  const tolerance = Math.max(input.grid / 2, MIN_TOLERANCE_PX / scale);
  const guides = !mods.shift;
  const caseFor = (axis: Axis): AxisCase => ({ axis, moved: span(moved, axis), others: otherBoxes.map((b) => span(b, axis)), tolerance, grid: input.grid });
  const x = dx === 0 && mods.shift ? { d: 0, guides: [] } : snapAxis(caseFor("x"), bounds.x, guides);
  const y = dy === 0 && mods.shift ? { d: 0, guides: [] } : snapAxis(caseFor("y"), bounds.y, guides);
  return { dx: x.d, dy: y.d, guides: [...x.guides, ...y.guides] };
}
