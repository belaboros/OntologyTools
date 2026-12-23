// Frame-aware layout edits (spec 0006 FR-9; ADR-1008). A frame's box is its owner's entry in
// `Layout.nodes`. Every function is a pure Layout -> Layout edit: growFrames keeps members inside their
// frames (never shrinking a frame), and routes at a changed box are fitted again. The bars of a crossing grid
// (spec 0021, ADR-1015) are arranged in its box by `arrangeBars` whenever that box or the bars may have changed.
// The user's own drags are edits of the diagram-editor package (ADR-1020).
import { ancestorsOf, descendantsOf, frameOf, type Box, type FrameTree, type Layout } from "../model/index.ts";
import type { FrameContext } from "./frame-context.ts";
import { arrangeBars, gridSize, type Size } from "./grids.ts";
import { endsOf, fitEdges, type RouteContext } from "./routing.ts";

const right = (b: Box) => b.x + b.w;
const bottom = (b: Box) => b.y + b.h;

function union(boxes: readonly Box[]): Box | undefined {
  if (!boxes.length) return undefined;
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return { x, y, w: Math.max(...boxes.map(right)) - x, h: Math.max(...boxes.map(bottom)) - y };
}

const isGrid = (ctx: FrameContext, key: string) => frameOf(ctx.tree, key)?.grid !== undefined;

/** The width that the label of a frame or grid needs. */
export const minFrameWidth = (ctx: FrameContext, key: string): number => ctx.labelWidth(key) + ctx.rules.frame.labelMargin;

/** The smallest size of a frame without members. */
export function emptyFrameSize(ctx: FrameContext, key: string): Size {
  const { w, h } = ctx.rules.frame.empty;
  return { w: Math.max(w, minFrameWidth(ctx, key)), h };
}

/**
 * Minimum size of a frame regardless of where its members are: the label width, the empty size without
 * members, and for a grid the room for its names and dots. `empty`: no member keeps a side in place.
 */
function minSize(layout: Layout, ctx: FrameContext, key: string): { w: number; h: number; empty: boolean } {
  if (isGrid(ctx, key)) return { ...gridSize(ctx, key).min, empty: true };
  const members = (frameOf(ctx.tree, key)?.members ?? []).filter((m) => layout.nodes[m]);
  if (members.length) return { w: minFrameWidth(ctx, key), h: 0, empty: false };
  return { ...emptyFrameSize(ctx, key), empty: true };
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

/** Fits the routes of the edges at the given boxes again (fitEdges: bend points and placed ends are kept). */
export function refitRoutes(layout: Layout, keys: ReadonlySet<string>, ctx: RouteContext): Layout {
  const isAt = (edge: string) => {
    const ends = endsOf(edge);
    return ends !== undefined && (keys.has(ends.source) || keys.has(ends.target));
  };
  return keys.size ? fitEdges(layout, Object.keys(layout.edges).filter(isAt), ctx) : layout;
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
  return refitRoutes(next, changedBoxes(layout, next), ctx);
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
