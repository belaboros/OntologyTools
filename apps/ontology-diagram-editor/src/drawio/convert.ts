// Visible shapes and edges with their layout -> the cells of one draw.io graph model (spec 0003
// FR-10 - FR-14), as fixed in drawio-paste-reference.md "Cells": coordinates shifted to start at
// 0, vertices with the editor's boxes, connectors with fixed exit/entry points and the inner route
// points as waypoints, labels as child cells at the editor's label position. Copied frames (spec 0006
// FR-13) are container cells, written first (outer first); a copied member or nested frame is their
// child with geometry relative to the frame; a member copied without its frame is a plain shape.
// A copied grid (spec 0021 FR-17) is a container too, directly followed by its class names or class shapes
// (spec 0022 FR-14), bars and dots.
// Every style comes from the design guide (spec 0007 FR-9), and shapes carry their text lines.
import { edgeLook, frameLook, shapeKind, type DesignGuide, type FontSpec, type TextMeasurer } from "../guide/index.ts";
import { EMPTY_FRAME_TREE, frameTypeLine, headingsOf, nodeLines, type Box, type DiagramEdge, type DiagramNode, type EdgeRoute, type FrameTree, type GridDirection, type Layout, type Level, type Point } from "../model/index.ts";
import { fitEdge, frameContext, gridAreas, labelPosition, layoutRules, outlinesOf, routeLength } from "../layout/index.ts";
import { axisCells, barsOf, dotCells, headingDirections, looseHeadings, type Bar, type CopiedGrid } from "./grid.ts";
import { barStyle, cellValue, edgeLabelStyle, edgeStyle, frameStyle, turnedStyle, vertexStyle, type ExitEntry } from "./styles.ts";
import { labelText, writeXml, type XmlElement } from "./xml.ts";

export interface DrawioPart {
  nodes: readonly DiagramNode[];
  edges: readonly DiagramEdge[];
  /** The frame tree of the shown level (visibleGraph); absent: no frames. */
  frames?: FrameTree | undefined;
  /** All shapes of the shown level, for the names of a grid's classes; absent: the copied ones. */
  shown?: readonly DiagramNode[] | undefined;
  layout: Layout;
}

export interface DrawioResult {
  xml: string;
  /** Number of vertices and connectors written. */
  shapes: number;
  edges: number;
}

interface Placed {
  node: DiagramNode;
  box: Box;
  id: string;
  /** Copied frames only: drawn as a container. */
  frame?: true;
  /** A bar whose grid is copied too. */
  bar?: Bar;
  /** A class shape whose grid is copied too: over its columns or beside its rows. */
  heading?: GridDirection;
  /** The copied frame or grid this cell is a child of. */
  parent?: Placed;
}

const str = (n: number) => String(n);
const attrs = (record: Record<string, string>) => Object.entries(record);

/** The unrounded point at half the route's length (labelAnchor before rounding; Euclidean, as there). */
function midpoint(points: readonly Point[]): Point {
  let remaining = routeLength(points) / 2;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1]!;
    const [x1, y1] = points[i]!;
    const length = Math.hypot(x1 - x0, y1 - y0);
    if (remaining <= length && length > 0) return [x0 + ((x1 - x0) * remaining) / length, y0 + ((y1 - y0) * remaining) / length];
    remaining -= length;
  }
  return points.at(-1) ?? [0, 0];
}

const fraction = (value: number, start: number, size: number) => (size > 0 ? (value - start) / size : 0.5);

function exitEntry(points: readonly Point[], source: Box, target: Box): ExitEntry {
  const [x0, y0] = points[0]!;
  const [xn, yn] = points[points.length - 1]!;
  return { exitX: fraction(x0, source.x, source.w), exitY: fraction(y0, source.y, source.h), entryX: fraction(xn, target.x, target.w), entryY: fraction(yn, target.y, target.h) };
}

/** The smallest x and y over the copied boxes and route points. */
function origin(placed: readonly Placed[], routes: readonly EdgeRoute[]): Point {
  const xs = [...placed.map((p) => p.box.x), ...routes.flatMap((r) => r.points.map((p) => p[0]))];
  const ys = [...placed.map((p) => p.box.y), ...routes.flatMap((r) => r.points.map((p) => p[1]))];
  return xs.length ? [Math.min(...xs), Math.min(...ys)] : [0, 0];
}

/** The text lines and their fonts of a shape: a frame's name and type line, a bar's name, a node's lines (FR-4). */
function textOf({ node, frame, bar }: Placed, guide: DesignGuide): { lines: string[]; fonts: readonly FontSpec[] } {
  if (bar) return { lines: [labelText(node.label)], fonts: [guide.shapes.grid[bar.kind].text] };
  if (frame) return { lines: [node.label, frameTypeLine(node)].map(labelText), fonts: frameLook(guide, node.kind).text };
  return { lines: nodeLines(node).map(labelText), fonts: guide.shapes[node.kind].text };
}

