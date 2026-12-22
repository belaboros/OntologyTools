// @vitest-environment jsdom
// Spec 0007 AC-3 - AC-6 and edge cases: the diagram is drawn in the design guide's look.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import { frameLook, type DesignGuide } from "../../../src/guide/index.ts";
import { V5_FRAMES } from "../../support/frames.ts";
import { edgeKey, visibleGraph, type Layout, type Level, type VisibleGraph } from "../../../src/model/index.ts";
import { autoLayout } from "../../../src/autolayout/index.ts";
import { readOntology } from "../../../src/reader/index.ts";
import { DiagramView } from "../../../src/ui/diagram/index.ts";
import { arrowOf, outlineOf, shapeOf } from "../../support/canvas.ts";
import { measureText, VARIANT_B, WIDE } from "../../support/guide.ts";


async function draw(fixture: string, level: Level, guide: DesignGuide = VARIANT_B): Promise<{ container: Element; graph: VisibleGraph }> {
  const read = readOntology(readFileSync(join(import.meta.dirname, "../../fixtures", fixture), "utf8"));
  if (!read.ok) throw new Error(read.error.message);
  const graph = visibleGraph(read.graph, level, fixture.startsWith("acme-v5") ? V5_FRAMES : {});
  const layout = await autoLayout(graph, { guide, measure: measureText });
  const { container } = render(<DiagramView guide={guide} measure={measureText} graph={graph} layout={layout} onSelect={() => undefined} onEdit={() => undefined} />);
  return { container, graph };
}

const attrs = (el: Element, ...names: string[]) => names.map((n) => el.getAttribute(n));

