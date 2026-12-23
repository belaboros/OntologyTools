// @vitest-environment jsdom
// Spec 0022 FR-1, FR-2, FR-7, FR-8: how the class shapes of a grid are drawn, and what a press on them does.
import { cleanup, render } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import { autoLayout } from "../../../src/autolayout/index.ts";
import type { DesignGuide } from "../../../src/guide/index.ts";
import { frameContext, layoutRules, moveNodes } from "../../../src/layout/index.ts";
import { visibleGraph, type FrameChoices, type Layout } from "../../../src/model/index.ts";
import { readOntology } from "../../../src/reader/index.ts";
import { DiagramView, drawnDiagram, toSvg, type DiagramSelection } from "../../../src/ui/diagram/index.ts";
import { drag, outlineOf, routeOf, selectedIds, shapeOf } from "../../support/canvas.ts";
import { C, G, gridOf, gridTtl, R, rule, VIA, W, withShapes } from "../../support/grids.ts";
import { measureText, VARIANT_B, withGuide } from "../../support/guide.ts";

afterEach(cleanup);

const X = `${G}X`;
const MORE = `${VIA}:X a owl:Class ; rdfs:label "X" ; :level 1 .\n:R rdfs:subClassOf :X .\n${rule("R", "via", "X")}:r1 :via :c1 .\n`;

async function drawn(options: { guide?: DesignGuide; choices?: FrameChoices; selected?: string[]; text?: string } = {}) {
  const { guide = VARIANT_B, choices = withShapes(gridOf(1)), selected = [], text = gridTtl(MORE) } = options;
  const read = readOntology(text);
  if (!read.ok) throw new Error("parse");
  const graph = visibleGraph(read.graph, 1, choices);
  const layout = await autoLayout(graph, { guide, measure: measureText });
  const onEdit = vi.fn<(edit: (layout: Layout) => Layout) => void>();
  const onSelect = vi.fn<(selection: DiagramSelection) => void>();
  const selection: DiagramSelection = selected.length ? { kind: "nodes", keys: selected } : undefined;
  const { container } = render(<DiagramView guide={guide} measure={measureText} graph={graph} layout={layout} selection={selection} onSelect={onSelect} onEdit={onEdit} />);
  const shape = (key: string) => shapeOf(container, key)!;
  const outline = (key: string) => outlineOf(container, key);
  return { container, layout, graph, shape, outline, onEdit, onSelect };
}

const attrs = (el: Element, ...names: string[]) => names.map((n) => el.getAttribute(n));
const boxOf = (el: Element) => attrs(el, "x", "y", "width", "height").map(Number);
const turnOf = (text: Element) => text.closest("[transform^=rotate]")?.getAttribute("transform");
const LOOK = ["fill", "stroke", "stroke-width", "stroke-dasharray", "rx"];
const TEXT = ["font-family", "font-size", "font-weight", "fill"];
const texts = (g: Element) => [...g.querySelectorAll("text")].map((t) => [t.textContent, ...attrs(t, ...TEXT)]);

describe("AC-1 drawing", () => {
  it("AC-1 drawn once, turned, no grey text", async () => {
    const { container, layout, shape, outline } = await drawn();
    for (const key of [C, R]) expect(container.querySelectorAll(`[data-id="${key}"]`)).toHaveLength(1);
    expect(container.querySelector(".grid-details text")).toBeNull();
    const [top, left] = [layout.nodes[C]!, layout.nodes[R]!];
    expect(boxOf(outline(C))).toEqual([top.x, top.y, top.w, top.h]);
    expect(boxOf(outline(R))).toEqual([left.x, left.y, left.w, left.h]);
    // The text is turned by -90° around the middle: it goes upwards.
    expect(turnOf(shape(C).querySelector("text")!)).toBeUndefined();
    expect(turnOf(shape(R).querySelector("text")!)).toBe(`rotate(-90 ${left.x + left.w / 2} ${left.y + left.h / 2})`);
  });

  it("draws the frame, the headings, columns, rows and dots, then arrows and plain shapes", async () => {
    const { container, shape } = await drawn();
    const order = [...container.querySelectorAll("g.shape, circle.grid-dot, g.edge")].map((el) => el.getAttribute("class")!.replace("shape ", ""));
    expect(order.filter((c, i) => c !== order[i - 1])).toEqual(["grid", "heading", "bar", "grid-dot", "edge", "shape"]);
    expect([C, X].map((key) => shape(key).getAttribute("class"))).toEqual(["shape heading", "shape shape"]);
  });

  it("grey text stays as it was", async () => {
    const { container, shape } = await drawn({ choices: gridOf(1) });
    expect([...container.querySelectorAll(".grid-details text")].map((t) => t.textContent)).toEqual(["C", "R"]);
    expect(shape(C).getAttribute("class")).toBe("shape shape");
  });
});

