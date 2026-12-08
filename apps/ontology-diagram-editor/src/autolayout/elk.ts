// Full auto-layout with ELK (FR-10): layered algorithm, orthogonal routing, edge-label placement.
// The result is converted to the app's own integer Layout. Box sizes and spacing come from the design
// guide (spec 0007 FR-4, FR-7). With orthogonal lines any route that does not survive the conversion
// is replaced by routeBetween; with straight lines ELK's node positions are kept and every edge gets
// a straight route with the default label offset (FR-6), so every route satisfies the invariant. Frames (spec 0006
// FR-8, ADR-1008) are ELK compound nodes with their members as children, in root coordinates; if
// ELK fails on the compound graph, the graph is laid out flat and the frames grown around members.
// Crossing grids are blocks with a fixed size (spec 0021, grid-blocks.ts).
import type { ElkExtendedEdge, ElkNode } from "elkjs/lib/elk-api";
import type { DesignGuide, TextMeasurer } from "../guide/index.ts";
import { EMPTY_FRAME_TREE, nodeLines, type Box, type DiagramEdge, type DiagramNode, type EdgeRoute, type FrameTree, type Layout, type Point } from "../model/index.ts";
import {
  frameContext,
  growFrames,
  growGrids,
  isCleanRoute,
  labelAnchor,
  laneOf,
  minFrameBox,
  normaliseRoute,
  layoutRules,
  routeBetween,
  type FrameContext,
  type LayoutRules,
  type Size,
} from "../layout/index.ts";
import { gridBlocks } from "./grid-blocks.ts";
import { frameLists } from "./place-frames.ts";

export type { TextMeasurer } from "../guide/index.ts";

export interface ElkLike {
  layout(graph: ElkNode): Promise<ElkNode>;
}

export interface AutoLayoutOptions {
  guide: DesignGuide;
  measure: TextMeasurer;
  /** ELK instance; the browser passes one backed by a Web Worker. Default: the bundled build. */
  elk?: ElkLike;
  /** The layout shown now: its grids keep their size (spec 0021 FR-10). */
  current?: Layout;
}

/** Room around an edge label: its height is its font size plus this, its width the text plus this. */
const LABEL_PADDING = 8;
/** Offset of a label from its route's middle when ELK gives no position (above the line). */
export const DEFAULT_LABEL_OFFSET = { dx: 0, dy: -10 } as const;

/** ELK layout options; spacing from the guide (spec 0007 FR-7). */
export function elkOptions(guide: DesignGuide): Record<string, string> {
  const s = guide.spacing;
  return {
    "elk.algorithm": "layered",
    "elk.direction": "UP",
    "elk.edgeRouting": "ORTHOGONAL",
    "elk.layered.nodePlacement.strategy": "NETWORK_SIMPLEX",
    "elk.layered.considerModelOrder.strategy": "NODES_AND_EDGES",
    "elk.spacing.nodeNode": String(s.nodeNode),
    "elk.layered.spacing.nodeNodeBetweenLayers": String(s.betweenLayers),
    "elk.spacing.edgeNode": String(s.edgeNode),
    "elk.spacing.edgeEdge": String(s.edgeEdge),
    "elk.spacing.edgeLabel": "4",
    "elk.edgeLabels.placement": "CENTER",
    "elk.padding": "[top=20,left=20,bottom=20,right=20]",
  };
}

/**
 * Box size of a node (spec 0007 FR-4): as wide as its widest text line, each measured in its own
 * font, plus the padding on both sides, never narrower than the minimum width; the guide's height.
 */
export function nodeSize(node: Pick<DiagramNode, "kind" | "label" | "types" | "superclasses">, guide: DesignGuide, measure: TextMeasurer): { w: number; h: number } {
  const shape = guide.shapes[node.kind];
  const fonts = shape.text;
  const widest = Math.max(...nodeLines(node).map((line, i) => measure(line, fonts[Math.min(i, fonts.length - 1)]!)));
  return { w: Math.max(shape.size.minWidth, Math.ceil(widest + 2 * shape.size.paddingX)), h: shape.size.height };
}

/** What building the ELK graph and converting its result needs. */
interface Run {
  guide: DesignGuide;
  measure: TextMeasurer;
  rules: LayoutRules;
  /** Fixed sizes of the grids. */
  sizes: ReadonlyMap<string, Size>;
}

/** The graph auto-layout takes: a visible graph, frames optional. */
export interface LayoutGraph {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  frames?: FrameTree;
}