/** The marker element an edge path points to. */
function markerOf(container: Element, path: Element): Element {
  const id = /^url\(#(.+)\)$/.exec(path.getAttribute("marker-end") ?? "")?.[1];
  if (!id) throw new Error("no marker-end");
  return container.querySelector(`marker#${CSS.escape(id)}`)!;
}

/** The outlines of the plain shapes, or frames, of a kind. */
const outlines = (container: Element, graph: VisibleGraph, kind: string, role: "shape" | "frame") =>
  graph.nodes.filter((n) => n.kind === kind && shapeOf(container, n.key)!.getAttribute("class") === `shape ${role}`).map((n) => outlineOf(container, n.key));

afterEach(cleanup);

describe("shapes (AC-3)", () => {
  it("classes, individuals and frames take the guide's outline, fill and stroke", async () => {
    const { container, graph } = await draw("acme-v5.owl.ttl", 2);
    const g = VARIANT_B.shapes;
    const classes = outlines(container, graph, "class", "shape");
    const individuals = outlines(container, graph, "individual", "shape");
    const classFrames = outlines(container, graph, "class", "frame");
    const individualFrames = outlines(container, graph, "individual", "frame");
    const frames = [...classFrames, ...individualFrames];
    expect(classes.length).toBeGreaterThan(0);
    expect(individuals.length).toBeGreaterThan(0);
    expect(frames.length).toBeGreaterThan(0);
    const classRadius = g.class.outline.kind === "rect" ? String(g.class.outline.cornerRadius) : "";
    for (const r of classes) expect(attrs(r, "rx", "fill", "stroke", "stroke-width")).toEqual([classRadius, g.class.fill, g.class.stroke.color, String(g.class.stroke.width)]);
    for (const r of individuals) {
      expect(Number(r.getAttribute("rx"))).toBe(Number(r.getAttribute("height")) / 2);
      expect(attrs(r, "fill", "stroke")).toEqual([g.individual.fill, g.individual.stroke.color]);
    }
    for (const [kind, rects] of [["class", classFrames], ["individual", individualFrames]] as const) {
      const look = frameLook(VARIANT_B, kind);
      for (const r of rects) expect(attrs(r, "fill", "stroke", "stroke-width")).toEqual([look.fill, look.stroke.color, String(look.stroke.width)]);
    }
  });

  it("an external term is dashed in the external colours", async () => {
    const { container, graph } = await draw("external.owl.ttl", 4);
    const rect = outlines(container, graph, "external", "shape")[0]!;
    const e = VARIANT_B.shapes.external;
    expect(attrs(rect, "fill", "stroke", "stroke-dasharray")).toEqual([e.fill, e.stroke.color, e.stroke.dash]);
  });
});

describe("colours by kind (AC-4)", () => {
  it("an edge takes its source shape's line colour", async () => {
    const { container, graph } = await draw("acme-v5.owl.ttl", 2);
    const kindOf = new Map(graph.nodes.map((n) => [n.key, n.kind]));
    const isFrame = new Set(graph.frames.frames.map((f) => f.key));
    const type = graph.edges.find((e) => e.kind === "type" && kindOf.get(e.source) === "individual" && !isFrame.has(e.source))!;
    const teal = VARIANT_B.shapes.individual.stroke.color;
    const g = arrowOf(container, type.key);
    const path = g.querySelector("path.route")!;
    expect(path.getAttribute("stroke")).toBe(teal);
    expect(markerOf(container, path).querySelector("path")!.getAttribute("fill")).toBe(teal);
    expect(g.querySelector(".edge-label text")!.getAttribute("fill")).toBe(teal);
    const sub = graph.edges.find((e) => e.kind === "subclass" && !isFrame.has(e.source))!;
    expect(arrowOf(container, sub.key).querySelector("path.route")!.getAttribute("stroke")).toBe(VARIANT_B.shapes.class.stroke.color);
  });

  it("an edge from an external term takes the external colour", () => {
    // The reader makes external terms only as edge targets, so this graph is built by hand.
    const x = { key: "http://other.org/X", kind: "external" as const, label: "o:X", iri: "http://other.org/X", level: 1 as const };
    const c = { key: "http://x#C", kind: "class" as const, label: ":C", iri: "http://x#C", level: 1 as const };
    const edge = { key: edgeKey("subclass", x.key, "http://www.w3.org/2000/01/rdf-schema#subClassOf", c.key), kind: "subclass" as const, source: x.key, target: c.key, predicate: "sub", label: "", definedBy: x.key };
    const layout: Layout = {
      nodes: { [x.key]: { x: 0, y: 0, w: 150, h: 50 }, [c.key]: { x: 0, y: 200, w: 150, h: 50 } },
      edges: { [edge.key]: { points: [[75, 50], [75, 200]] } },
    };
    const { container } = render(<DiagramView guide={VARIANT_B} measure={measureText} graph={{ nodes: [x, c], edges: [edge] }} layout={layout} onSelect={() => undefined} onEdit={() => undefined} />);
    expect(arrowOf(container, edge.key).querySelector("path.route")!.getAttribute("stroke")).toBe(VARIANT_B.shapes.external.stroke.color);
  });
});

describe("two text lines (AC-5)", () => {
  const lines = (container: Element, key: string) => [...shapeOf(container, key)!.querySelectorAll("text")];

  it(":LAB_to_DEV shows its label and `a PromotionStep`, each line in its own font", async () => {
    const { container } = await draw("acme-v5.owl.ttl", 4);
    const [first, second] = lines(container, "http://analytical.platform.acme.org#LAB_to_DEV");
    expect([first!.textContent, second!.textContent]).toEqual(["promotion LAB → DEV", "a PromotionStep"]);
    const [f1, f2] = VARIANT_B.shapes.individual.text;
    expect(attrs(first!, "font-size", "fill")).toEqual([String(f1.size), f1.color]);
    expect(attrs(second!, "font-size", "fill")).toEqual([String(f2.size), f2.color]);
  });

  it("a class shows `⊑ <superclass>` or `class`; an external term one line", async () => {
    const { container, graph } = await draw("acme-v5.owl.ttl", 4);
    const drawn = (key: string) => shapeOf(container, key)!.getAttribute("class") === "shape shape";
    const sub = graph.nodes.find((n) => n.kind === "class" && n.superclasses?.length && drawn(n.key))!;
    const parent = graph.edges.find((e) => e.kind === "subclass" && e.source === sub.key)!.target;
    expect(lines(container, sub.key)[1]!.textContent).toBe(`⊑ ${graph.nodes.find((n) => n.key === parent)!.label}`);
    const root = graph.nodes.find((n) => n.kind === "class" && !n.superclasses && drawn(n.key))!;
    expect(lines(container, root.key)[1]!.textContent).toBe("class");
    const external = await draw("external.owl.ttl", 4);
    const externals = external.graph.nodes.filter((n) => n.kind === "external").map((n) => shapeOf(external.container, n.key)!);
    expect(externals.length).toBeGreaterThan(0);
    for (const g of externals) expect(g.querySelectorAll("text")).toHaveLength(1);
  });

  it("text never spills over the border: each line fits inside the box with its padding", async () => {
    const { container, graph } = await draw("acme-v5.owl.ttl", 4);
    for (const node of graph.nodes) {
      const g = shapeOf(container, node.key)!;
      if (g.getAttribute("class") !== "shape shape") continue;
      const w = Number(outlineOf(container, node.key).getAttribute("width"));
      const shape = VARIANT_B.shapes[node.kind];
      [...g.querySelectorAll("text")].forEach((t, i) => {
        expect(measureText(t.textContent ?? "", shape.text[i]!) + 2 * shape.size.paddingX, node.key).toBeLessThanOrEqual(w);
      });
    }
  });
});

describe("arrowheads and lines (AC-6)", () => {
  it("arrowheads and dashes per edge kind", async () => {
    const { container, graph } = await draw("acme-v5.owl.ttl", 4);
    const isFrame = new Set(graph.frames.frames.map((f) => f.key));
    const drawn = graph.edges;
    for (const kind of ["subclass", "type", "property", "assertion"] as const) {
      const edge = drawn.find((e) => e.kind === kind && !isFrame.has(e.source));
      if (!edge) continue;
      const path = arrowOf(container, edge.key).querySelector("path.route")!;
      const spec = VARIANT_B.lines.kinds[kind];
      const fill = markerOf(container, path).querySelector("path")!.getAttribute("fill");
      expect(fill === path.getAttribute("stroke"), kind).toBe(spec.arrowhead === "triangle");
      expect(path.getAttribute("stroke-dasharray"), kind).toBe(spec.dash === "none" ? null : spec.dash);
    }
    expect(VARIANT_B.lines.kinds.subclass.arrowhead).toBe("hollow-triangle");
    expect(VARIANT_B.lines.kinds.type.dash).toBe("4 3");
    const sub = drawn.find((e) => e.kind === "subclass")!;
    const hollow = markerOf(container, arrowOf(container, sub.key).querySelector("path.route")!).querySelector("path")!;
    expect(hollow.getAttribute("fill")).toBe("#ffffff");
  });

  it("a test guide's line width reaches the stroke", async () => {
    const { container, graph } = await draw("acme-v5.owl.ttl", 4, WIDE);
    const edge = graph.edges.find((e) => e.kind === "property")!;
    const path = arrowOf(container, edge.key).querySelector("path.route")!;
    expect(path.getAttribute("stroke-width")).toBe(String(WIDE.lines.width));
  });
});
