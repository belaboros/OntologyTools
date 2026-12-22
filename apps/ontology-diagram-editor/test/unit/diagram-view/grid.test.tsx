// @vitest-environment jsdom
// Spec 0021 FR-3 - FR-5: how a crossing grid is drawn.
import { cleanup, render } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import { autoLayout } from "../../../src/autolayout/index.ts";
import type { DesignGuide } from "../../../src/guide/index.ts";
import { crossingCentre, frameContext, gridAreas, layoutRules } from "../../../src/layout/index.ts";
import { visibleGraph } from "../../../src/model/index.ts";
import { readOntology } from "../../../src/reader/index.ts";
import { DiagramView, drawnDiagram, toSvg } from "../../../src/ui/diagram/index.ts";
import { arrowOf, idsOf, outlineOf, routeOf, selectedIds, shapeOf } from "../../support/canvas.ts";
import { c1, c2, G, gridOf, gridTtl, individual, R, r1, r2, r3, VIA, W } from "../../support/grids.ts";
import { measureText, VARIANT_B, withGuide } from "../../support/guide.ts";

afterEach(cleanup);

const DOTS = `${VIA}${individual("X")}:r1 :via :c1 , :X .\n:c1 :hosts :r1 .\n:r3 :via :c2 .\n`;

async function drawn(guide: DesignGuide = VARIANT_B, more = DOTS, selected: string[] = []) {
  const read = readOntology(gridTtl(more));
  if (!read.ok) throw new Error("parse");
  const graph = visibleGraph(read.graph, 1, gridOf(1));
  const layout = await autoLayout(graph, { guide, measure: measureText });
  const { container } = render(
    <DiagramView guide={guide} measure={measureText} graph={graph} layout={layout} selection={selected.length ? { kind: "nodes", keys: selected } : undefined} onSelect={() => undefined} onEdit={() => undefined} />,
  );
  const areas = gridAreas(layout.nodes[W]!, frameContext(graph, measureText, layoutRules(guide)), W);
  return { container, layout, areas, graph };
}

const attrs = (el: Element, ...names: string[]) => names.map((n) => el.getAttribute(n));
const numbers = (el: Element, ...names: string[]) => attrs(el, ...names).map(Number);