function styleOf({ node, box, frame, bar, heading }: Placed, lines: number, guide: DesignGuide): string {
  if (bar) return barStyle(guide, bar.kind, box, bar.name);
  if (heading === "rows") return turnedStyle(guide, node.kind, lines, box.w);
  return frame ? frameStyle(guide, node.kind, box.h) : vertexStyle(guide, node.kind, lines, box.h);
}

function vertexCell(placed: Placed, shift: Point, guide: DesignGuide): XmlElement {
  const { node, box, id, parent } = placed;
  // A child's geometry is relative to its container; a top-level cell's to the copy's origin.
  const [ox, oy] = parent ? [parent.box.x, parent.box.y] : shift;
  const geometry: XmlElement = { tag: "mxGeometry", attrs: attrs({ x: str(box.x - ox), y: str(box.y - oy), width: str(box.w), height: str(box.h), as: "geometry" }) };
  const text = textOf(placed, guide);
  const cell: XmlElement = { tag: "mxCell", attrs: attrs({ style: styleOf(placed, text.lines.length, guide), vertex: "1", parent: parent?.id ?? "1" }), children: [geometry] };
  const label = cellValue(text.lines, text.fonts);
  return { tag: "object", attrs: attrs({ id, label, iri: node.iri, kind: node.kind, level: str(node.level) }), children: [cell] };
}

const edgeLevel = (edge: DiagramEdge, source: Placed, target: Placed): Level => Math.max(source.node.level, target.node.level, edge.level ?? 1) as Level;

function labelCell(id: string, edge: DiagramEdge, route: EdgeRoute, style: string): XmlElement {
  const [mx, my] = midpoint(route.points);
  const [lx, ly] = labelPosition(route);
  const offset: XmlElement = { tag: "mxPoint", attrs: attrs({ x: str(lx - mx), y: str(ly - my), as: "offset" }) };
  const geometry: XmlElement = { tag: "mxGeometry", attrs: attrs({ relative: "1", as: "geometry" }), children: [offset] };
  return { tag: "mxCell", attrs: attrs({ id: `${id}-label`, value: labelText(edge.label), style, vertex: "1", connectable: "0", parent: id }), children: [geometry] };
}

interface EdgeInput {
  id: string;
  edge: DiagramEdge;
  route: EdgeRoute;
  source: Placed;
  target: Placed;
}

function connectorCells({ id, edge, route, source, target }: EdgeInput, [ox, oy]: Point, guide: DesignGuide): XmlElement[] {
  const inner = route.points.slice(1, -1).map(([x, y]): XmlElement => ({ tag: "mxPoint", attrs: attrs({ x: str(x - ox), y: str(y - oy) }) }));
  const geometry: XmlElement = { tag: "mxGeometry", attrs: attrs({ relative: "1", as: "geometry" }), children: inner.length ? [{ tag: "Array", attrs: [["as", "points"]], children: inner }] : [] };
  // The edge takes its source shape's line colour (FR-3): a copied frame's or bar's if the source is one.
  const look = edgeLook(guide, edge.kind, source.bar?.kind ?? shapeKind(source.node.kind, !!source.frame));
  const style = edgeStyle(guide, look, exitEntry(route.points, source.box, target.box));
  const cell: XmlElement = { tag: "mxCell", attrs: attrs({ style, edge: "1", parent: "1", source: source.id, target: target.id }), children: [geometry] };
  const data = { id, label: "", iri: edge.predicate, kind: edge.kind, level: str(edgeLevel(edge, source, target)), "source-iri": edge.source, "target-iri": edge.target };
  const object: XmlElement = { tag: "object", attrs: attrs(data), children: [cell] };
  return edge.label ? [object, labelCell(id, edge, route, edgeLabelStyle(guide.lines.label, look.color))] : [object];
}

/** Shapes with a box, in drawing order, with their ids n1, n2, …; copied frames marked, children linked. */
function placeNodes(part: DrawioPart, loose: ReadonlyMap<string, Box>): Placed[] {
  const frames = new Set(part.frames?.frames.map((f) => f.key) ?? []);
  const placed: Placed[] = [];
  for (const node of part.nodes) {
    const box = loose.get(node.key) ?? part.layout.nodes[node.key];
    if (!box) continue;
    const p: Placed = { node, box, id: `n${placed.length + 1}` };
    if (frames.has(node.key)) p.frame = true;
    placed.push(p);
  }
  linkParents(placed, part.frames);
  return placed;
}

/** Makes each cell a child of its frame when that frame is copied too. */
function linkParents(placed: Placed[], frames: FrameTree | undefined): void {
  if (!frames) return;
  const byKey = new Map(placed.map((p) => [p.node.key, p]));
  for (const p of placed) {
    const owner = frames.parent.get(p.node.key);
    const parent = owner === undefined ? undefined : byKey.get(owner);
    if (parent?.frame) p.parent = parent;
  }
}

/** Copied frames, outer first (by the tree's order), so every container precedes its children. */
function framesFirst(part: DrawioPart, placed: readonly Placed[]): Placed[] {
  const byKey = new Map(placed.filter((p) => p.frame).map((p) => [p.node.key, p]));
  return (part.frames?.frames ?? []).flatMap((f) => (byKey.has(f.key) ? [byKey.get(f.key)!] : []));
}

