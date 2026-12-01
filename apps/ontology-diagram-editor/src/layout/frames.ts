// Frame-aware layout edits (spec 0006 FR-9, FR-10; ADR-0008). A frame's box is its owner's entry in
// `Layout.nodes`. A frame context holds the frame tree and each frame's label width, measured by
// the caller (layout-editing never measures text). Every function is a pure Layout -> Layout edit:
// growFrames keeps members inside their frames (never shrinking a frame), resizeFrame clamps to the
// minimum box, and routes that a box change breaks are re-routed with routeBetween.
import {
  ancestorsOf,
  descendantsOf,
  frameOf,
  frameTypeLine,
  type Box,
  type FrameTree,
  type Layout,
  type VisibleGraph,
} from "../model/index.ts";
import { endsOf, isCleanRoute, laneOf } from "./geometry.ts";
import { routeBetween } from "./route.ts";

/** Member box to frame border, on the top, left and right (plan 0006). */
export const FRAME_PADDING = 16;
/** Room for the two label lines below the members' padding (plan 0006). */
export const FRAME_LABEL_BAND = 40;
/** Left inset of the label lines (plan 0006). */
export const FRAME_LABEL_INSET = 12;
/** A frame is at least its label width plus this wide. */
export const FRAME_LABEL_MARGIN = 24;
/** Size of a frame without visible members (the width grows with a long label). */
export const FRAME_EMPTY = { w: 160, h: 96 } as const;

export interface FrameContext {
  tree: FrameTree;
  /** Width of a frame's label (the wider of its two lines), as the view draws it. */
  labelWidth: (key: string) => number;
}

export type FrameHandle = "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "nw";

/** A drag of one resize handle of the frame `key` by (dx, dy). */
export interface FrameResize {
  key: string;
  handle: FrameHandle;
  dx: number;
  dy: number;
}

/** The frame context of a visible graph; `measure` gives a text's width in the node font. */
export function frameContext(graph: VisibleGraph, measure: (text: string) => number): FrameContext {
  const widths = new Map<string, number>();
  const byKey = new Map(graph.nodes.map((n) => [n.key, n]));
  for (const f of graph.frames.frames) {
    const node = byKey.get(f.key);
    const width = node ? Math.max(measure(node.label), measure(frameTypeLine(node))) : 0;
    widths.set(f.key, Math.ceil(width));
  }
  return { tree: graph.frames, labelWidth: (key) => widths.get(key) ?? 0 };
}

const right = (b: Box) => b.x + b.w;
const bottom = (b: Box) => b.y + b.h;

function union(boxes: readonly Box[]): Box | undefined {
  if (!boxes.length) return undefined;
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return { x, y, w: Math.max(...boxes.map(right)) - x, h: Math.max(...boxes.map(bottom)) - y };
}

const minWidth = (ctx: FrameContext, key: string) => ctx.labelWidth(key) + FRAME_LABEL_MARGIN;

/** Minimum size of a frame regardless of members: label width, and the empty size without members. */
function minSize(layout: Layout, ctx: FrameContext, key: string): { w: number; h: number; empty: boolean } {
  const members = (frameOf(ctx.tree, key)?.members ?? []).filter((m) => layout.nodes[m]);
  if (members.length) return { w: minWidth(ctx, key), h: 0, empty: false };
  return { w: Math.max(FRAME_EMPTY.w, minWidth(ctx, key)), h: FRAME_EMPTY.h, empty: true };
}

/**
 * The smallest box the frame may have: its members' box plus padding and the label band, at least
 * the label width + 24 wide. An empty frame: the default size at the frame's current position.
 */