describe("a grid in the diagram view (FR-3, FR-5)", () => {
  it("AC-3 class names: at the top edge, and turned at the left edge", async () => {
    const { container, areas } = await drawn();
    const [columns, rows] = [...container.querySelectorAll(".grid-details text")] as [Element, Element];
    const { columns: top, rows: left } = areas.axes;
    expect([columns.textContent, rows.textContent]).toEqual(["C", "R"]);
    expect(numbers(columns, "x", "y")).toEqual([top.x + top.w / 2, top.y + top.h / 2]);
    expect(columns.closest("[transform^=rotate]")).toBeNull();
    const [x, y] = [left.x + left.w / 2, left.y + left.h / 2];
    expect(rows.closest("[transform^=rotate]")!.getAttribute("transform")).toBe(`rotate(-90 ${x} ${y})`);
  });

  it("draws frame, columns, rows, class names and dots in this order, before the arrows and shapes", async () => {
    const { container, layout, areas } = await drawn();
    const order = [...container.querySelectorAll("g.shape, .grid-details, g.edge")];
    const classes = order.map((el) => el.getAttribute("class")!.replace("shape ", ""));
    expect(classes.filter((c, k) => c !== classes[k - 1])).toEqual(["grid", "bar", "grid-details", "edge", "shape"]);
    expect(idsOf(container.querySelectorAll("g.shape.bar"))).toEqual([c1, c2, r1, r2, r3]);
    expect(idsOf(order.filter((_, k) => classes[k] === "shape")).sort()).toEqual([`${G}C`, R, `${G}X`]);
    for (const key of [c1, c2, r1, r2, r3]) {
      const box = layout.nodes[key]!;
      const name = areas.names[key]!;
      expect(numbers(outlineOf(container, key), "x", "y", "width", "height")).toEqual([box.x, box.y, box.w, box.h]);
      expect(numbers(shapeOf(container, key)!.querySelector("text")!, "x", "y")).toEqual([name.x + name.w / 2, name.y + name.h / 2]);
    }
  });

  it("one dot per linked crossing, none without links", async () => {
    const { container, layout } = await drawn();
    const dots = [...container.querySelectorAll("circle.grid-dot")];
    expect(dots.map((d) => numbers(d, "cx", "cy"))).toEqual(expect.arrayContaining([crossingCentre(layout.nodes[c1]!, layout.nodes[r1]!), crossingCentre(layout.nodes[c2]!, layout.nodes[r3]!)]));
    expect(dots).toHaveLength(2);
    cleanup();
    expect((await drawn(VARIANT_B, "")).container.querySelector("circle.grid-dot")).toBeNull();
  });

  it("an arrow from a bar has the bar's line colour", async () => {
    const guide = withGuide({ shapes: { grid: { row: { stroke: { color: "#123456" } } } } });
    const { container, graph } = await drawn(guide);
    const edge = graph.edges.find((e) => e.source === r1)!;
    expect(routeOf(container, edge.key).getAttribute("stroke")).toBe("#123456");
  });

  it("a selected bar has an outline and no resize handles; a selected grid has both", async () => {
    const { container, layout } = await drawn(VARIANT_B, DOTS, [c1]);
    expect(selectedIds(container)).toEqual([c1]);
    expect(numbers(container.querySelector(".selection-outline")!, "x", "y", "width", "height")).toEqual(Object.values(layout.nodes[c1]!));
    expect(container.querySelector(".resize-handle")).toBeNull();
    cleanup();
    expect((await drawn(VARIANT_B, DOTS, [W])).container.querySelectorAll(".resize-handle")).toHaveLength(8);
  });

  it("Export SVG has the bars, names and dots, and the arrow", async () => {
    const { layout, graph } = await drawn(VARIANT_B, DOTS);
    const doc = new DOMParser().parseFromString(toSvg(drawnDiagram(graph, layout, VARIANT_B, measureText)), "image/svg+xml");
    expect([...doc.querySelectorAll("g.bar text, .grid-details text")].map((t) => t.textContent).sort()).toEqual(["C", "R", "c1", "c2", "r1", "r2", "r3"]);
    expect(doc.querySelectorAll("circle.grid-dot")).toHaveLength(2);
    expect(arrowOf(doc, graph.edges[0]!.key)).toBeDefined();
  });
});

describe("the look of a grid (FR-4)", () => {
  it("AC-4 other guide values", async () => {
    const bar = (n: number) => ({ fill: `#00000${n}`, fillOpacity: n / 10, stroke: { color: `#11111${n}`, width: n, dash: "2 1" }, cornerRadius: n, text: { family: `F${n}`, size: 10 + n, weight: 700, color: `#22222${n}` } });
    const guide = withGuide({
      shapes: { grid: { axis: { band: 40, text: { family: "Axis", size: 9, weight: 400, color: "#333333" } }, gap: 30, cell: { width: 200, height: 90 }, column: bar(1), row: bar(2), dot: { radius: 11, fill: "#444444", stroke: { color: "#555555", width: 3, dash: "1 1" } } } },
    });
    const { container, layout } = await drawn(guide);
    for (const [key, n] of [[c1, 1], [r1, 2]] as const) {
      expect(attrs(outlineOf(container, key), "fill", "fill-opacity", "stroke", "stroke-width", "stroke-dasharray", "rx")).toEqual([`#00000${n}`, String(n / 10), `#11111${n}`, String(n), "2 1", String(n)]);
      expect(attrs(shapeOf(container, key)!.querySelector("text")!, "font-family", "font-size", "font-weight", "fill")).toEqual([`F${n}`, String(10 + n), "bold", `#22222${n}`]);
    }
    expect(attrs(container.querySelector("circle.grid-dot")!, "r", "fill", "stroke", "stroke-width", "stroke-dasharray")).toEqual(["11", "#444444", "#555555", "3", "1 1"]);
    expect(attrs(container.querySelector(".grid-details text")!, "font-family", "font-size", "font-weight", "fill")).toEqual(["Axis", "9", null, "#333333"]);
    expect([layout.nodes[c1]!.w, layout.nodes[r1]!.h, layout.nodes[c2]!.x - layout.nodes[c1]!.x]).toEqual([200, 90, 230]);
  });
});