describe("AC-2 the look", () => {
  const guide = withGuide({
    shapes: {
      class: {
        fill: "#010203",
        stroke: { color: "#040506", width: 3, dash: "2 1" },
        outline: { kind: "rect", cornerRadius: 9 },
        text: [{ family: "One", size: 17, weight: 800, color: "#070809" }, { family: "Two", size: 12, weight: 300, color: "#0a0b0c" }],
      },
    },
  });

  it("AC-2 other guide values: a heading looks as the plain shape of its class", async () => {
    const plain = await drawn({ guide, choices: gridOf(1) });
    const expected = [C, R].map((key) => [attrs(plain.outline(key), ...LOOK), texts(plain.shape(key))]);
    cleanup();
    const { shape, outline } = await drawn({ guide });
    expect([C, R].map((key) => [attrs(outline(key), ...LOOK), texts(shape(key))])).toEqual(expected);
    expect(attrs(outline(R), ...LOOK)).toEqual(["#010203", "#040506", "3", "2 1", "9"]);
  });

  it("AC-2 both text lines", async () => {
    const { shape } = await drawn();
    expect(texts(shape(C)).map(([line]) => line)).toEqual(["C", "class"]);
    expect(texts(shape(R)).map(([line]) => line)).toHaveLength(2);
    expect(texts(shape(R))[0]![0]).toBe("R");
  });

  it("an arrow of a heading has the line colour of its class", async () => {
    const { container, graph } = await drawn({ guide });
    const edge = graph.edges.find((e) => e.source === R && e.kind === "some")!;
    expect(routeOf(container, edge.key).getAttribute("stroke")).toBe("#040506");
  });
});

describe("AC-8 gestures", () => {
  it("a selected heading has the outline of its own box, and no resize handles", async () => {
    const { container, layout } = await drawn({ selected: [R] });
    const left = layout.nodes[R]!;
    expect(selectedIds(container)).toEqual([R]);
    expect(boxOf(container.querySelector(".selection-outline")!)).toEqual([left.x, left.y, left.w, left.h]);
    expect(container.querySelector(".resize-handle")).toBeNull();
  });

  it("a press selects the class, and a drag moves the whole grid", async () => {
    const { layout, graph, shape, onEdit, onSelect } = await drawn();
    drag(shape(R), 60, 40);
    expect(onSelect).toHaveBeenCalledWith({ kind: "nodes", keys: [R] });
    expect(onEdit).toHaveBeenCalledTimes(1);
    const moved = onEdit.mock.calls[0]![0](layout);
    const [dx, dy] = [moved.nodes[W]!.x - layout.nodes[W]!.x, moved.nodes[W]!.y - layout.nodes[W]!.y];
    expect([dx !== 0, dy !== 0]).toEqual([true, true]);
    const rules = layoutRules(VARIANT_B);
    expect(moved).toEqual(moveNodes(layout, [W], dx, dy, frameContext(graph, measureText, rules)));
  });
});

it("Export SVG has the headings as on the screen", async () => {
  const { layout, graph, shape, outline } = await drawn();
  const doc = new DOMParser().parseFromString(toSvg(drawnDiagram(graph, layout, VARIANT_B, measureText)), "image/svg+xml");
  for (const key of [C, R]) {
    expect(boxOf(outlineOf(doc, key))).toEqual(boxOf(outline(key)));
    expect(turnOf(shapeOf(doc, key)!.querySelector("text")!)).toBe(turnOf(shape(key).querySelector("text")!));
  }
});
