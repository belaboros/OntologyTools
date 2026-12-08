// Frame-aware layout edits (spec 0006 FR-9, FR-10; ADR-1008). A frame's box is its owner's entry in
// `Layout.nodes`. Every function is a pure Layout -> Layout edit: growFrames keeps members inside their
// frames (never shrinking a frame), resizeFrame clamps to the minimum box, and routes at a changed box
// are fitted again with fitRoute. The bars of a crossing grid (spec 0021, ADR-1015) are arranged in its box
// by `arrangeBars` whenever that box or the bars may have changed.
import { ancestorsOf, descendantsOf, frameOf, type Box, type FrameTree, type Layout, type Point } from "../model/index.ts";
import { fitRoute } from "./fit.ts";
import type { FrameContext } from "./frame-context.ts";
import { endsOf, laneOf } from "./geometry.ts";
import { arrangeBars, gridSize } from "./grids.ts";
import type { RouteRules } from "./rules.ts";

export type FrameHandle = "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "nw";

/** A drag of one resize handle of the frame `key` by (dx, dy). */
export interface FrameResize {
  key: string;
  handle: FrameHandle;
  dx: number;
  dy: number;
}

const right = (b: Box) => b.x + b.w;
const bottom = (b: Box) => b.y + b.h;

function union(boxes: readonly Box[]): Box | undefined {
  if (!boxes.length) return undefined;
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return { x, y, w: Math.max(...boxes.map(right)) - x, h: Math.max(...boxes.map(bottom)) - y };
}

const isGrid = (ctx: FrameContext, key: string) => frameOf(ctx.tree, key)?.grid !== undefined;

const minWidth = (ctx: FrameContext, key: string) => ctx.labelWidth(key) + ctx.rules.frame.labelMargin;

/**
 * Minimum size of a frame regardless of where its members are: the label width, the empty size without
 * members, and for a grid the room for its names and dots. `empty`: no member keeps a side in place.
 */
function minSize(layout: Layout, ctx: FrameContext, key: string): { w: number; h: number; empty: boolean } {
  if (isGrid(ctx, key)) return { ...gridSize(ctx, key).min, empty: true };
  const members = (frameOf(ctx.tree, key)?.members ?? []).filter((m) => layout.nodes[m]);
  if (members.length) return { w: minWidth(ctx, key), h: 0, empty: false };
  const empty = ctx.rules.frame.empty;
  return { w: Math.max(empty.w, minWidth(ctx, key)), h: empty.h, empty: true };
}

/**
 * The smallest box the frame may have: its members' box plus padding and the label band (below the
 * members for a bottom-left label, above them for a top-left one), at least the label width plus the
 * label margin wide. An empty frame, and a grid: its smallest size at its current position.
 */
export function minFrameBox(layout: Layout, ctx: FrameContext, key: string): Box {
  const members = (frameOf(ctx.tree, key)?.members ?? []).flatMap((m) => (layout.nodes[m] ? [layout.nodes[m]] : []));
  const content = union(members);
  const size = minSize(layout, ctx, key);
  if (!content || size.empty) {
    const at = layout.nodes[key] ?? { x: 0, y: 0 };
    return { x: at.x, y: at.y, w: size.w, h: size.h };
  }
  const { padding, labelBand, labelPosition } = ctx.rules.frame;
  const w = Math.max(content.w + 2 * padding, size.w);
  const top = labelPosition === "top-left" ? padding + labelBand : padding;
  return { x: content.x - padding, y: content.y - top, w, h: content.h + 2 * padding + labelBand };
}

const sameBox = (a: Box, b: Box) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

const samePoints = (a: readonly Point[], b: readonly Point[]) => a.length === b.length && a.every((p, i) => p[0] === b[i]![0] && p[1] === b[i]![1]);

/** The fitted route of an edge at a changed box, or undefined when it stays as it is. */
function refitted(layout: Layout, edgeKey: string, keys: ReadonlySet<string>, rules: RouteRules): Layout["edges"][string] | undefined {
  const ends = endsOf(edgeKey);
  if (!ends || !(keys.has(ends.source) || keys.has(ends.target))) return undefined;
  const source = layout.nodes[ends.source];
  const target = layout.nodes[ends.target];
  const route = layout.edges[edgeKey]!;
  if (!source || !target) return undefined;
  const points = fitRoute(route.points, source, target, laneOf(layout, edgeKey), rules);
  return samePoints(points, route.points) ? undefined : { ...route, points };
}

/** Fits the routes of the edges at the given boxes again (fitRoute: bend points are kept). */
export function refitRoutes(layout: Layout, keys: ReadonlySet<string>, rules: RouteRules): Layout {
  if (!keys.size) return layout;
  let edges: Layout["edges"] | undefined;
  for (const edgeKey of Object.keys(layout.edges)) {
    const route = refitted(layout, edgeKey, keys, rules);
    if (!route) continue;
    edges ??= { ...layout.edges };
    edges[edgeKey] = route;
  }
  return edges ? { ...layout, edges } : layout;
}

