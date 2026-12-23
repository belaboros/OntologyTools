// Free spots for a box (spec 0001 FR-18, spec 0019 FR-6): on a spiral around a point, inside a frame
// next to its members where the frame has to grow least, or just outside a frame's border.
import { ancestorsOf, descendantsOf, type Box, type Layout } from "../model/index.ts";
import type { FrameContext } from "../layout/index.ts";

/** Distance kept between a placed box and every other one. */
export const MARGIN = 20;
const SPIRAL_STEP = 24;
const MAX_TRIES = 4000;
/** Rings around a frame tried before the spiral search. */
const MAX_RINGS = 40;

export type Size = Pick<Box, "w" | "h">;

const right = (b: Box) => b.x + b.w;
const bottom = (b: Box) => b.y + b.h;

export function overlaps(a: Box, b: Box, margin = 0): boolean {
  return a.x < right(b) + margin && b.x < right(a) + margin && a.y < bottom(b) + margin && b.y < bottom(a) + margin;
}

const isFree = (box: Box, obstacles: readonly Box[]): boolean => obstacles.every((other) => !overlaps(box, other, MARGIN));

export function bounds(boxes: readonly Box[]): { right: number; top: number } {
  if (!boxes.length) return { right: 0, top: 0 };
  return { right: Math.max(...boxes.map(right)), top: Math.min(...boxes.map((b) => b.y)) };
}

/** First free box of the given size on a spiral around (cx, cy). */
export function spiralSpot(cx: number, cy: number, size: Size, obstacles: readonly Box[]): Box {
  for (let i = 0; i < MAX_TRIES; i++) {
    const angle = i * 0.5;
    const radius = SPIRAL_STEP * Math.sqrt(i);
    const box = { x: Math.round(cx + radius * Math.cos(angle) - size.w / 2), y: Math.round(cy + radius * Math.sin(angle) - size.h / 2), ...size };
    if (isFree(box, obstacles)) return box;
  }
  const edge = bounds(obstacles);
  return { x: edge.right + MARGIN * 2, y: edge.top, ...size };
}

/** Every box except `key`, what moves with it, and the boxes in `around`. */
function obstaclesFor(nodes: Layout["nodes"], ctx: FrameContext, key: string, around: readonly string[]): Box[] {
  const ignored = new Set([key, ...descendantsOf(ctx.tree, key), ...around]);
  return Object.entries(nodes).flatMap(([k, box]) => (ignored.has(k) ? [] : [box]));
}

/** The smallest frame box around one member: padding on all sides and the label band. */
function frameAround(box: Box, ctx: FrameContext): Box {
  const { padding, labelBand, labelPosition } = ctx.rules.frame;
  const top = labelPosition === "top-left" ? padding + labelBand : padding;
  return { x: box.x - padding, y: box.y - top, w: box.w + 2 * padding, h: box.h + 2 * padding + labelBand };
}

/** The area by which `frame` has to grow to hold `box`. */
function growth(frame: Box, box: Box, ctx: FrameContext): number {
  const need = frameAround(box, ctx);
  const w = Math.max(right(frame), right(need)) - Math.min(frame.x, need.x);
  const h = Math.max(bottom(frame), bottom(need)) - Math.min(frame.y, need.y);
  return w * h - frame.w * frame.h;
}

/** The candidate with the lowest cost; then the topmost, then the leftmost. */
function best(candidates: readonly Box[], cost: (box: Box) => number): Box | undefined {
  const ranked = candidates.map((box) => ({ box, cost: cost(box) }));
  ranked.sort((a, b) => a.cost - b.cost || a.box.y - b.box.y || a.box.x - b.box.x);
  return ranked[0]?.box;
}

/**
 * Where `key` goes in the frame `owner` (FR-6): it stays if it already lies inside with padding and
 * overlaps nothing. Otherwise the frame's first corner or a place right of or below a member
 * (`ctx.tree` lists the members already in place), where the frame grows least.
 */
export function spotInside(nodes: Layout["nodes"], ctx: FrameContext, key: string, owner: string): Box {
  const box = nodes[key]!;
  const frame = nodes[owner]!;
  const obstacles = obstaclesFor(nodes, ctx, key, [owner, ...ancestorsOf(ctx.tree, owner)]);
  if (growth(frame, box, ctx) === 0 && !obstacles.some((o) => overlaps(box, o))) return box;
  const inset = frameAround({ x: 0, y: 0, w: 0, h: 0 }, ctx);
  const members = ctx.tree.frames.find((f) => f.key === owner)?.members ?? [];
  const beside = members.flatMap((m) => (m === key || !nodes[m] ? [] : [{ ...box, x: right(nodes[m]) + MARGIN, y: nodes[m].y }, { ...box, x: nodes[m].x, y: bottom(nodes[m]) + MARGIN }]));
  const candidates = [{ ...box, x: frame.x - inset.x, y: frame.y - inset.y }, ...beside].filter((c) => isFree(c, obstacles));
  return best(candidates, (c) => growth(frame, c, ctx)) ?? spiralSpot(frame.x + frame.w / 2, frame.y + frame.h / 2, { w: box.w, h: box.h }, obstacles);
}

/** Positions along one side: the old one and the ends of the side, and next to every obstacle. */
function stops(old: number, size: number, from: number, to: number, spans: readonly [number, number][]): number[] {
  const all = [old, from, to, ...spans.flatMap(([lo, hi]) => [lo - size - MARGIN, hi + MARGIN])];
  return [...new Set(all.map((v) => Math.min(to, Math.max(from, v))))];
}

/** Places for `box` around `frame`, `gap` away from its border. */
function ring(frame: Box, box: Box, gap: number, obstacles: readonly Box[]): Box[] {
  const [left, top, far, low] = [frame.x - gap - box.w, frame.y - gap - box.h, right(frame) + gap, bottom(frame) + gap];
  const xs = stops(box.x, box.w, left, far, obstacles.map((o) => [o.x, right(o)]));
  const ys = stops(box.y, box.h, top, low, obstacles.map((o) => [o.y, bottom(o)]));
  return [...xs.flatMap((x) => [{ ...box, x, y: top }, { ...box, x, y: low }]), ...ys.flatMap((y) => [{ ...box, x: left, y }, { ...box, x: far, y }])];
}

/** The free place nearest to where `key` is, along the border of `frameKey` and 20 px away from it (FR-6). */
export function spotBeside(nodes: Layout["nodes"], ctx: FrameContext, key: string, frameKey: string): Box {
  const box = nodes[key]!;
  const frame = nodes[frameKey]!;
  if (!overlaps(box, frame)) return box;
  const obstacles = obstaclesFor(nodes, ctx, key, []);
  for (let i = 0; i < MAX_RINGS; i++) {
    const free = ring(frame, box, MARGIN + i * SPIRAL_STEP, obstacles).filter((c) => isFree(c, obstacles));
    const spot = best(free, (c) => Math.hypot(c.x - box.x, c.y - box.y));
    if (spot) return spot;
  }
  return spiralSpot(box.x + box.w / 2, box.y + box.h / 2, { w: box.w, h: box.h }, obstacles);
}
