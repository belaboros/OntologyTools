// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, fireEvent, render } from "@testing-library/preact";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { DiagramGraph, Layout } from "../../../src/model/index.ts";
import { DiagramView } from "../../../src/ui/diagram/index.ts";
import { load } from "../../../src/codec/index.ts";
import { ORTHOGONAL } from "../../support/guide.ts";

const NS = "http://analytical.platform.acme.org#";
const measure = (t: string) => t.length * 7;
let graph: DiagramGraph;
let layout: Layout;

beforeAll(async () => {
  const text = readFileSync(join(import.meta.dirname, "../../fixtures/acme-v2.owl.ttl"), "utf8") + "\n:Ext a owl:Class ; rdfs:subClassOf <http://other.org/Base> .\n";
  const doc = await load(text, undefined, { guide: ORTHOGONAL, measure });
  if ("parseError" in doc) throw new Error("parse");
  ({ graph, layout } = doc);
});
afterEach(cleanup);

const view = (props: Partial<Parameters<typeof DiagramView>[0]> = {}) =>
  render(<DiagramView guide={ORTHOGONAL} graph={graph} layout={layout} onSelect={() => undefined} onEdit={() => undefined} {...props} />);

describe("DiagramView rendering (FR-4 – FR-9, FR-23)", () => {
  it("draws a node per graph node and an edge per graph edge", () => {
    const { container } = view();
    expect(container.querySelectorAll("g.node")).toHaveLength(graph.nodes.length);
    expect(container.querySelectorAll("g.edge")).toHaveLength(graph.edges.length);
  });

  it("individuals use the individual style", () => {
    const { container } = view();
    const node = container.querySelector(`g.node[data-key="${NS}LAB"]`)!;
    expect(node.classList.contains("node-individual")).toBe(true);
    expect(Number(node.querySelector("rect")!.getAttribute("rx"))).toBeGreaterThan(0);
    const cls = container.querySelector(`g.node[data-key="${NS}Dashboard"]`)!;
    expect(cls.classList.contains("node-class")).toBe(true);
    const outline = ORTHOGONAL.shapes.class.outline;
    expect(Number(cls.querySelector("rect")!.getAttribute("rx") ?? 0)).toBe(outline.kind === "rect" ? outline.cornerRadius : NaN);
  });

  it("external nodes are dashed", () => {
    const { container } = view();
    const rect = container.querySelector('g.node[data-key="http://other.org/Base"] rect')!;
    expect(rect.getAttribute("stroke-dasharray")).toBeTruthy();
  });

  it("title element holds the full IRI; the label is shown", () => {
    const { container } = view();
    const node = container.querySelector(`g.node[data-key="${NS}MLModel"]`)!;
    expect(node.querySelector("title")!.textContent).toBe(`${NS}MLModel`);
    expect(node.querySelector("text")!.textContent).toBe("ML model");
  });

  it("subclass edges end in the guide's subclass arrowhead, property edges in theirs; labels are drawn", () => {
    const { container } = view();
    const arrowheadOf = (path: Element) => {
      const id = /^url\(#(.+)\)$/.exec(path.getAttribute("marker-end") ?? "")![1]!;
      return container.querySelector(`marker#${CSS.escape(id)}`)!.getAttribute("data-arrowhead");
    };
    const sub = container.querySelector("g.edge.edge-subclass path.route")!;
    expect(arrowheadOf(sub)).toBe(ORTHOGONAL.lines.kinds.subclass.arrowhead);
    const prop = container.querySelector("g.edge.edge-property")!;
    expect(arrowheadOf(prop.querySelector("path.route")!)).toBe(ORTHOGONAL.lines.kinds.property.arrowhead);
    expect(prop.querySelector("text.edge-label")!.textContent).toBe(graph.edges.find((e) => e.kind === "property")!.label);
  });

  it("routes are drawn as orthogonal paths through the layout points", () => {
    const { container } = view();
    const edge = graph.edges[0]!;
    const d = container.querySelector(`g.edge[data-key="${CSS.escape(edge.key)}"] path.route`)!.getAttribute("d")!;
    expect(d).toBe("M" + layout.edges[edge.key]!.points.map(([x, y]) => `${x} ${y}`).join(" L"));
  });

  it("clicking a node or an edge selects it; clicking the background clears", () => {
    const onSelect = vi.fn();
    const { container } = view({ onSelect });
    fireEvent.pointerDown(container.querySelector(`g.node[data-key="${NS}TDS"]`)!, { button: 0, clientX: 5, clientY: 5 });
    fireEvent.pointerUp(window, { button: 0, clientX: 5, clientY: 5 });
    expect(onSelect).toHaveBeenLastCalledWith({ kind: "nodes", keys: [`${NS}TDS`] });
    const edge = graph.edges[0]!;
    fireEvent.pointerDown(container.querySelector(`g.edge[data-key="${CSS.escape(edge.key)}"] path.hit`)!, { button: 0, clientX: 5, clientY: 5 });
    fireEvent.pointerUp(window, { button: 0, clientX: 5, clientY: 5 });
    expect(onSelect).toHaveBeenLastCalledWith({ kind: "edge", key: edge.key });
    fireEvent.pointerDown(container.querySelector("rect.background")!, { button: 0, clientX: 5, clientY: 5 });
    fireEvent.pointerUp(window, { button: 0, clientX: 5, clientY: 5 });
    expect(onSelect).toHaveBeenLastCalledWith(undefined);
  });

  it("marks the selected element", () => {
    const { container } = view({ selection: { kind: "nodes", keys: [`${NS}TDS`] } });
    expect(container.querySelector(`g.node[data-key="${NS}TDS"]`)!.classList.contains("selected")).toBe(true);
  });

  it("applies the viewport transform", () => {
    const { container } = view({ viewport: { tx: 10, ty: 20, scale: 2 } });
    expect(container.querySelector("g.viewport")!.getAttribute("transform")).toBe("translate(10 20) scale(2)");
  });

  it("shows a message for an empty diagram", () => {
    const { container } = render(
      <DiagramView guide={ORTHOGONAL} graph={{ ...graph, nodes: [], edges: [] }} layout={{ nodes: {}, edges: {} }} onSelect={() => undefined} onEdit={() => undefined} />,
    );
    expect(container.textContent).toMatch(/nothing to draw/i);
  });
});