/** Root options added for a graph with frames (plan 0006). */
const COMPOUND_OPTIONS: Record<string, string> = {
  "elk.hierarchyHandling": "INCLUDE_CHILDREN",
  "elk.json.shapeCoords": "ROOT",
  "elk.json.edgeCoords": "ROOT",
};

/** ELK padding of a frame: the guide's padding, plus the label band on the label's side. */
function frameElkPadding({ padding, labelBand, labelPosition }: LayoutRules["frame"]): string {
  const [top, bottom] = labelPosition === "top-left" ? [padding + labelBand, padding] : [padding, padding + labelBand];
  return `[top=${top},left=${padding},bottom=${bottom},right=${padding}]`;
}

function frameOptions(ctx: FrameContext, key: string): Record<string, string> {
  const min = minFrameBox({ nodes: {}, edges: {} }, ctx, key);
  return { "elk.padding": frameElkPadding(ctx.rules.frame), "elk.nodeSize.constraints": "MINIMUM_SIZE", "elk.nodeSize.minimum": `(${min.w}, ${min.h})` };
}

/** The ELK node of `n`: a plain box, or (with `nested`) a compound node holding its members. */
function elkNode(n: DiagramNode, run: Run, ctx: FrameContext | undefined, children: Map<string, ElkNode[]>): ElkNode {
  const kids = children.get(n.key);
  if (!ctx || !kids) {
    const size = run.sizes.get(n.key) ?? nodeSize(n, run.guide, run.measure);
    return { id: n.key, width: size.w, height: size.h };
  }
  return { id: n.key, layoutOptions: frameOptions(ctx, n.key), children: kids };
}

/** Root children of the ELK graph; with frames, every member nested in its frame. */
function elkChildren(graph: LayoutGraph, run: Run, ctx: FrameContext | undefined): ElkNode[] {
  const parent = ctx?.tree.parent ?? new Map<string, string>();
  const children = new Map<string, ElkNode[]>((ctx?.tree.frames ?? []).map((f) => [f.key, []]));
  const byKey = new Map(graph.nodes.map((n) => [n.key, n]));
  // Deepest first, so a nested frame's children are complete before it is built.
  const order = [...graph.nodes].sort((a, b) => depth(parent, b.key) - depth(parent, a.key));
  const roots: ElkNode[] = [];
  for (const n of order) {
    const elk = elkNode(byKey.get(n.key)!, run, ctx, children);
    const owner = parent.get(n.key);
    (owner !== undefined && children.has(owner) ? children.get(owner)! : roots).push(elk);
  }
  const rank = new Map(graph.nodes.map((n, i) => [n.key, i]));
  const byModelOrder = (a: ElkNode, b: ElkNode) => rank.get(a.id)! - rank.get(b.id)!;
  for (const list of children.values()) list.sort(byModelOrder);
  return roots.sort(byModelOrder);
}

function depth(parent: ReadonlyMap<string, string>, key: string): number {
  let d = 0;
  for (let p = parent.get(key); p !== undefined; p = parent.get(p)) d++;
  return d;
}

function elkGraph(graph: LayoutGraph, run: Run, ctx: FrameContext | undefined): ElkNode {
  const options = elkOptions(run.guide);
  const font = run.guide.lines.label;
  return {
    id: "root",
    layoutOptions: ctx ? { ...options, ...COMPOUND_OPTIONS } : options,
    children: elkChildren(graph, run, ctx),
    edges: graph.edges.map((e) => ({
      id: e.key,
      sources: [e.source],
      targets: [e.target],
      labels: e.label ? [{ text: e.label, width: Math.ceil(run.measure(e.label, font)) + LABEL_PADDING, height: Math.ceil(font.size) + LABEL_PADDING }] : [],
    })),
  };
}

function sectionPoints(edge: ElkExtendedEdge): Point[] {
  const section = edge.sections?.[0];
  if (!section) return [];
  const raw = [section.startPoint, ...(section.bendPoints ?? []), section.endPoint];
  return normaliseRoute(raw.map((p) => [Math.round(p.x), Math.round(p.y)] as Point));
}

function convertEdge(elkEdge: ElkExtendedEdge, layout: Layout, edge: DiagramEdge, rules: LayoutRules): EdgeRoute {
  const source = layout.nodes[edge.source]!;
  const target = layout.nodes[edge.target]!;
  let points = sectionPoints(elkEdge);
  const fromElk = rules.lineShape === "orthogonal" && isCleanRoute(points, source, target, "orthogonal");
  if (!fromElk) points = routeBetween(source, target, laneOf(layout, edge.key), rules);
  if (!edge.label) return { points };
  return { points, label: (fromElk && elkLabelOffset(elkEdge, points)) || { ...DEFAULT_LABEL_OFFSET } };
}

