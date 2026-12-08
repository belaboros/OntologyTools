// @vitest-environment jsdom
// Spec 0022 FR-14 (copy for draw.io): AC-14. The headings of a copied grid are native shapes in its container, in place
// of the two names; a heading copied without its grid is a plain shape.
import { beforeAll, describe, expect, it } from "vitest";
import { autoLayout } from "../../../src/autolayout/index.ts";
import { cellValue, toDrawio, vertexStyle, type DrawioPart } from "../../../src/drawio/index.ts";
import { nodeSize } from "../../../src/guide/index.ts";
import { endPoint } from "../../../src/layout/index.ts";
import { isOnBorder, nodeLines, visibleGraph, type Box, type Layout, type Point, type VisibleGraph } from "../../../src/model/index.ts";
import { readOntology } from "../../../src/reader/index.ts";
import { C, c1, c2, G, gridOf, gridTtl, R, r1, r2, r3, rule, VIA, W, withShapes } from "../../support/grids.ts";
import { measureText, VARIANT_B } from "../../support/guide.ts";
import { styleMap } from "./helpers.ts";

const X = `${G}X`;
let graph: VisibleGraph;
let layout: Layout;

beforeAll(async () => {
  const read = readOntology(gridTtl(`${VIA}:X a owl:Class ; rdfs:label "X" ; :level 1 .\n${rule("R", "via", "X")}${rule("X", "via", "C")}:r1 :via :c1 .\n`));
  if (!read.ok) throw new Error("parse");
  graph = visibleGraph(read.graph, 1, withShapes(gridOf(1)));
  layout = await autoLayout(graph, { guide: VARIANT_B, measure: measureText });
});

interface Cell {
  id: string;
  data: Record<string, string>;
  parent: string;
  edge: boolean;
  style: Record<string, string>;
  ends: (string | null)[];
  box: Box;
}

function cells(part: Partial<DrawioPart> = {}) {
  const result = toDrawio({ nodes: graph.nodes, edges: graph.edges, frames: graph.frames, shown: graph.nodes, layout, ...part }, VARIANT_B, measureText);
  const doc = new DOMParser().parseFromString(result.xml, "application/xml");
  expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
  const all = [...doc.querySelector("root")!.children].slice(2).map((el): Cell => {
    const cell = el.tagName === "object" ? el.querySelector("mxCell")! : el;
    const g = cell.querySelector("mxGeometry")!;
    const n = (name: string) => Number(g.getAttribute(name) ?? 0);
    return {
      id: el.getAttribute("id")!,
      data: el.tagName === "object" ? Object.fromEntries([...el.attributes].filter((a) => a.name !== "id").map((a) => [a.name, a.value])) : {},
      parent: cell.getAttribute("parent")!,
      edge: cell.getAttribute("edge") === "1",
      style: styleMap(cell.getAttribute("style")!),
      ends: [cell.getAttribute("source"), cell.getAttribute("target")],
      box: { x: n("x"), y: n("y"), w: n("width"), h: n("height") },
    };
  });
  return { ...result, all, of: (iri: string) => all.find((c) => c.data["iri"] === iri && !c.edge)! };
}

const nodeOf = (key: string) => graph.nodes.find((n) => n.key === key)!;
const inGrid = (b: Box): Box => ({ ...b, x: b.x - layout.nodes[W]!.x, y: b.y - layout.nodes[W]!.y });
const plainStyle = (key: string, height: number) => styleMap(vertexStyle(VARIANT_B, "class", nodeLines(nodeOf(key)).length, height));

