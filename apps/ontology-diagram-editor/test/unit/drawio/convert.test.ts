// @vitest-environment jsdom
// Spec 0003 T5: visible shapes and edges with their layout -> draw.io graph-model XML
// (AC-3 conversion, AC-9, AC-10, AC-12, AC-15 determinism).
import { describe, expect, it } from "vitest";
import { pointOfEnd } from "@diagram-layout/edge-layouter";
import { toDrawioXml } from "../../../src/drawio/index.ts";
import { fitEdges, labelPosition, layoutRules, outlinesOf } from "../../../src/layout/index.ts";
import { EMPTY_FRAME_TREE, edgeKey, nodeLines, visibleGraph, type DiagramEdge, type DiagramNode, type Layout, type Point } from "../../../src/model/index.ts";
import { currentLayout } from "../../../src/session/index.ts";
import { levelLayout, readDocument } from "../../../src/codec/index.ts";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NS, opened } from "../session/helpers.ts";
import { readModel, styleMap, valueLines, type Connector, type Vertex } from "./helpers.ts";
import { VARIANT_B } from "../../support/guide.ts";

const RDFS_SUBCLASS = "http://www.w3.org/2000/01/rdf-schema#subClassOf";
const EPS = 1e-9;

/** The unrounded point at half the route's length. */
function midpoint(points: readonly Point[]): Point {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i]![0], p[1] - points[i]![1]));
  let remaining = lengths.reduce((sum, length) => sum + length, 0) / 2;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1]!;
    const [x1, y1] = points[i]!;
    const length = lengths[i - 1]!;
    if (remaining <= length && length > 0) return [x0 + ((x1 - x0) * remaining) / length, y0 + ((y1 - y0) * remaining) / length];
    remaining -= length;
  }
  return points.at(-1)!;
}

async function acmeLevel1() {
  const s = await opened();
  const visible = visibleGraph(s.graph!, 1);
  const layout = currentLayout(s);
  return { ...visible, layout };
}

function checkConnector(c: Connector, edge: DiagramEdge, layout: Layout, byId: Map<string, Vertex>, shift: Point) {
  const route = layout.edges[edge.key]!.points;
  const src = byId.get(c.source)!;
  const tgt = byId.get(c.target)!;
  expect(src.data.iri).toBe(edge.source);
  expect(tgt.data.iri).toBe(edge.target);
  const [x0, y0] = route[0]!;
  const [xn, yn] = route.at(-1)!;
  expect(Math.abs(src.x + Number(c.style.exitX) * src.w - (x0 - shift[0]))).toBeLessThan(EPS);
  expect(Math.abs(src.y + Number(c.style.exitY) * src.h - (y0 - shift[1]))).toBeLessThan(EPS);
  expect(Math.abs(tgt.x + Number(c.style.entryX) * tgt.w - (xn - shift[0]))).toBeLessThan(EPS);
  expect(Math.abs(tgt.y + Number(c.style.entryY) * tgt.h - (yn - shift[1]))).toBeLessThan(EPS);
  expect(c.style).toMatchObject({ exitPerimeter: "0", entryPerimeter: "0", edgeStyle: "none" });
  expect(c.points).toEqual(route.slice(1, -1).map(([x, y]) => [x - shift[0], y - shift[1]]));
  if (!edge.label) return expect(c.label).toBeUndefined();
  const shifted = route.map(([x, y]) => [x - shift[0], y - shift[1]] as Point);
  const [mx, my] = midpoint(shifted);
  const [lx, ly] = labelPosition(layout.edges[edge.key]!);
  expect(c.label?.value).toBe(edge.label);
  expect(Math.abs(mx + c.label!.dx - (lx - shift[0]))).toBeLessThan(EPS);
  expect(Math.abs(my + c.label!.dy - (ly - shift[1]))).toBeLessThan(EPS);
}