/** The offset of ELK's label centre from the route's middle, or undefined if ELK placed no label. */
function elkLabelOffset(elkEdge: ElkExtendedEdge, points: Point[]): EdgeRoute["label"] {
  const label = elkEdge.labels?.[0];
  if (!label || label.x === undefined || label.y === undefined) return undefined;
  const [ax, ay] = labelAnchor(points);
  const cx = label.x + (label.width ?? 0) / 2;
  const cy = label.y + (label.height ?? 0) / 2;
  return { dx: Math.round(cx - ax), dy: Math.round(cy - ay) };
}

/** The synchronous bundled ELK, loaded only when no instance (e.g. a Web Worker) is given. */
async function bundledElk(): Promise<ElkLike> {
  const { default: ELK } = await import("elkjs/lib/elk.bundled.js");
  return new ELK();
}

function boxOf(child: ElkNode): Box {
  return { x: Math.round(child.x ?? 0), y: Math.round(child.y ?? 0), w: Math.round(child.width ?? 0), h: Math.round(child.height ?? 0) };
}

/** Every node box of the ELK result, nested ones included (root coordinates). */
function collectBoxes(node: ElkNode, into: Layout["nodes"]): void {
  for (const child of node.children ?? []) {
    into[child.id] = boxOf(child);
    collectBoxes(child, into);
  }
}

/** ELK edges by id; with hierarchy handling ELK may report an edge inside a compound node. */
function collectEdges(node: ElkNode, into: Map<string, ElkExtendedEdge>): void {
  for (const e of node.edges ?? []) into.set(e.id, e);
  for (const child of node.children ?? []) collectEdges(child, into);
}

/** Frame context of a graph with frames, or undefined without. */
function contextOf(graph: LayoutGraph, { measure, rules }: Run): FrameContext | undefined {
  const frames = graph.frames ?? EMPTY_FRAME_TREE;
  return frames.frames.length ? frameContext({ nodes: graph.nodes, edges: graph.edges, frames }, measure, rules) : undefined;
}

async function runElk(elk: ElkLike, graph: LayoutGraph, run: Run, ctx: FrameContext | undefined): Promise<ElkNode> {
  if (!ctx) return elk.layout(elkGraph(graph, run, undefined));
  try {
    return await elk.layout(elkGraph(graph, run, ctx));
  } catch {
    return elk.layout(elkGraph(graph, run, undefined)); // flat fallback; frames are grown below
  }
}

/** ELK's result for the whole graph: the bars are arranged in their grids, and their arrows routed to them. */
function toLayout(result: ElkNode, graph: LayoutGraph, ctx: FrameContext | undefined, rules: LayoutRules): Layout {
  const nodes: Layout["nodes"] = {};
  collectBoxes(result, nodes);
  const placed: Layout = { nodes, edges: {}, ...(ctx ? frameLists(ctx.tree, nodes) : {}) };
  const layout = ctx ? growGrids(placed, ctx) : placed;
  // Every edge key goes in first, so lanes of fallback routes are counted over all parallel edges.
  for (const edge of graph.edges) layout.edges[edge.key] = { points: [] };
  const byId = new Map<string, ElkExtendedEdge>();
  collectEdges(result, byId);
  for (const edge of graph.edges) layout.edges[edge.key] = convertEdge(byId.get(edge.key) ?? { id: edge.key, sources: [], targets: [] }, layout, edge, rules);
  return layout;
}

/** Lays out a graph with frames or grids: ELK sees the grids as blocks. */
async function layoutFramed(elk: ElkLike, graph: LayoutGraph, run: Run, ctx: FrameContext, current: Layout | undefined): Promise<Layout> {
  const blocks = gridBlocks(graph, ctx, current);
  const outer = blocks.tree.frames.length ? { ...ctx, tree: blocks.tree } : undefined;
  const result = await runElk(elk, blocks, { ...run, sizes: blocks.sizes }, outer);
  return growFrames(toLayout(result, graph, ctx, run.rules), ctx);
}

export async function autoLayout(graph: LayoutGraph, options: AutoLayoutOptions): Promise<Layout> {
  if (!graph.nodes.length) return { nodes: {}, edges: {} };
  const elk = options.elk ?? (await bundledElk());
  const run: Run = { guide: options.guide, measure: options.measure, rules: layoutRules(options.guide), sizes: new Map() };
  const ctx = contextOf(graph, run);
  if (ctx) return layoutFramed(elk, graph, run, ctx, options.current);
  return toLayout(await runElk(elk, graph, run, undefined), graph, undefined, run.rules);
}