/** `keys` and every frame containing one of them. */
function withAncestors(tree: FrameTree, keys: Iterable<string>): Set<string> {
  const out = new Set<string>();
  for (const k of keys) {
    out.add(k);
    for (const a of ancestorsOf(tree, k)) out.add(a);
  }
  return out;
}

/** The keys whose boxes differ between two layouts with the same boxes or more. */
const changedBoxes = (before: Layout, after: Layout): Set<string> => new Set(before.nodes === after.nodes ? [] : Object.keys(after.nodes).filter((k) => before.nodes[k] !== after.nodes[k]));

/** One frame grown around its members; a grid to its smallest size, with its bars arranged. */
function grown(layout: Layout, ctx: FrameContext, key: string): Layout {
  const current = layout.nodes[key]!;
  const box = union([current, minFrameBox(layout, ctx, key)])!;
  const next = sameBox(box, current) ? layout : { ...layout, nodes: { ...layout.nodes, [key]: box } };
  return arrangeBars(next, ctx, key);
}

/**
 * Grows frames so their members stay inside with padding (FR-9), deepest first, never shrinking, and
 * arranges the bars of grids. With `keys`, only those frames and their ancestors; without, every frame.
 */
export function growFrames(layout: Layout, ctx: FrameContext, keys?: Iterable<string>): Layout {
  const only = keys ? withAncestors(ctx.tree, keys) : undefined;
  const frames = ctx.tree.frames.filter((f) => layout.nodes[f.key] && (!only || only.has(f.key)));
  const deepestFirst = [...frames].sort((a, b) => b.depth - a.depth);
  const next = deepestFirst.reduce((l, f) => grown(l, ctx, f.key), layout);
  return refitRoutes(next, changedBoxes(layout, next), ctx.rules);
}

/**
 * Grows the grids that have a box to their smallest size and arranges their bars. The routes stay as they
 * are, so a saved route that still fits its bar can be kept.
 */
export const growGrids = (layout: Layout, ctx: FrameContext): Layout => ctx.tree.frames.reduce((l, f) => (f.grid && l.nodes[f.key] ? grown(l, ctx, f.key) : l), layout);

/**
 * The keys with every member and nested frame inside them (FR-9: they move together). A bar stands for its
 * grid: it can't be moved alone (spec 0021 FR-10).
 */
export function withDescendants(ctx: FrameContext, keys: readonly string[]): string[] {
  const out = new Set<string>();
  for (const k of keys) {
    const parent = ctx.tree.parent.get(k);
    const moved = parent !== undefined && isGrid(ctx, parent) ? parent : k;
    out.add(moved);
    for (const d of descendantsOf(ctx.tree, moved)) out.add(d);
  }
  return [...out];
}

interface Edges {
  l: number;
  t: number;
  r: number;
  b: number;
}

function dragged(box: Box, handle: FrameHandle, dx: number, dy: number): Edges {
  const e: Edges = { l: box.x, t: box.y, r: right(box), b: bottom(box) };
  if (handle.includes("w")) e.l += dx;
  if (handle.includes("e")) e.r += dx;
  if (handle.includes("n")) e.t += dy;
  if (handle.includes("s")) e.b += dy;
  return e;
}

/** Keeps the dragged sides outside the members' box and the frame at least its minimum size. */
function clamped(e: Edges, handle: FrameHandle, min: Box, size: { w: number; h: number; empty: boolean }): Edges {
  const out = size.empty ? { ...e } : { l: Math.min(e.l, min.x), t: Math.min(e.t, min.y), r: Math.max(e.r, right(min)), b: Math.max(e.b, bottom(min)) };
  if (out.r - out.l < size.w) {
    if (handle.includes("w")) out.l = out.r - size.w;
    else out.r = out.l + size.w;
  }
  if (out.b - out.t < size.h) {
    if (handle.includes("n")) out.t = out.b - size.h;
    else out.b = out.t + size.h;
  }
  return out;
}

/** Resizes a frame or grid by dragging one of its 8 handles (FR-10), clamped to its minimum box. */
export function resizeFrame(layout: Layout, ctx: FrameContext, { key, handle, dx, dy }: FrameResize): Layout {
  const box = layout.nodes[key];
  if (!box || !frameOf(ctx.tree, key)) return layout;
  const size = minSize(layout, ctx, key);
  const e = clamped(dragged(box, handle, Math.round(dx), Math.round(dy)), handle, minFrameBox(layout, ctx, key), size);
  const next: Box = { x: e.l, y: e.t, w: e.r - e.l, h: e.b - e.t };
  if (sameBox(next, box)) return layout;
  const resized = arrangeBars({ ...layout, nodes: { ...layout.nodes, [key]: next } }, ctx, key);
  return growFrames(refitRoutes(resized, changedBoxes(layout, resized), ctx.rules), ctx, ancestorsOf(ctx.tree, key));
}
