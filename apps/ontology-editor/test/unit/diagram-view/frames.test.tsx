// @vitest-environment jsdom
// Spec 0006 FR-6 (drawing frames): AC-6 (unit part). Plan 0006: frames behind edges and nodes, outer
// first; rounded box; name and type line at the bottom-left.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render } from "@testing-library/preact";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { visibleGraph, type Layout, type VisibleGraph } from "../../../src/model/index.ts";
import { autoLayout } from "../../../src/autolayout/index.ts";
import { readOntology } from "../../../src/reader/index.ts";
import { DiagramView } from "../../../src/ui/diagram/index.ts";
import { V5_FRAMES } from "../../support/frames.ts";
import { idsOf, outlineOf, selectedIds, shapeOf } from "../../support/canvas.ts";
import { VARIANT_B } from "../../support/guide.ts";

const NS = "http://analytical.platform.acme.org#";
const P = `${NS}Productionization`;
const E = `${NS}Environment`;
const measure = (t: string) => t.length * 7;
let graph: VisibleGraph;
let layout: Layout;

beforeAll(async () => {
  const read = readOntology(readFileSync(join(import.meta.dirname, "../../fixtures/acme-v5.owl.ttl"), "utf8"));
  if (!read.ok) throw new Error("parse");
  graph = visibleGraph(read.graph, 2, V5_FRAMES);
  layout = await autoLayout(graph, { guide: VARIANT_B, measure });
});
afterEach(cleanup);

const view = (props: Partial<Parameters<typeof DiagramView>[0]> = {}) =>
  render(<DiagramView guide={VARIANT_B} graph={graph} layout={layout} onSelect={() => undefined} onEdit={() => undefined} {...props} />);

describe("frames in the diagram view (FR-6)", () => {
  it("renders frames behind edges and nodes", () => {
    const { container } = view();
    const layers = [...container.querySelectorAll("g.shape, g.edge")].map((g) => g.getAttribute("class"));
    expect(layers.filter((layer, i) => layer !== layers[i - 1])).toEqual(["shape frame", "edge", "shape shape"]);
    expect(idsOf(container.querySelectorAll("g.shape.frame")).sort()).toEqual([E, P]);
    expect(shapeOf(container, `${NS}LAB_to_DEV`)!.getAttribute("class")).toBe("shape shape");
    expect(container.querySelectorAll("g[class=\"shape shape\"]")).toHaveLength(graph.nodes.length - 2);
    expect(container.querySelectorAll("g.edge")).toHaveLength(graph.edges.length);
  });

  it("a frame is a rounded box with its name and type line at the bottom-left", () => {
    const { container } = view();
    const box = layout.nodes[P]!;
    const outline = VARIANT_B.shapes.frame.outline;
    const radius = outline.kind === "rect" ? outline.cornerRadius : box.h / 2;
    expect(["x", "y", "width", "height", "rx"].map((name) => Number(outlineOf(container, P).getAttribute(name)))).toEqual([box.x, box.y, box.w, box.h, radius]);
    const [name, type] = [...shapeOf(container, P)!.querySelectorAll<Element>("text")] as [Element, Element];
    expect([name.textContent, type.textContent]).toEqual(["productionization", "Process"]);
    // Both lines are in the label band at the bottom (label position bottom-left, band 40), the name first.
    const { position, band } = VARIANT_B.shapes.frame.label;
    expect(position).toBe("bottom-left");
    const [nameY, typeY] = [name, type].map((el) => Number(el.getAttribute("y"))) as [number, number];
    expect(nameY).toBeGreaterThan(box.y + box.h - band);
    expect(typeY).toBeGreaterThan(nameY);
    expect(typeY).toBeLessThan(box.y + box.h);
    for (const el of [name, type]) expect([el.getAttribute("text-anchor"), Number(el.getAttribute("x")) < box.x + 20]).toEqual(["start", true]);
    expect([...shapeOf(container, E)!.querySelectorAll("text")].map((el) => el.textContent)[1]).toBe("class");
  });

  it("the whole frame takes presses, its interior too (FR-11, idea Q31)", () => {
    const { container } = view();
    expect(outlineOf(container, P).getAttribute("pointer-events")).toBe("all");
  });

  it("only a selected frame is marked, and has handles", () => {
    const { container } = view({ selection: { kind: "nodes", keys: [P] } });
    expect(selectedIds(container)).toEqual([P]);
    expect(container.querySelectorAll(".resize-handle")).toHaveLength(8);
    cleanup();
    expect(view().container.querySelector(".resize-handle")).toBeNull();
  });
});
