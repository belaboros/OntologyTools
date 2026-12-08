// placeNew (FR-18): keeps every known element where it is and places new nodes in the first free
// spot on a spiral around the centroid of their already placed neighbours (or right of the diagram
// when they have none). Kept routes stay as saved while their boxes do (spec 0016 FR-7); the others go
// through fitEdge, so a box that changed size keeps the bend points of its routes (spec 0007 FR-10) and its placed ends (spec 0023).
// New edges get a routeBetween route in a lane that is still free. Elements not in the graph are dropped.
// With frames (spec 0006 FR-8) a member that is new or lies outside goes inside its kept frame, new frames are fitted around
// their members, and frames grow to keep their members inside (place-frames.ts). The bars and headings of a
// grid are never placed: they are arranged in their grid (spec 0021, spec 0022).
import { nodeSize, type DesignGuide, type TextMeasurer } from "../guide/index.ts";
import { EMPTY_FRAME_TREE, treeKinds, type Box, type BoxKind, type DiagramEdge, type DiagramNode, type EdgeRoute, type FrameTree, type Layout, type Point } from "../model/index.ts";
import { fitEdge, frameContext, growGrids, isCleanRoute, isSettled, laneOf, layoutRules, outlinesOf, routeBetween, type FrameContext, type LayoutRules, type RouteContext } from "../layout/index.ts";
import { DEFAULT_LABEL_OFFSET } from "./elk.ts";
import type { Near } from "./former-bars.ts";
import { applyMemberships, type Release } from "./memberships.ts";
import { frameLists, grownBoxes, placeNewFrames, spotInFrame } from "./place-frames.ts";
import { bounds, MARGIN, spiralSpot } from "./spots.ts";

/** Lanes a new edge tries before it accepts a line that another edge uses. */
const MAX_LANES = 40;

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

export interface PlaceOptions {
  guide: DesignGuide;
  measure: TextMeasurer;
  /** Boxes as saved, before resizing to the guide. Default: the kept boxes. */
  savedNodes?: Layout["nodes"];
  /** Shapes whose membership was dropped; they move out of their former frame (spec 0019 FR-12). */
  released?: readonly Release[];
  /** Where to look for a free spot for a shape without a box (former bars); these are placed first. */
  near?: Near;
}

type Graph = { nodes: DiagramNode[]; edges: DiagramEdge[]; frames?: FrameTree };

/** What is drawn as a frame, grid or bar. */
type Kinds = ReadonlyMap<string, BoxKind>;

/** A free spot for a new box near its neighbours (or right of the diagram). */
function freeSpot(graph: Graph, key: string, size: { w: number; h: number }, nodes: Layout["nodes"], near?: Near): Box {
  const placed = Object.values(nodes);
  const centroid = near?.get(key) ?? neighbourCentroid(key, graph.edges, nodes);
  const { right, top } = bounds(placed);
  const [cx, cy] = centroid ?? [right + MARGIN * 2 + size.w / 2, top + size.h / 2];
  return spiralSpot(cx, cy, size, placed);
}

function placeNode(graph: Graph, n: DiagramNode, nodes: Layout["nodes"], options: PlaceOptions, ctx: FrameContext | undefined): Box {
  const size = nodeSize(n, options.guide, options.measure);
  const inFrame = spotInFrame(ctx, n.key, nodes);
  if (inFrame?.centre) return spiralSpot(inFrame.centre[0], inFrame.centre[1], size, inFrame.obstacles);
  return freeSpot(graph, n.key, size, nodes, options.near);
}

function contextOf(graph: Graph, measure: TextMeasurer, rules: LayoutRules): FrameContext | undefined {
  const frames = graph.frames;
  return frames?.frames.length ? frameContext({ nodes: graph.nodes, edges: graph.edges, frames }, measure, rules) : undefined;
}

/** The kept boxes of the graph's nodes, with the bars of kept grids arranged and shapes moved in and out of kept frames (spec 0019). */
function keptLayout(graph: Graph, kept: Layout, options: PlaceOptions, ctx: FrameContext | undefined): Layout {
  const nodes: Layout["nodes"] = {};
  for (const n of graph.nodes) if (kept.nodes[n.key]) nodes[n.key] = kept.nodes[n.key]!;
  const layout: Layout = { nodes, edges: kept.edges };
  return ctx ? applyMemberships(growGrids(layout, ctx), ctx, { entered: [], released: options.released ?? [] }) : layout;
}

/** The plain shapes of a graph, those with a place to start from first. */
function shapesToPlace(graph: Graph, kinds: Kinds, near: Near = new Map()): DiagramNode[] {
  const shapes = graph.nodes.filter((n) => !kinds.has(n.key));
  const byKey = new Map(shapes.map((n) => [n.key, n]));
  return [...[...near.keys()].flatMap((key) => byKey.get(key) ?? []), ...shapes.filter((n) => !near.has(n.key))];
}

