// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, fireEvent, render } from "@testing-library/preact";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { DiagramGraph, Layout } from "../../../src/model/index.ts";
import { DiagramView } from "../../../src/ui/diagram/index.ts";
import { load } from "../../../src/codec/index.ts";
import { arrowOf, idsOf, outlineOf, pathThrough, routeOf, selectedIds, shapeOf } from "../../support/canvas.ts";
import { VARIANT_B } from "../../support/guide.ts";

const NS = "http://analytical.platform.acme.org#";
const measure = (t: string) => t.length * 7;
let graph: DiagramGraph;
let layout: Layout;

beforeAll(async () => {
  const text = readFileSync(join(import.meta.dirname, "../../fixtures/acme-v2.owl.ttl"), "utf8") + "\n:Ext a owl:Class ; rdfs:subClassOf <http://other.org/Base> .\n";
  const doc = await load(text, undefined, { guide: VARIANT_B, measure });
  if ("parseError" in doc) throw new Error("parse");
  ({ graph, layout } = doc);
});
afterEach(cleanup);

const view = (props: Partial<Parameters<typeof DiagramView>[0]> = {}) =>
  render(<DiagramView guide={VARIANT_B} graph={graph} layout={layout} onSelect={() => undefined} onEdit={() => undefined} {...props} />);

describe("DiagramView rendering (FR-4 – FR-9, FR-23)", () => {
  it("draws a node per graph node and an edge per graph edge", () => {
    const { container } = view();
    expect(container.querySelectorAll("g.shape")).toHaveLength(graph.nodes.length);
    expect(container.querySelectorAll("g.edge")).toHaveLength(graph.edges.length);
  });

  it("individuals use the individual style", () => {
    const { container } = view();
    const individual = outlineOf(container, `${NS}LAB`);
    expect(Number(individual.getAttribute("rx"))).toBe(Number(individual.getAttribute("height")) / 2);
    const outline = VARIANT_B.shapes.class.outline;
    expect(Number(outlineOf(container, `${NS}Dashboard`).getAttribute("rx") ?? 0)).toBe(outline.kind === "rect" ? outline.cornerRadius : NaN);
  });

  it("external nodes are dashed", () => {
    const { container } = view();
    expect(outlineOf(container, "http://other.org/Base").getAttribute("stroke-dasharray")).toBeTruthy();
  });

  it("the label is shown", () => {
    const { container } = view();
    expect(shapeOf(container, `${NS}MLModel`)!.querySelector("text")!.textContent).toBe("ML model");
  });

  it("subclass edges end in a hollow arrowhead, property edges in a filled one; labels are drawn", () => {
    const { container } = view();
    const fillOf = (key: string) => {
      const id = /^url\(#(.+)\)$/.exec(routeOf(container, key).getAttribute("marker-end") ?? "")![1]!;
      return container.querySelector(`marker#${CSS.escape(id)} path`)!.getAttribute("fill");
    };
    const [subclass, property] = (["subclass", "property"] as const).map((kind) => graph.edges.find((e) => e.kind === kind)!) as [DiagramGraph["edges"][0], DiagramGraph["edges"][0]];
    expect([VARIANT_B.lines.kinds.subclass.arrowhead, VARIANT_B.lines.kinds.property.arrowhead]).toEqual(["hollow-triangle", "triangle"]);
    expect(fillOf(subclass.key)).toBe("#ffffff");
    expect(fillOf(property.key)).toBe(routeOf(container, property.key).getAttribute("stroke"));
    expect(arrowOf(container, property.key).querySelector(".edge-label")!.textContent).toBe(property.label);
  });

  it("routes are drawn through the layout points", () => {
    const { container } = view();
    expect(idsOf(container.querySelectorAll("g.edge"))).toEqual(graph.edges.map((e) => e.key));
    for (const { key } of graph.edges) expect(routeOf(container, key).getAttribute("d")).toBe(pathThrough(layout.edges[key]!.points));
  });

  it("clicking a node or an edge selects it; clicking the background clears", () => {
    const onSelect = vi.fn();
    const { container } = view({ onSelect });
    fireEvent.pointerDown(shapeOf(container, `${NS}TDS`)!, { button: 0, clientX: 5, clientY: 5 });
    fireEvent.pointerUp(window, { button: 0, clientX: 5, clientY: 5 });
    expect(onSelect).toHaveBeenLastCalledWith({ kind: "nodes", keys: [`${NS}TDS`] });
    const edge = graph.edges[0]!;
    fireEvent.pointerDown(arrowOf(container, edge.key).querySelector("path.edge-band")!, { button: 0, clientX: 5, clientY: 5 });
    fireEvent.pointerUp(window, { button: 0, clientX: 5, clientY: 5 });
    expect(onSelect).toHaveBeenLastCalledWith({ kind: "edge", key: edge.key });
    fireEvent.pointerDown(container.querySelector("rect.background")!, { button: 0, clientX: 5, clientY: 5 });
    fireEvent.pointerUp(window, { button: 0, clientX: 5, clientY: 5 });
    expect(onSelect).toHaveBeenLastCalledWith(undefined);
  });

  it("marks the selected element", () => {
    const { container } = view({ selection: { kind: "nodes", keys: [`${NS}TDS`] } });
    expect(selectedIds(container)).toEqual([`${NS}TDS`]);
  });

  it("applies the viewport transform", () => {
    const { container } = view({ viewport: { tx: 10, ty: 20, scale: 2 } });
    expect(container.querySelector("g.viewport")!.getAttribute("transform")).toBe("translate(10 20) scale(2)");
  });

  it("shows a message for an empty diagram", () => {
    const { container } = render(
      <DiagramView guide={VARIANT_B} graph={{ ...graph, nodes: [], edges: [] }} layout={{ nodes: {}, edges: {} }} onSelect={() => undefined} onEdit={() => undefined} />,
    );
    expect(container.textContent).toMatch(/nothing to draw/i);
  });
});
