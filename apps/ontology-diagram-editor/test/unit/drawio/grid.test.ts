// @vitest-environment jsdom
// Spec 0021 FR-17 (copy for draw.io with grids): AC-17. A copied grid is a container; the names of its classes, its
// columns, rows and dots follow it directly as its children, before the connectors.
import { beforeAll, describe, expect, it } from "vitest";
import { autoLayout } from "../../../src/autolayout/index.ts";
import { toDrawio, vertexStyle, type DrawioPart } from "../../../src/drawio/index.ts";
import type { DesignGuide } from "../../../src/guide/index.ts";
import { crossingCentre, frameContext, gridAreas, layoutRules, type GridAreas } from "../../../src/layout/index.ts";
import { visibleGraph, type Box, type Layout, type VisibleGraph } from "../../../src/model/index.ts";
import { readOntology } from "../../../src/reader/index.ts";
import { c1, c2, G, gridOf, gridTtl, individual, r1, r2, r3, VIA, W } from "../../support/grids.ts";
import { measureText, VARIANT_B, withGuide } from "../../support/guide.ts";
import { styleMap } from "./helpers.ts";

const X = `${G}X`;
const FACTS = `${VIA}${individual("X")}:r1 :via :c1 , :X .\n:c1 :hosts :r1 .\n:r1 :hosts :c1 .\n`;
let graph: VisibleGraph;
let layout: Layout;
let areas: GridAreas;

beforeAll(async () => {
  const read = readOntology(gridTtl(FACTS));
  if (!read.ok) throw new Error("parse");
  graph = visibleGraph(read.graph, 1, gridOf(1));
  layout = await autoLayout(graph, { guide: VARIANT_B, measure: measureText });
  areas = gridAreas(layout.nodes[W]!, frameContext(graph, measureText, layoutRules(VARIANT_B)), W);
});

interface Cell {
  id: string;
  data: Record<string, string>;
  value: string | null;
  parent: string;
  edge: boolean;
  style: Record<string, string>;
  ends: (string | null)[];
  box: Box;
}

function cells(part: Partial<DrawioPart> = {}, guide: DesignGuide = VARIANT_B) {
  const result = toDrawio({ nodes: graph.nodes, edges: graph.edges, frames: graph.frames, shown: graph.nodes, layout, ...part }, guide, measureText);
  const doc = new DOMParser().parseFromString(result.xml, "application/xml");
  expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
  const all = [...doc.querySelector("root")!.children].slice(2).map((el): Cell => {
    const cell = el.tagName === "object" ? el.querySelector("mxCell")! : el;
    const g = cell.querySelector("mxGeometry")!;
    const n = (name: string) => Number(g.getAttribute(name) ?? 0);
    return {
      id: el.getAttribute("id")!,
      data: el.tagName === "object" ? Object.fromEntries([...el.attributes].filter((a) => a.name !== "id").map((a) => [a.name, a.value])) : {},
      value: el.getAttribute("value"),
      parent: cell.getAttribute("parent")!,
      edge: cell.getAttribute("edge") === "1",
      style: styleMap(cell.getAttribute("style")!),
      ends: [cell.getAttribute("source"), cell.getAttribute("target")],
      box: { x: n("x"), y: n("y"), w: n("width"), h: n("height") },
    };
  });
  return { ...result, all, of: (iri: string) => all.find((c) => c.data["iri"] === iri && !c.edge)! };
}

/** A box relative to the grid. */
const inGrid = (b: Box): Box => ({ ...b, x: b.x - layout.nodes[W]!.x, y: b.y - layout.nodes[W]!.y });