function placeNodes(graph: Graph, kept: Layout, options: PlaceOptions, ctx: FrameContext | undefined, kinds: Kinds): Layout["nodes"] {
  const nodes = { ...kept.nodes };
  for (const n of shapesToPlace(graph, kinds, options.near)) {
    if (!nodes[n.key]) nodes[n.key] = placeNode(graph, n, nodes, options, ctx);
  }
  if (!ctx) return nodes;
  placeNewFrames(ctx, nodes, (key, size, current) => freeSpot(graph, key, size, current, options.near));
  return grownBoxes(ctx, nodes);
}

const sameBox = (a: Box | undefined, b: Box) => a !== undefined && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

/** What a kept route is compared with. */
interface Saved {
  nodes: Layout["nodes"];
  kinds: Kinds;
}

/** True if the box at an end is as saved. A layout file has no boxes of bars; then the route alone decides. */
const isAsSaved = ({ nodes, kinds }: Saved, key: string, box: Box) => sameBox(nodes[key], box) || (!nodes[key] && kinds.get(key) === "bar");

/** True if a route needs no fitting. With a placed end a line may cross its own shape, so it need not be clean (spec 0023). */
function stillFits(layout: Layout, edge: DiagramEdge, { points, placed }: EdgeRoute, ctx: RouteContext): boolean {
  return placed ? isSettled(layout, edge.key, ctx) : isCleanRoute(points, layout.nodes[edge.source]!, layout.nodes[edge.target]!, ctx.rules.lineShape);
}

/**
 * The kept route of an edge in `layout`: as saved when both its boxes are as saved and it still fits (spec 0016
 * FR-7), so a new parallel edge does not shift it. Otherwise it is fitted to its boxes; its bend points stay.
 */
function keptRoute(layout: Layout, edge: DiagramEdge, saved: Saved, ctx: RouteContext): EdgeRoute {
  const kept = layout.edges[edge.key]!;
  const unchanged = [edge.source, edge.target].every((key) => isAsSaved(saved, key, layout.nodes[key]!));
  return unchanged && stillFits(layout, edge, kept, ctx) ? kept : fitEdge(layout, edge.key, ctx);
}

/** True if two routes run along the same line, in either direction; ends may differ by rounding (1 px). */
function sameLine(a: readonly Point[], b: readonly Point[]): boolean {
  if (a.length !== b.length) return false;
  const near = (p: Point, q: Point) => Math.abs(p[0] - q[0]) <= 1 && Math.abs(p[1] - q[1]) <= 1;
  return a.every((p, i) => near(p, b[i]!)) || a.every((p, i) => near(p, b[b.length - 1 - i]!));
}

/** The route of a new edge: its usual lane, or the first one after it whose line no other edge uses. */
function newRoute(layout: Layout, edge: DiagramEdge, { rules }: RouteContext): Point[] {
  const source = layout.nodes[edge.source]!;
  const target = layout.nodes[edge.target]!;
  const first = laneOf(layout, edge.key);
  const used = Object.values(layout.edges).map((route) => route.points);
  for (let lane = first; lane < first + MAX_LANES; lane++) {
    const points = routeBetween(source, target, lane, rules);
    if (!used.some((other) => sameLine(points, other))) return points;
  }
  return routeBetween(source, target, first, rules); // boxes too small for another line
}

/** Every edge of the graph with a route: the kept ones first, so a new edge avoids the lines they settle on. */
function routed(graph: Graph, unrouted: Layout, kept: Layout["edges"], saved: Saved, ctx: RouteContext): Layout {
  const layout: Layout = { ...unrouted, edges: {} };
  for (const e of graph.edges) layout.edges[e.key] = kept[e.key] ?? { points: [] };
  for (const e of graph.edges) {
    if (kept[e.key]) layout.edges[e.key] = keptRoute(layout, e, saved, ctx);
  }
  for (const e of graph.edges) {
    if (kept[e.key]) continue;
    const points = newRoute(layout, e, ctx);
    layout.edges[e.key] = e.label ? { points, label: { ...DEFAULT_LABEL_OFFSET } } : { points };
  }
  return layout;
}

export function placeNew(graph: Graph, saved: Layout, options: PlaceOptions): Layout {
  const rules = layoutRules(options.guide);
  const ctx = contextOf(graph, options.measure, rules);
  const kept = keptLayout(graph, saved, options, ctx);
  const tree = ctx?.tree ?? EMPTY_FRAME_TREE;
  const kinds = treeKinds(tree);
  const nodes = placeNodes(graph, kept, options, ctx, kinds);
  const routes: RouteContext = ctx ?? { rules, outlineOf: outlinesOf({ nodes: graph.nodes, frames: tree }, rules) };
  return routed(graph, { nodes, edges: {}, ...frameLists(tree, nodes) }, kept.edges, { nodes: options.savedNodes ?? saved.nodes, kinds }, routes);
}
