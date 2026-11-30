// Full auto-layout with ELK (FR-10): layered algorithm, orthogonal routing, edge-label placement.
// The result is converted to the app's own integer Layout; any route that does not survive the
// conversion is replaced by routeBetween, so every route satisfies the invariant.
import type { ElkExtendedEdge, ElkNode } from "elkjs/lib/elk-api";
import type { Box, DiagramEdge, DiagramNode, EdgeRoute, Layout, Point } from "../model/index.ts";
import { isCleanRoute, labelAnchor, laneOf, normaliseRoute, routeBetween } from "../layout/index.ts";

/** Width of a text in pixels (canvas measureText in the browser, an estimate in tests). */
export type TextMeasurer = (text: string) => number;

export interface ElkLike {
  layout(graph: ElkNode): Promise<ElkNode>;
}

export interface AutoLayoutOptions {
  measure: TextMeasurer;
  /** ELK instance; the browser passes one backed by a Web Worker. Default: the bundled build. */
  elk?: ElkLike;
}

export const NODE_HEIGHT = 32;
const NODE_MIN_WIDTH = 64;
const NODE_PADDING = 24;
const LABEL_HEIGHT = 16;
const LABEL_PADDING = 8;

export const ELK_OPTIONS: Record<string, string> = {
  "elk.algorithm": "layered",
  "elk.direction": "UP",
  "elk.edgeRouting": "ORTHOGONAL",
  "elk.layered.nodePlacement.strategy": "NETWORK_SIMPLEX",
  "elk.layered.considerModelOrder.strategy": "NODES_AND_EDGES",
  "elk.spacing.nodeNode": "40",
  "elk.layered.spacing.nodeNodeBetweenLayers": "60",
  "elk.spacing.edgeNode": "20",
  "elk.spacing.edgeEdge": "12",
  "elk.spacing.edgeLabel": "4",
  "elk.edgeLabels.placement": "CENTER",
  "elk.padding": "[top=20,left=20,bottom=20,right=20]",
};

export function nodeSize(label: string, measure: TextMeasurer): { w: number; h: number } {
  return { w: Math.max(NODE_MIN_WIDTH, Math.ceil(measure(label)) + NODE_PADDING), h: NODE_HEIGHT };
}

function elkGraph(graph: { nodes: DiagramNode[]; edges: DiagramEdge[] }, measure: TextMeasurer): ElkNode {
  return {
    id: "root",
    layoutOptions: ELK_OPTIONS,
    children: graph.nodes.map((n) => {
      const size = nodeSize(n.label, measure);
      return { id: n.key, width: size.w, height: size.h };
    }),
    edges: graph.edges.map((e) => ({
      id: e.key,
      sources: [e.source],
      targets: [e.target],
      labels: e.label ? [{ text: e.label, width: Math.ceil(measure(e.label)) + LABEL_PADDING, height: LABEL_HEIGHT }] : [],
    })),
  };
}

function sectionPoints(edge: ElkExtendedEdge): Point[] {
  const section = edge.sections?.[0];
  if (!section) return [];
  const raw = [section.startPoint, ...(section.bendPoints ?? []), section.endPoint];
  return normaliseRoute(raw.map((p) => [Math.round(p.x), Math.round(p.y)] as Point));
}

function convertEdge(elkEdge: ElkExtendedEdge, layout: Layout, edge: DiagramEdge): EdgeRoute {
  const source = layout.nodes[edge.source]!;
  const target = layout.nodes[edge.target]!;
  let points = sectionPoints(elkEdge);
  const fromElk = isCleanRoute(points, source, target);
  if (!fromElk) points = routeBetween(source, target, laneOf(layout, edge.key));
  if (!edge.label) return { points };
  const label = elkEdge.labels?.[0];
  if (!fromElk || !label || label.x === undefined || label.y === undefined) return { points, label: { dx: 0, dy: -10 } };
  const [ax, ay] = labelAnchor(points);
  const cx = label.x + (label.width ?? 0) / 2;
  const cy = label.y + (label.height ?? 0) / 2;
  return { points, label: { dx: Math.round(cx - ax), dy: Math.round(cy - ay) } };
}

/** The synchronous bundled ELK, loaded only when no instance (e.g. a Web Worker) is given. */
async function bundledElk(): Promise<ElkLike> {
  const { default: ELK } = await import("elkjs/lib/elk.bundled.js");
  return new ELK();
}

function boxOf(child: ElkNode): Box {
  return { x: Math.round(child.x ?? 0), y: Math.round(child.y ?? 0), w: child.width ?? 0, h: child.height ?? 0 };
}

export async function autoLayout(
  graph: { nodes: DiagramNode[]; edges: DiagramEdge[] },
  options: AutoLayoutOptions,
): Promise<Layout> {
  const layout: Layout = { nodes: {}, edges: {} };
  if (!graph.nodes.length) return layout;
  const elk = options.elk ?? (await bundledElk());
  const result = await elk.layout(elkGraph(graph, options.measure));
  for (const child of result.children ?? []) layout.nodes[child.id] = boxOf(child);
  // Every edge key goes in first, so lanes of fallback routes are counted over all parallel edges.
  for (const edge of graph.edges) layout.edges[edge.key] = { points: [] };
  const byId = new Map((result.edges ?? []).map((e) => [e.id, e]));
  for (const edge of graph.edges) layout.edges[edge.key] = convertEdge(byId.get(edge.key) ?? { id: edge.key, sources: [], targets: [] }, layout, edge);
  return layout;
}