describe("copy for draw.io with a grid (FR-17)", () => {
  it("AC-17 container, bars and dot", () => {
    const { all, of, shapes, edges } = cells();
    const grid = of(W);
    expect(grid.style).toMatchObject({ container: "1", collapsible: "0" });
    expect(grid.parent).toBe("1");
    expect(all.filter((c) => c.style["container"] === "1")).toHaveLength(1);
    // Directly after the grid: two class names, columns, rows, the dot; then the connectors and the other shapes.
    const at = all.indexOf(grid);
    const children = all.slice(at + 1, at + 9);
    expect(all.filter((c) => c.parent === grid.id)).toEqual(children);
    expect(children.map((c) => c.value ?? c.data["label"])).toEqual(["C", "R", "c1", "c2", "r1", "r2", "r3", ""]);
    expect(all[at + 9]!.edge).toBe(true);
    for (const key of [c1, c2, r1, r2, r3]) {
      expect(of(key).box, key).toEqual(inGrid(layout.nodes[key]!));
      expect(of(key).data).toEqual({ label: key.replace(G, ""), iri: key, kind: "individual", level: "1" });
    }
    const dot = children[7]!;
    const radius = VARIANT_B.shapes.grid.dot.radius;
    const [x, y] = crossingCentre(layout.nodes[c1]!, layout.nodes[r1]!);
    expect(dot.data).toEqual({ label: "", kind: "crossing", iri: `${G}hosts ${G}via` });
    expect(dot.box).toEqual(inGrid({ x: x - radius, y: y - radius, w: 2 * radius, h: 2 * radius }));
    // The connector from a bar ends at the bar, in its colour.
    const connector = all.find((c) => c.edge)!;
    expect(connector.ends).toEqual([of(r1).id, of(X).id]);
    expect(connector.parent).toBe("1");
    expect(connector.style["strokeColor"]).toBe(VARIANT_B.shapes.grid.row.stroke.color);
    // The grid, its five bars, the two classes and X; the dot does not count.
    expect([shapes, edges]).toEqual([9, 1]);
  });

  it("names stand where the editor draws them", () => {
    const { all, of } = cells();
    const [columns, rows] = all.filter((c) => c.value !== null && c.parent === of(W).id) as [Cell, Cell];
    expect([columns.box, rows.box]).toEqual([inGrid(areas.axes.columns), inGrid(areas.axes.rows)]);
    expect(columns.style["horizontal"]).toBeUndefined();
    expect(rows.style["horizontal"]).toBe("0"); // turned, reading upwards
    for (const key of [c1, r2]) {
      const { box, style } = of(key);
      const name = inGrid(areas.names[key]!);
      expect(style).toMatchObject({ align: "center", verticalAlign: "middle", whiteSpace: "nowrap" });
      // draw.io moves a centred label by half of the spacing.
      const centre = [box.x + (box.w - Number(style["spacingRight"])) / 2, box.y + (box.h - Number(style["spacingBottom"])) / 2];
      expect(centre, key).toEqual([name.x + name.w / 2, name.y + name.h / 2]);
    }
  });

  it("every colour, line and font comes from the guide", () => {
    const bar = (n: number) => ({ fill: `#00000${n}`, fillOpacity: n / 10, stroke: { color: `#11111${n}`, width: n, dash: "2 1" }, cornerRadius: n, text: { family: `F${n}`, size: 10 + n, weight: 700 as const, color: `#22222${n}` } });
    const guide = withGuide({ shapes: { grid: { axis: { text: { family: "Axis", size: 9, weight: 400, color: "#333333" } }, column: bar(1), row: bar(2), dot: { radius: 11, fill: "#444444", stroke: { color: "#555555", width: 3, dash: "none" } } } } });
    const { all, of } = cells({}, guide);
    for (const [key, n] of [[c1, 1], [r1, 2]] as const) {
      expect(of(key).style).toMatchObject({ fillColor: `#00000${n}`, fillOpacity: String(n * 10), strokeColor: `#11111${n}`, strokeWidth: String(n), dashed: "1", dashPattern: "2 1", rounded: "1", arcSize: String(2 * n), fontFamily: `F${n}`, fontSize: String(10 + n), fontStyle: "1", fontColor: `#22222${n}` });
    }
    expect(all.find((c) => c.data["kind"] === "crossing")!.style).toMatchObject({ ellipse: "", fillColor: "#444444", strokeColor: "#555555", strokeWidth: "3", dashed: "0" });
    expect(all.find((c) => c.value === "C")!.style).toMatchObject({ fontFamily: "Axis", fontSize: "9", fontStyle: "0", fontColor: "#333333", fillColor: "none", strokeColor: "none" });
  });

  it("AC-17 a bar alone is a plain shape with the bar's size", () => {
    const { all, shapes } = cells({ nodes: graph.nodes.filter((n) => n.key === c1), edges: [] });
    expect([all.length, shapes]).toEqual([1, 1]);
    const { w, h } = layout.nodes[c1]!;
    expect(all[0]).toMatchObject({ parent: "1", box: { x: 0, y: 0, w, h } });
    expect(all[0]!.style).toEqual(styleMap(vertexStyle(VARIANT_B, "individual", 2, h)));
  });

  it("a grid copied without its class shapes still names its classes", () => {
    const own = new Set([W, c1, c2, r1, r2, r3]);
    const { all } = cells({ nodes: graph.nodes.filter((n) => own.has(n.key)), edges: [] });
    expect(all.flatMap((c) => c.value ?? [])).toEqual(["C", "R"]);
  });
});
