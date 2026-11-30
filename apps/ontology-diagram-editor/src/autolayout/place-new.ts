// placeNew (FR-18): keeps every known element where it is and places new nodes in the first free
// spot on a spiral around the centroid of their already placed neighbours (or right of the diagram
// when they have none). New edges get a routeBetween route. Elements not in the graph are dropped.
import type { Box, DiagramEdge, DiagramNode, EdgeRoute, Layout } from "../model/index.ts";
import { isCleanRoute, laneOf, routeBetween } from "../layout/index.ts";
import { nodeSize, type TextMeasurer } from "./elk.ts";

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
  measure: TextMeasurer;
  /** Kept nodes whose box size changed: their kept edges are re-routed. */
  resized?: ReadonlySet<string>;
}

type Graph = { nodes: DiagramNode[]; edges: DiagramEdge[] };

function placeNodes(graph: Graph, kept: Layout, options: PlaceOptions): Layout["nodes"] {
  const nodes: Layout["nodes"] = {};
  for (const n of graph.nodes) if (kept.nodes[n.key]) nodes[n.key] = kept.nodes[n.key]!;
  for (const n of graph.nodes) {
    if (nodes[n.key]) continue;
    const placed = Object.values(nodes);
    const size = nodeSize(n.label, options.measure);
    const centroid = neighbourCentroid(n.key, graph.edges, nodes);
    const { right, top } = bounds(placed);
    const [cx, cy] = centroid ?? [right + MARGIN * 2 + size.w / 2, top + size.h / 2];
    nodes[n.key] = spiralSpot(cx, cy, size, placed);
  }
  return nodes;
}

/** A kept route stays unless an end box was resized or the route no longer fits its boxes. */
function keptRoute(layout: Layout, edge: DiagramEdge, kept: EdgeRoute, resized: ReadonlySet<string>): EdgeRoute {
  const source = layout.nodes[edge.source]!;
  const target = layout.nodes[edge.target]!;
  const touched = resized.has(edge.source) || resized.has(edge.target);
  if (!touched && isCleanRoute(kept.points, source, target)) return kept;
  return { ...kept, points: routeBetween(source, target, laneOf(layout, edge.key)) };
}

export function placeNew(graph: Graph, kept: Layout, options: PlaceOptions): Layout {
  const nodes = placeNodes(graph, kept, options);
  const layout: Layout = { nodes, edges: {} };
  for (const e of graph.edges) layout.edges[e.key] = kept.edges[e.key] ?? { points: [] };
  const resized = options.resized ?? new Set<string>();
  for (const e of graph.edges) {
    const route = kept.edges[e.key];
    if (route) {
      layout.edges[e.key] = keptRoute(layout, e, route, resized);
      continue;
    }
    const points = routeBetween(nodes[e.source]!, nodes[e.target]!, laneOf(layout, e.key));
    layout.edges[e.key] = e.label ? { points, label: { dx: 0, dy: -10 } } : { points };
  }
  return layout;
}