describe("a copied grid with headings", () => {
  it("AC-14 children of the container, in place of the two names", () => {
    const { all, of, shapes, edges } = cells();
    const grid = of(W);
    const children = all.filter((c) => c.parent === grid.id);
    expect(children).toEqual(all.slice(all.indexOf(grid) + 1, all.indexOf(grid) + 9));
    expect(children.map((c) => c.data["iri"]).slice(0, 7)).toEqual([C, R, c1, c2, r1, r2, r3]);
    expect(children[7]!.data["kind"]).toBe("crossing");
    for (const key of [C, R]) {
      expect(all.filter((c) => c.data["iri"] === key && !c.edge)).toHaveLength(1);
      expect(of(key).box).toEqual(inGrid(layout.nodes[key]!));
      expect(of(key).data).toEqual({ label: cellValue(nodeLines(nodeOf(key)), VARIANT_B.shapes.class.text), iri: key, kind: "class", level: "1" });
    }
    // The grid, its five bars, the two headings and X.
    expect([shapes, edges]).toEqual([9, 2]);
  });

  it("AC-14 in the look of their class; only the row class is turned, reading upwards", () => {
    const { of } = cells();
    expect(of(C).style).toEqual(plainStyle(C, layout.nodes[C]!.h));
    expect(of(R).style).toEqual({ ...plainStyle(R, layout.nodes[R]!.w), horizontal: "0" });
  });

  it("AC-14 connector at the heading", () => {
    const { all, of } = cells();
    const connector = all.find((c) => c.edge && c.data["source-iri"] === R)!;
    expect(connector.ends).toEqual([of(R).id, of(X).id]);
    expect(connector.style["strokeColor"]).toBe(VARIANT_B.shapes.class.stroke.color);
    const route = layout.edges[graph.edges.find((e) => e.source === R)!.key]!.points;
    const b = layout.nodes[R]!;
    expect(Number(connector.style["exitX"])).toBeCloseTo((route[0]![0] - b.x) / b.w);
    expect(Number(connector.style["exitY"])).toBeCloseTo((route[0]![1] - b.y) / b.h);
  });
});

describe("a heading copied without its grid", () => {
  const only = (...keys: string[]) => cells({ nodes: graph.nodes.filter((n) => keys.includes(n.key)), edges: graph.edges.filter((e) => keys.includes(e.source) && keys.includes(e.target)) });

  it("AC-14 a heading alone is a plain class shape with its usual size, not turned", () => {
    for (const key of [C, R]) {
      const { all, shapes } = only(key);
      const size = nodeSize(nodeOf(key), VARIANT_B, measureText);
      expect([all.length, shapes]).toEqual([1, 1]);
      expect(all[0]).toMatchObject({ parent: "1", box: { x: 0, y: 0, ...size } });
      expect(all[0]!.style).toEqual(plainStyle(key, size.h));
    }
  });

  it("spec 0023: a placed end keeps its relative position on the plain shape", () => {
    const key = graph.edges.find((e) => e.source === R)!.key;
    const end = { side: "top", at: 0.25 } as const;
    const placed: Layout = { ...layout, edges: { ...layout.edges, [key]: { ...layout.edges[key]!, placed: { source: end } } } };
    const { all, of } = cells({ nodes: graph.nodes.filter((n) => [R, X].includes(n.key)), edges: graph.edges.filter((e) => e.key === key), layout: placed });
    const { style } = all.find((c) => c.edge)!;
    const b = of(R).box;
    const [x, y] = endPoint(end, b, { spec: VARIANT_B.shapes.class.outline });
    expect(Math.abs(b.x + Number(style["exitX"]) * b.w - x)).toBeLessThanOrEqual(1);
    expect(Math.abs(b.y + Number(style["exitY"]) * b.h - y)).toBeLessThanOrEqual(1);
  });

  it("its copied arrows end at its border again; the other shapes keep their places around its centre", () => {
    const { all, of } = only(R, X);
    const connector = all.find((c) => c.edge)!;
    const b = of(R).box;
    const start: Point = [Math.round(b.x + Number(connector.style["exitX"]) * b.w), Math.round(b.y + Number(connector.style["exitY"]) * b.h)];
    expect(isOnBorder(start, b)).toBe(true);
    const [heading, x] = [layout.nodes[R]!, layout.nodes[X]!];
    const apart = (from: Box, to: Box) => [to.x + to.w / 2 - from.x - from.w / 2, to.y + to.h / 2 - from.y - from.h / 2];
    const [before, after] = [apart(heading, x), apart(b, of(X).box)];
    for (const i of [0, 1]) expect(Math.abs(before[i]! - after[i]!)).toBeLessThanOrEqual(1);
  });
});