export function minFrameBox(layout: Layout, ctx: FrameContext, key: string): Box {
  const members = (frameOf(ctx.tree, key)?.members ?? []).flatMap((m) => (layout.nodes[m] ? [layout.nodes[m]] : []));
  const content = union(members);
  const size = minSize(layout, ctx, key);
  if (!content) {
    const at = layout.nodes[key] ?? { x: 0, y: 0 };
    return { x: at.x, y: at.y, w: size.w, h: size.h };
  }
  const w = Math.max(content.w + 2 * FRAME_PADDING, size.w);
  return { x: content.x - FRAME_PADDING, y: content.y - FRAME_PADDING, w, h: content.h + 2 * FRAME_PADDING + FRAME_LABEL_BAND };
}

const sameBox = (a: Box, b: Box) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

/** The new route of an edge at a changed box, or undefined when its route still leaves both boxes cleanly. */
function refitted(layout: Layout, edgeKey: string, keys: ReadonlySet<string>): Layout["edges"][string] | undefined {
  const ends = endsOf(edgeKey);
  if (!ends || !(keys.has(ends.source) || keys.has(ends.target))) return undefined;
  const source = layout.nodes[ends.source];
  const target = layout.nodes[ends.target];
  const route = layout.edges[edgeKey]!;
  if (!source || !target || isCleanRoute(route.points, source, target)) return undefined;
  return { ...route, points: routeBetween(source, target, laneOf(layout, edgeKey)) };
}

/** Re-routes the edges at the given boxes whose routes no longer leave them cleanly. */
export function refitRoutes(layout: Layout, keys: ReadonlySet<string>): Layout {
  if (!keys.size) return layout;
  let edges: Layout["edges"] | undefined;
  for (const edgeKey of Object.keys(layout.edges)) {
    const route = refitted(layout, edgeKey, keys);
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

/**
 * Grows frames so their members stay inside with padding (FR-9), deepest first, never shrinking.
 * With `keys`, only those frames and their ancestors; without, every frame.
 */
export function growFrames(layout: Layout, ctx: FrameContext, keys?: Iterable<string>): Layout {
  const only = keys ? withAncestors(ctx.tree, keys) : undefined;
  const frames = ctx.tree.frames.filter((f) => layout.nodes[f.key] && (!only || only.has(f.key)));
  const deepestFirst = [...frames].sort((a, b) => b.depth - a.depth);
  let nodes: Layout["nodes"] | undefined;
  const changed = new Set<string>();
  for (const f of deepestFirst) {
    const current = (nodes ?? layout.nodes)[f.key]!;
    const grown = union([current, minFrameBox({ ...layout, nodes: nodes ?? layout.nodes }, ctx, f.key)])!;
    if (sameBox(grown, current)) continue;
    nodes ??= { ...layout.nodes };
    nodes[f.key] = grown;
    changed.add(f.key);
  }
  return nodes ? refitRoutes({ ...layout, nodes }, changed) : layout;
}

/** A frame key with every member and nested frame inside it (FR-9: they move together). */
export function withDescendants(ctx: FrameContext, keys: readonly string[]): string[] {
  const out = new Set<string>();
  for (const k of keys) {
    out.add(k);
    for (const d of descendantsOf(ctx.tree, k)) out.add(d);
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

/** Resizes a frame by dragging one of its 8 handles (FR-10), clamped to its minimum box. */
export function resizeFrame(layout: Layout, ctx: FrameContext, { key, handle, dx, dy }: FrameResize): Layout {
  const box = layout.nodes[key];
  if (!box || !frameOf(ctx.tree, key)) return layout;
  const size = minSize(layout, ctx, key);
  const e = clamped(dragged(box, handle, Math.round(dx), Math.round(dy)), handle, minFrameBox(layout, ctx, key), size);
  const next: Box = { x: e.l, y: e.t, w: e.r - e.l, h: e.b - e.t };
  if (sameBox(next, box)) return layout;
  const resized = refitRoutes({ ...layout, nodes: { ...layout.nodes, [key]: next } }, new Set([key]));
  return growFrames(resized, ctx, ancestorsOf(ctx.tree, key));
}