/** The edges at class shapes that got another box and their plain outline, with their ends fitted to it. */
function refitted(inputs: readonly EdgeInput[], loose: ReadonlyMap<string, Box>, part: DrawioPart, guide: DesignGuide): EdgeInput[] {
  if (!loose.size) return [...inputs];
  const rules = layoutRules(guide);
  const layout: Layout = { ...part.layout, nodes: { ...part.layout.nodes, ...Object.fromEntries(loose) } };
  const nodes = [...part.nodes];
  const plain = outlinesOf({ nodes, frames: EMPTY_FRAME_TREE }, rules);
  const shown = outlinesOf({ nodes, frames: part.frames ?? EMPTY_FRAME_TREE }, rules);
  const ctx = { rules, outlineOf: (key: string) => (loose.has(key) ? plain(key) : shown(key)) };
  return inputs.map((input) => (loose.has(input.edge.source) || loose.has(input.edge.target) ? { ...input, route: fitEdge(layout, input.edge.key, ctx) } : input));
}

/** Edges with a route and both ends placed, in drawing order, with their ids e1, e2, … */
function placeEdges(part: DrawioPart, byKey: ReadonlyMap<string, Placed>): EdgeInput[] {
  const inputs: EdgeInput[] = [];
  for (const edge of part.edges) {
    const route = part.layout.edges[edge.key];
    const source = byKey.get(edge.source);
    const target = byKey.get(edge.target);
    if (route && route.points.length >= 2 && source && target) inputs.push({ id: `e${inputs.length + 1}`, edge, route, source, target });
  }
  return inputs;
}

/** The copied grids by owner; marks their bars and headings. */
function placeGrids(part: DrawioPart, placed: readonly Placed[], guide: DesignGuide, measure: TextMeasurer): Map<string, CopiedGrid> {
  const frames = part.frames ?? EMPTY_FRAME_TREE;
  const context = frameContext({ nodes: [...(part.shown ?? part.nodes)], edges: [], frames }, measure, layoutRules(guide));
  const grids = new Map<string, CopiedGrid>();
  for (const { key, grid } of frames.frames) {
    const owner = grid && placed.find((p) => p.node.key === key);
    if (owner) grids.set(key, { id: owner.id, box: owner.box, grid, areas: gridAreas(owner.box, context, key) });
  }
  const bars = new Map([...grids.values()].flatMap((g) => [...barsOf(g)]));
  const headings = new Map([...grids.values()].flatMap((g) => [...headingDirections(g)]));
  for (const p of placed) {
    const bar = bars.get(p.node.key);
    const heading = headings.get(p.node.key);
    if (bar) p.bar = bar;
    if (heading) p.heading = heading;
  }
  return grids;
}

/** The cells inside a grid from back to front: class names or class shapes, columns, rows, dots. */
function insideGrid(grid: CopiedGrid, part: DrawioPart, byKey: ReadonlyMap<string, Placed>, guide: DesignGuide): XmlElement[] {
  const label = (key: string) => (part.shown ?? part.nodes).find((n) => n.key === key)?.label ?? key;
  const shapes = [...headingsOf(grid.grid), ...grid.grid.columns, ...grid.grid.rows].flatMap((key) => byKey.get(key) ?? []);
  return [...axisCells(grid, label, guide), ...shapes.map((p) => vertexCell(p, [0, 0], guide)), ...dotCells(grid, part.layout, guide)];
}

/**
 * `measure` is needed only for grids: the widths of their names decide where the names stand, as in the editor,
 * and the size of a class shape copied without its grid.
 */
export function toDrawio(part: DrawioPart, guide: DesignGuide, measure: TextMeasurer = () => 0): DrawioResult {
  const loose = looseHeadings(part.frames ?? EMPTY_FRAME_TREE, part.nodes, part.layout, guide, measure);
  const placed = placeNodes(part, loose);
  const grids = placeGrids(part, placed, guide, measure);
  const byKey = new Map(placed.map((p) => [p.node.key, p]));
  const inside = (key: string) => {
    const grid = grids.get(key);
    return grid ? insideGrid(grid, part, byKey, guide) : [];
  };
  const edges = refitted(placeEdges(part, byKey), loose, part, guide);
  const shift = origin(placed, edges.map((e) => e.route));
  const cells: XmlElement[] = [
    { tag: "mxCell", attrs: [["id", "0"]] },
    { tag: "mxCell", attrs: [["id", "1"], ["parent", "0"]] },
    ...framesFirst(part, placed).flatMap((p) => [vertexCell(p, shift, guide), ...inside(p.node.key)]),
    ...edges.flatMap((e) => connectorCells(e, shift, guide)),
    ...placed.filter((p) => !p.frame && !p.bar && !p.heading).map((p) => vertexCell(p, shift, guide)),
  ];
  const xml = writeXml({ tag: "mxGraphModel", children: [{ tag: "root", children: cells }] });
  return { xml, shapes: placed.length, edges: edges.length };
}

export const toDrawioXml = (part: DrawioPart, guide: DesignGuide): string => toDrawio(part, guide).xml;