describe("toDrawioXml: acme-v2 at level 1", async () => {
  const part = await acmeLevel1();
  const xml = toDrawioXml(part, VARIANT_B);
  const model = readModel(xml);
  const vertexOf = new Map(model.vertices.map((v) => [v.data.iri!, v]));
  const byId = new Map(model.vertices.map((v) => [v.id, v]));

  it("one vertex per shape and one connector per edge, edges before vertices, ids in drawing order", () => {
    expect(model.vertices).toHaveLength(part.nodes.length);
    expect(model.connectors).toHaveLength(part.edges.length);
    expect(model.order).toEqual([...part.edges.map((_, i) => `e${i + 1}`), ...part.nodes.map((_, i) => `n${i + 1}`)]);
    expect(xml.startsWith('<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>')).toBe(true);
  });

  it("AC-9: vertex positions keep pairwise differences; size and label equal the editor's", () => {
    const [first, ...rest] = part.nodes;
    const a = part.layout.nodes[first!.key]!;
    const va = vertexOf.get(first!.key)!;
    for (const node of rest) {
      const b = part.layout.nodes[node.key]!;
      const vb = vertexOf.get(node.key)!;
      expect([vb.x - va.x, vb.y - va.y]).toEqual([b.x - a.x, b.y - a.y]);
      expect([vb.w, vb.h]).toEqual([b.w, b.h]);
      expect(valueLines(vb.data.label!)[0]).toBe(node.label.replace(/\n/g, " "));
      expect(valueLines(vb.data.label!)).toEqual(nodeLines(node).map((l) => l.replace(/\n/g, " ")));
    }
  });

  it("shifts coordinates so the smallest x and y over shapes and route points is 0", () => {
    const xs = [...model.vertices.map((v) => v.x), ...model.connectors.flatMap((c) => c.points.map((p) => p[0]))];
    const ys = [...model.vertices.map((v) => v.y), ...model.connectors.flatMap((c) => c.points.map((p) => p[1]))];
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
  });

  it("AC-10: connector source/target, exit/entry × box = route ends, waypoints = inner route points, label at the editor's label centre", () => {
    const first = part.nodes[0]!;
    const shift: Point = [part.layout.nodes[first.key]!.x - vertexOf.get(first.key)!.x, part.layout.nodes[first.key]!.y - vertexOf.get(first.key)!.y];
    part.edges.forEach((edge, i) => checkConnector(model.connectors[i]!, edge, part.layout, byId, shift));
  });

  it("AC-12: :PlatformService has iri, kind=class, level=1; every connector has iri, kind, level, source-iri, target-iri", () => {
    expect(vertexOf.get(`${NS}PlatformService`)?.data).toMatchObject({ iri: `${NS}PlatformService`, kind: "class", level: "1" });
    for (const [i, c] of model.connectors.entries()) {
      const edge = part.edges[i]!;
      expect(c.data).toMatchObject({ iri: edge.predicate, kind: edge.kind, level: "1", "source-iri": edge.source, "target-iri": edge.target, label: "" });
    }
  });

  it("AC-15: the same input twice gives identical text", () => {
    expect(toDrawioXml(part, VARIANT_B)).toBe(xml);
  });
});

describe("toDrawioXml: hand-built routes", () => {
  const node = (key: string, level: DiagramNode["level"] = 1): DiagramNode => ({ key, kind: "class", label: key, iri: key, level });
  const edge = ([kind, s, p, t]: [DiagramEdge["kind"], string, string, string], label: string, level?: DiagramEdge["level"]): DiagramEdge =>
    ({ key: edgeKey(kind, s, p, t), kind, source: s, target: t, predicate: p, label, definedBy: s, ...(level ? { level } : {}) });
  const A = "http://x/A";
  const B = "http://x/B";
  const C = "http://x/C";
  const straight = edge(["subclass", A, RDFS_SUBCLASS, B], "");
  const p1 = edge(["property", A, "http://x/p", B], "p", 2);
  const p2 = edge(["property", A, "http://x/q", B], "q");
  const loop = edge(["property", A, "http://x/self", A], "self");
  const layout: Layout = {
    nodes: { [A]: { x: 100, y: 50, w: 60, h: 30 }, [B]: { x: 100, y: 200, w: 60, h: 30 }, [C]: { x: 300, y: 50, w: 60, h: 30 } },
    edges: {
      [straight.key]: { points: [[130, 80], [130, 200]] },
      [p1.key]: { points: [[110, 80], [110, 140], [90, 140], [90, 215], [100, 215]], label: { dx: 5, dy: -8 } },
      [p2.key]: { points: [[150, 80], [150, 200]], label: { dx: 0, dy: 0 } },
      [loop.key]: { points: [[160, 60], [180, 60], [180, 30], [140, 30], [140, 50]] },
    },
  };
  const nodes = [node(A), node(B, 3), node(C)];
  const edges = [straight, p1, p2, loop];
  const model = readModel(toDrawioXml({ nodes, edges, layout }, VARIANT_B));
  const byId = new Map(model.vertices.map((v) => [v.id, v]));
  const shift: Point = [90, 30];

  it("a straight route has no waypoints; parallel edges and a self-loop keep their own routes and labels", () => {
    edges.forEach((e, i) => checkConnector(model.connectors[i]!, e, layout, byId, shift));
    expect(model.connectors[0]!.points).toEqual([]);
    expect(model.connectors[3]!.source).toBe(model.connectors[3]!.target);
  });

  it("an edge's level is the lowest level at which it is drawn: max of its ends and its own", () => {
    expect(model.connectors.map((c) => c.data.level)).toEqual(["3", "3", "3", "1"]);
  });

  it("AC-3: only the given shapes and edges are converted", () => {
    const m = readModel(toDrawioXml({ nodes: [node(A), node(B)], edges: [straight], layout }, VARIANT_B));
    expect([m.vertices.length, m.connectors.length]).toEqual([2, 1]);
  });

  it("spec 0030 AC-8: only an arrow with rounded bends becomes a rounded connector", () => {
    const withBends: Layout = { ...layout, edges: { ...layout.edges, [p1.key]: { ...layout.edges[p1.key]!, bends: "rounded" }, [loop.key]: { ...layout.edges[loop.key]!, bends: "sharp" } } };
    const m = readModel(toDrawioXml({ nodes, edges, layout: withBends }, VARIANT_B));
    expect(m.connectors.map((c) => c.style.rounded)).toEqual(["0", "1", "0", "0"]);
  });
});

