// @vitest-environment jsdom
// Spec 0022 FR-1, FR-2, FR-7, FR-8: how the class shapes of a grid are drawn, and what a press on them does.
import { cleanup, fireEvent, render } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import { autoLayout } from "../../../src/autolayout/index.ts";
import type { DesignGuide } from "../../../src/guide/index.ts";
import { frameContext, layoutRules, moveNodes } from "../../../src/layout/index.ts";
import { visibleGraph, type FrameChoices, type Layout } from "../../../src/model/index.ts";
import { readOntology } from "../../../src/reader/index.ts";
import { DiagramView, exportSvg, type DiagramSelection } from "../../../src/ui/diagram/index.ts";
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
  const shape = (key: string) => container.querySelector(`g.node[data-key="${key}"]`)!;
  return { container, layout, graph, shape, onEdit, onSelect };
}

const attrs = (el: Element, ...names: string[]) => names.map((n) => el.getAttribute(n));
const size = (el: Element) => attrs(el, "width", "height").map(Number);
const LOOK = ["fill", "stroke", "stroke-width", "stroke-dasharray", "rx"];
const TEXT = ["font-family", "font-size", "font-weight", "fill"];
const texts = (g: Element) => [...g.querySelectorAll("text")].map((t) => [t.textContent, ...attrs(t, ...TEXT)]);

describe("AC-1 drawing", () => {
  it("AC-1 drawn once, turned, no grey text", async () => {
    const { container, layout, shape } = await drawn();
    for (const key of [C, R]) expect(container.querySelectorAll(`[data-key="${key}"]`)).toHaveLength(1);
    expect(container.querySelector("text.grid-axis")).toBeNull();
    const [top, left] = [layout.nodes[C]!, layout.nodes[R]!];
    expect(shape(C).getAttribute("transform")).toBe(`translate(${top.x} ${top.y})`);
    expect(size(shape(C).querySelector("rect.node-box")!)).toEqual([top.w, top.h]);
    // Turned by -90° around the lower left corner: what is drawn from left to right goes upwards.
    expect(shape(R).getAttribute("transform")).toBe(`translate(${left.x} ${left.y + left.h}) rotate(-90)`);
    expect(size(shape(R).querySelector("rect.node-box")!)).toEqual([left.h, left.w]);
  });

  it("draws the frame, the headings, columns, rows and dots, then arrows and plain shapes", async () => {
    const { container, shape } = await drawn();
    const order = [...container.querySelectorAll("g.frame, g.node, g.bar, g.crossing, g.edge")].map((el) => /^(bar-\w+|\w+)/.exec(el.getAttribute("class")!.replace("bar ", ""))![0]);
    expect(order.filter((c, i) => c !== order[i - 1])).toEqual(["frame", "node", "bar-column", "bar-row", "crossing", "edge", "node"]);
    expect(shape(C).closest("g.grid")).not.toBeNull();
    expect(shape(X).closest("g.nodes")).not.toBeNull();
  });

  it("grey text stays as it was", async () => {
    const { container, shape } = await drawn({ choices: gridOf(1) });
    expect([...container.querySelectorAll("text.grid-axis")].map((t) => t.textContent)).toEqual(["C", "R"]);
    expect(shape(C).closest("g.nodes")).not.toBeNull();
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
    const expected = [C, R].map((key) => [attrs(plain.shape(key).querySelector("rect.node-box")!, ...LOOK), texts(plain.shape(key))]);
    cleanup();
    const { shape } = await drawn({ guide });
    expect([C, R].map((key) => [attrs(shape(key).querySelector("rect.node-box")!, ...LOOK), texts(shape(key))])).toEqual(expected);
    expect(attrs(shape(R).querySelector("rect.node-box")!, ...LOOK)).toEqual(["#010203", "#040506", "3", "2 1", "9"]);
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
    const drawnEdge = [...container.querySelectorAll("g.edge")].find((g) => g.getAttribute("data-key") === edge.key)!;
    expect(drawnEdge.querySelector("path.route")!.getAttribute("stroke")).toBe("#040506");
  });
});

describe("AC-8 gestures", () => {
  it("a selected heading has the outline of its own box, turned with it, and no resize handles", async () => {
    const { container, layout, shape } = await drawn({ selected: [R] });
    const left = layout.nodes[R]!;
    expect(size(shape(R).querySelector(".overlay.selection-outline")!)).toEqual([left.h, left.w]);
    expect(container.querySelector("g.resize-handles")).toBeNull();
  });

  it("a press selects the class, and a drag moves the whole grid", async () => {
    const { layout, graph, shape, onEdit, onSelect } = await drawn();
    const at = (x: number, y: number) => ({ clientX: x, clientY: y, button: 0, pointerId: 1 });
    fireEvent.pointerDown(shape(R), at(100, 100));
    fireEvent.pointerMove(window, at(160, 140));
    fireEvent.pointerUp(window, at(160, 140));
    expect(onSelect).toHaveBeenCalledWith({ kind: "nodes", keys: [R] });
    expect(onEdit).toHaveBeenCalledTimes(1);
    const moved = onEdit.mock.calls[0]![0](layout);
    const [dx, dy] = [moved.nodes[W]!.x - layout.nodes[W]!.x, moved.nodes[W]!.y - layout.nodes[W]!.y];
    expect([dx !== 0, dy !== 0]).toEqual([true, true]);
    const rules = layoutRules(VARIANT_B);
    expect(moved).toEqual(moveNodes(layout, [W], dx, dy, { rules, frames: frameContext(graph, measureText, rules) }));
  });
});

it("Export SVG has the headings turned as on the screen, and no outline", async () => {
  const { container, layout, shape } = await drawn({ selected: [C, R] });
  const doc = new DOMParser().parseFromString(exportSvg(container.querySelector("svg")!, layout), "image/svg+xml");
  for (const key of [C, R]) expect(doc.querySelector(`g.node[data-key="${key}"]`)!.getAttribute("transform")).toBe(shape(key).getAttribute("transform"));
  expect(doc.querySelector(".overlay, .selected")).toBeNull();
});
