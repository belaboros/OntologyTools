// placeNew (FR-18): keeps every known element where it is and places new nodes in the first free
// spot on a spiral around the centroid of their already placed neighbours (or right of the diagram
// when they have none). New edges get a routeBetween route; kept routes go through fitRoute, so a box
// that changed size keeps the bend points of its routes (spec 0007 FR-10). Elements not in the graph
// are dropped.
// With frames (spec 0006 FR-8) a new member goes inside its kept frame, new frames are fitted around
// their members, and frames grow to keep their members inside (place-frames.ts).
import type { DesignGuide, TextMeasurer } from "../guide/index.ts";
import type { Box, DiagramEdge, DiagramNode, EdgeRoute, FrameTree, Layout } from "../model/index.ts";
import { fitRoute, frameContext, laneOf, layoutRules, routeBetween, type FrameContext, type LayoutRules } from "../layout/index.ts";
import { DEFAULT_LABEL_OFFSET, nodeSize } from "./elk.ts";
import { frameKeys, grownBoxes, placeNewFrames, spotInFrame } from "./place-frames.ts";

const MARGIN = 20;
const SPIRAL_STEP = 24;
const MAX_TRIES = 4000;

const overlapsWithMargin = (a: Box, b: Box) =>
  a.x < b.x + b.w + MARGIN && b.x < a.x + a.w + MARGIN && a.y < b.y + b.h + MARGIN && b.y < a.y + a.h + MARGIN;

function isFree(box: Box, placed: Box[]): boolean {
  return placed.every((other) => !overlapsWithMargin(box, other));
}

function bounds(boxes: Box[]): { right: number; top: number } {
  if (!boxes.length) return { right: 0, top: 0 };
  return { right: Math.max(...boxes.map((b) => b.x + b.w)), top: Math.min(...boxes.map((b) => b.y)) };
}

function neighbourCentroid(key: string, edges: DiagramEdge[], nodes: Layout["nodes"]): [number, number] | undefined {
  const centres: [number, number][] = [];
  for (const e of edges) {
    const other = e.source === key ? e.target : e.target === key ? e.source : undefined;
    const box = other !== undefined && other !== key ? nodes[other] : undefined;
    if (box) centres.push([box.x + box.w / 2, box.y + box.h / 2]);
  }
  if (!centres.length) return undefined;
  const sum = centres.reduce((s, c) => [s[0] + c[0], s[1] + c[1]], [0, 0]);
  return [sum[0] / centres.length, sum[1] / centres.length];
}

/** First free box of size w x h on a spiral around (cx, cy). */
function spiralSpot(cx: number, cy: number, size: { w: number; h: number }, placed: Box[]): Box {
  for (let i = 0; i < MAX_TRIES; i++) {
    const angle = i * 0.5;
    const radius = SPIRAL_STEP * Math.sqrt(i);
    const box = { x: Math.round(cx + radius * Math.cos(angle) - size.w / 2), y: Math.round(cy + radius * Math.sin(angle) - size.h / 2), ...size };
    if (isFree(box, placed)) return box;
  }
  const { right, top } = bounds(placed);
  return { x: right + MARGIN * 2, y: top, ...size };
}

export interface PlaceOptions {
  guide: DesignGuide;
  measure: TextMeasurer;
}

type Graph = { nodes: DiagramNode[]; edges: DiagramEdge[]; frames?: FrameTree };

/** A free spot for a new box near its neighbours (or right of the diagram). */
function freeSpot(graph: Graph, key: string, size: { w: number; h: number }, nodes: Layout["nodes"]): Box {
  const placed = Object.values(nodes);
  const centroid = neighbourCentroid(key, graph.edges, nodes);
  const { right, top } = bounds(placed);
  const [cx, cy] = centroid ?? [right + MARGIN * 2 + size.w / 2, top + size.h / 2];
  return spiralSpot(cx, cy, size, placed);
}

function placeNode(graph: Graph, n: DiagramNode, nodes: Layout["nodes"], options: PlaceOptions, ctx: FrameContext | undefined): Box {
  const size = nodeSize(n, options.guide, options.measure);
  const inFrame = spotInFrame(ctx, n.key, nodes);
  if (inFrame?.centre) return spiralSpot(inFrame.centre[0], inFrame.centre[1], size, inFrame.obstacles);
  return freeSpot(graph, n.key, size, nodes);
}

function contextOf(graph: Graph, measure: TextMeasurer, rules: LayoutRules): FrameContext | undefined {
  const frames = graph.frames;
  return frames?.frames.length ? frameContext({ nodes: graph.nodes, edges: graph.edges, frames }, measure, rules) : undefined;
}

function placeNodes(graph: Graph, kept: Layout, options: PlaceOptions, ctx: FrameContext | undefined): Layout["nodes"] {
  const nodes: Layout["nodes"] = {};
  for (const n of graph.nodes) if (kept.nodes[n.key]) nodes[n.key] = kept.nodes[n.key]!;
  const isFrame = new Set(ctx?.tree.frames.map((f) => f.key) ?? []);
  for (const n of graph.nodes) {
    if (!nodes[n.key] && !isFrame.has(n.key)) nodes[n.key] = placeNode(graph, n, nodes, options, ctx);
  }
  if (!ctx) return nodes;
  placeNewFrames(ctx, nodes, (key, size, current) => freeSpot(graph, key, size, current));
  return grownBoxes(ctx, nodes);
}

/** A kept route, fitted to its (possibly moved or resized) boxes; its bend points stay. */
function keptRoute(layout: Layout, edge: DiagramEdge, kept: EdgeRoute, rules: LayoutRules): EdgeRoute {
  const source = layout.nodes[edge.source]!;
  const target = layout.nodes[edge.target]!;
  return { ...kept, points: fitRoute(kept.points, source, target, laneOf(layout, edge.key), rules) };
}

export function placeNew(graph: Graph, kept: Layout, options: PlaceOptions): Layout {
  const rules = layoutRules(options.guide);
  const ctx = contextOf(graph, options.measure, rules);
  const nodes = placeNodes(graph, kept, options, ctx);
  const frames = frameKeys(ctx, nodes);
  const layout: Layout = frames ? { nodes, edges: {}, frames } : { nodes, edges: {} };
  for (const e of graph.edges) layout.edges[e.key] = kept.edges[e.key] ?? { points: [] };
  for (const e of graph.edges) {
    const route = kept.edges[e.key];
    if (route) {
      layout.edges[e.key] = keptRoute(layout, e, route, rules);
      continue;
    }
    const points = routeBetween(nodes[e.source]!, nodes[e.target]!, laneOf(layout, e.key), rules);
    layout.edges[e.key] = e.label ? { points, label: { ...DEFAULT_LABEL_OFFSET } } : { points };
  }
  return layout;
}