describe("toDrawioXml: hasValue edge (spec 0004)", async () => {
  const HV = "http://example.org/hv#";
  const doc = readDocument(readFileSync(join(import.meta.dirname, "../../fixtures/has-value.owl.ttl"), "utf8"));
  if ("parseError" in doc) throw new Error("fixture does not parse");
  const visible = visibleGraph(doc.graph, 1);
  const { layout } = await levelLayout(doc.graph, 1, {}, { guide: VARIANT_B, measure: (t: string) => t.length * 7 });
  const model = readModel(toDrawioXml({ ...visible, layout }, VARIANT_B));
  const byId = new Map(model.vertices.map((v) => [v.id, v]));

  it("AC-11: value connector PlatformResource → LAB with kind=value, iri, level=1, source-iri, target-iri", () => {
    const value = model.connectors.filter((c) => c.data.kind === "value" && c.data["source-iri"] === `${HV}PlatformResource`);
    expect(value).toHaveLength(1);
    const c = value[0]!;
    expect(byId.get(c.source)!.data.iri).toBe(`${HV}PlatformResource`);
    expect(byId.get(c.target)!.data.iri).toBe(`${HV}LAB`);
    expect(c.label?.value).toBe("created in value");
    expect(c.data).toEqual({ label: "", iri: `${HV}createdIn`, kind: "value", level: "1", "source-iri": `${HV}PlatformResource`, "target-iri": `${HV}LAB` });
  });

  it("AC-7: value, some and only connectors differ only in their data and their source's colour", () => {
    // Spec 0007 FR-3: an edge is drawn in its source shape's line colour, so only the colour may differ.
    const strip = (c: Connector) => {
      const { exitX, exitY, entryX, entryY, strokeColor, ...rest } = c.style;
      void [exitX, exitY, entryX, entryY, strokeColor];
      return rest;
    };
    const labelStyle = (c: Connector) => {
      const { fontColor, ...rest } = styleMap(c.label?.style ?? "");
      void fontColor;
      return rest;
    };
    const byKind = (kind: string) => model.connectors.find((c) => c.data.kind === kind)!;
    expect(strip(byKind("value"))).toEqual(strip(byKind("some")));
    expect(strip(byKind("value"))).toEqual(strip(byKind("only")));
    expect(labelStyle(byKind("value"))).toEqual(labelStyle(byKind("some")));
  });
});

describe("placed ends (spec 0023 FR-15, AC-16)", () => {
  it("the exit and entry points are the ends in the editor, also on the round part of a pill", () => {
    const nodes = ["a", "b"].map((key): DiagramNode => ({ key, kind: "individual", label: key, iri: key, level: 1 }));
    const key = edgeKey("assertion", "a", "p", "b");
    const edges: DiagramEdge[] = [{ key, kind: "assertion", source: "a", target: "b", predicate: "p", label: "p", definedBy: "a" }];
    const placed = { source: { side: "top", at: 0.02 }, target: { side: "right", at: 0.9 } } as const;
    const unfitted: Layout = { nodes: { a: { x: 10, y: 20, w: 150, h: 50 }, b: { x: 400, y: 300, w: 150, h: 50 } }, edges: { [key]: { points: [], placed } } };
    const rules = layoutRules(VARIANT_B);
    const layout = fitEdges(unfitted, [key], { rules, outlineOf: outlinesOf({ nodes, frames: EMPTY_FRAME_TREE }, rules) });
    const { connectors } = readModel(toDrawioXml({ nodes, edges, layout }, VARIANT_B));
    const { style } = connectors[0]!;
    for (const [end, shape, name] of [["source", "a", "exit"], ["target", "b", "entry"]] as const) {
      const box = layout.nodes[shape]!;
      const [x, y] = pointOfEnd(placed[end], { id: shape, ...box, outline: { kind: "pill" } });
      expect(Math.abs(box.x + Number(style[`${name}X`]) * box.w - x)).toBeLessThanOrEqual(1);
      expect(Math.abs(box.y + Number(style[`${name}Y`]) * box.h - y)).toBeLessThanOrEqual(1);
    }
  });
});
