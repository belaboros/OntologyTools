// Visible shapes and edges with their layout -> the cells of one draw.io graph model (spec 0003
// FR-10 - FR-14), as fixed in drawio-paste-reference.md "Cells": coordinates shifted to start at
// 0, vertices with the editor's boxes, connectors with fixed exit/entry points and the inner route
// points as waypoints, labels as child cells at the editor's label position.
import type { Box, DiagramEdge, DiagramNode, EdgeRoute, Layout, Level, Point } from "../model/index.ts";
import { labelPosition, routeLength } from "../layout/index.ts";
import { EDGE_LABEL_STYLE, edgeStyle, vertexStyle, type ExitEntry } from "./styles.ts";
import { labelText, writeXml, type XmlElement } from "./xml.ts";

export interface DrawioPart {
  nodes: readonly DiagramNode[];
  edges: readonly DiagramEdge[];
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
}

const str = (n: number) => String(n);
const attrs = (record: Record<string, string>) => Object.entries(record);

/** The unrounded point at half the route's length (labelAnchor before rounding). */
function midpoint(points: readonly Point[]): Point {
  let remaining = routeLength(points) / 2;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1]!;
    const [x1, y1] = points[i]!;
    const length = Math.abs(x1 - x0) + Math.abs(y1 - y0);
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

function vertexCell({ node, box, id }: Placed, [ox, oy]: Point): XmlElement {
  const geometry: XmlElement = { tag: "mxGeometry", attrs: attrs({ x: str(box.x - ox), y: str(box.y - oy), width: str(box.w), height: str(box.h), as: "geometry" }) };
  const cell: XmlElement = { tag: "mxCell", attrs: attrs({ style: vertexStyle(node.kind), vertex: "1", parent: "1" }), children: [geometry] };
  return { tag: "object", attrs: attrs({ id, label: labelText(node.label), iri: node.iri, kind: node.kind, level: str(node.level) }), children: [cell] };
}

const edgeLevel = (edge: DiagramEdge, source: Placed, target: Placed): Level => Math.max(source.node.level, target.node.level, edge.level ?? 1) as Level;

function labelCell(id: string, edge: DiagramEdge, route: EdgeRoute): XmlElement {
  const [mx, my] = midpoint(route.points);
  const [lx, ly] = labelPosition(route);
  const offset: XmlElement = { tag: "mxPoint", attrs: attrs({ x: str(lx - mx), y: str(ly - my), as: "offset" }) };
  const geometry: XmlElement = { tag: "mxGeometry", attrs: attrs({ relative: "1", as: "geometry" }), children: [offset] };
  return { tag: "mxCell", attrs: attrs({ id: `${id}-label`, value: labelText(edge.label), style: EDGE_LABEL_STYLE, vertex: "1", connectable: "0", parent: id }), children: [geometry] };
}

interface EdgeInput {
  id: string;
  edge: DiagramEdge;
  route: EdgeRoute;
  source: Placed;
  target: Placed;
}

function connectorCells({ id, edge, route, source, target }: EdgeInput, [ox, oy]: Point): XmlElement[] {
  const inner = route.points.slice(1, -1).map(([x, y]): XmlElement => ({ tag: "mxPoint", attrs: attrs({ x: str(x - ox), y: str(y - oy) }) }));
  const geometry: XmlElement = { tag: "mxGeometry", attrs: attrs({ relative: "1", as: "geometry" }), children: inner.length ? [{ tag: "Array", attrs: [["as", "points"]], children: inner }] : [] };
  const style = edgeStyle(edge.kind, exitEntry(route.points, source.box, target.box));
  const cell: XmlElement = { tag: "mxCell", attrs: attrs({ style, edge: "1", parent: "1", source: source.id, target: target.id }), children: [geometry] };
  const data = { id, label: "", iri: edge.predicate, kind: edge.kind, level: str(edgeLevel(edge, source, target)), "source-iri": edge.source, "target-iri": edge.target };
  const object: XmlElement = { tag: "object", attrs: attrs(data), children: [cell] };
  return edge.label ? [object, labelCell(id, edge, route)] : [object];
}

/** Shapes with a box, in drawing order, with their ids n1, n2, … */
function placeNodes(part: DrawioPart): Placed[] {
  const placed: Placed[] = [];
  for (const node of part.nodes) {
    const box = part.layout.nodes[node.key];
    if (box) placed.push({ node, box, id: `n${placed.length + 1}` });
  }
  return placed;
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

export function toDrawio(part: DrawioPart): DrawioResult {
  const placed = placeNodes(part);
  const edges = placeEdges(part, new Map(placed.map((p) => [p.node.key, p])));
  const shift = origin(placed, edges.map((e) => e.route));
  const cells: XmlElement[] = [
    { tag: "mxCell", attrs: [["id", "0"]] },
    { tag: "mxCell", attrs: [["id", "1"], ["parent", "0"]] },
    ...edges.flatMap((e) => connectorCells(e, shift)),
    ...placed.map((p) => vertexCell(p, shift)),
  ];
  const xml = writeXml({ tag: "mxGraphModel", children: [{ tag: "root", children: cells }] });
  return { xml, shapes: placed.length, edges: edges.length };
}

export const toDrawioXml = (part: DrawioPart): string => toDrawio(part).xml;
