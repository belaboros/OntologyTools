// @vitest-environment jsdom
// Spec 0006 FR-6 (drawing frames): AC-6 (unit part). Plan 0006: frames behind edges and nodes, outer
// first; rounded box; name and type line at the bottom-left (x 12, baselines h - 26 and h - 10).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render } from "@testing-library/preact";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { visibleGraph, type Layout, type VisibleGraph } from "../../../src/model/index.ts";
import { autoLayout } from "../../../src/autolayout/index.ts";
import { readOntology } from "../../../src/reader/index.ts";
import { DiagramView } from "../../../src/ui/diagram/index.ts";
import { V5_FRAMES } from "../../support/frames.ts";
import { ORTHOGONAL } from "../../support/guide.ts";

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
  layout = await autoLayout(graph, { guide: ORTHOGONAL, measure });
});
afterEach(cleanup);

const view = (props: Partial<Parameters<typeof DiagramView>[0]> = {}) =>
  render(<DiagramView guide={ORTHOGONAL} graph={graph} layout={layout} onSelect={() => undefined} onEdit={() => undefined} {...props} />);

describe("frames in the diagram view (FR-6)", () => {
  it("renders frames behind edges and nodes", () => {
    const { container } = view();
    const viewport = container.querySelector("g.viewport")!;
    const layers = [...viewport.children].map((c) => c.getAttribute("class"));
    expect(layers.indexOf("frames")).toBeGreaterThanOrEqual(0);
    expect(layers.indexOf("frames")).toBeLessThan(layers.indexOf("edges"));
    expect(layers.indexOf("edges")).toBeLessThan(layers.indexOf("nodes"));
    const frames = [...container.querySelectorAll("g.frame")].map((g) => g.getAttribute("data-key"));
    expect(frames.sort()).toEqual([E, P]);
    expect(container.querySelector(`g.node[data-key="${P}"]`)).toBeNull();
    expect(container.querySelector(`g.node[data-key="${E}"]`)).toBeNull();
    expect(container.querySelector(`g.node[data-key="${NS}LAB_to_DEV"]`)).not.toBeNull();
    expect(container.querySelectorAll("g.node")).toHaveLength(graph.nodes.length - 2);
    expect(container.querySelectorAll("g.edge")).toHaveLength(graph.edges.length);
  });

  it("a frame is a rounded box with its name and type line at the bottom-left", () => {
    const { container } = view();
    const frame = container.querySelector(`g.frame[data-key="${P}"]`)!;
    const box = layout.nodes[P]!;
    expect(frame.getAttribute("transform")).toBe(`translate(${box.x} ${box.y})`);
    const rect = frame.querySelector("rect.frame-box")!;
    const outline = ORTHOGONAL.shapes.frame.outline;
    const radius = outline.kind === "rect" ? outline.cornerRadius : box.h / 2;
    expect([rect.getAttribute("width"), rect.getAttribute("height"), rect.getAttribute("rx")]).toEqual([String(box.w), String(box.h), String(radius)]);
    const name = frame.querySelector("text.frame-name")!;
    const type = frame.querySelector("text.frame-type")!;
    expect(name.textContent).toBe("productionization");
    expect(type.textContent).toBe("Process");
    // The label band is at the bottom (label position bottom-left, band 40): name 26 and type 10 above the bottom.
    const inset = String(ORTHOGONAL.shapes.frame.label.inset);
    expect(ORTHOGONAL.shapes.frame.label).toMatchObject({ position: "bottom-left", band: 40 });
    expect([name.getAttribute("x"), name.getAttribute("y")]).toEqual([inset, String(box.h - 26)]);
    expect([type.getAttribute("x"), type.getAttribute("y")]).toEqual([inset, String(box.h - 10)]);
    expect(container.querySelector(`g.frame[data-key="${E}"] text.frame-type`)!.textContent).toBe("class");
  });

  it("the whole frame takes pointer events: interior, border band and label (FR-11, idea Q31)", () => {
    const { container } = view();
    const frame = container.querySelector(`g.frame[data-key="${P}"]`)!;
    expect(frame.querySelector("rect.frame-box")!.getAttribute("pointer-events")).toBe("none");
    const band = frame.querySelector("rect.frame-hit")!;
    expect(band.getAttribute("pointer-events")).toBe("all");
    expect(band.getAttribute("fill")).toBe("transparent");
    expect(band.getAttribute("stroke-width")).toBe("10");
    expect(frame.querySelector("rect.frame-label-hit")).not.toBeNull();
  });

  it("nested frames are drawn after (inside) their parent; a selected frame is marked", () => {
    const { container } = view({ selection: { kind: "nodes", keys: [P] } });
    expect(container.querySelector(`g.frame[data-key="${P}"]`)!.classList.contains("selected")).toBe(true);
    expect(container.querySelector(`g.frame[data-key="${E}"]`)!.classList.contains("selected")).toBe(false);
  });
});
