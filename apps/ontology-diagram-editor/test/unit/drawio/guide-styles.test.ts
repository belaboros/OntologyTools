// @vitest-environment jsdom
// Spec 0007 FR-9, AC-10: the draw.io XML exported from the test ontology takes the design guide's
// look: shapes, frames, edges, arrowheads, dashes and line shape. Plus label escaping in HTML values.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { frameLook, type DesignGuide } from "../../../src/guide/index.ts";
import { V5_FRAMES } from "../../support/frames.ts";
import { edgeKey, visibleGraph, type DiagramNode, type Layout } from "../../../src/model/index.ts";
import { autoLayout } from "../../../src/autolayout/index.ts";
import { toDrawio } from "../../../src/drawio/index.ts";
import { readOntology } from "../../../src/reader/index.ts";
import { measureText, ORTHOGONAL, VARIANT_B } from "../../support/guide.ts";
import { readModel, styleMap, valueLines } from "./helpers.ts";

async function exported(guide: DesignGuide) {
  const read = readOntology(readFileSync(join(import.meta.dirname, "../../fixtures/acme-v5.owl.ttl"), "utf8"));
  if (!read.ok) throw new Error(read.error.message);
  const graph = visibleGraph(read.graph, 2, V5_FRAMES);
  const layout = await autoLayout(graph, { guide, measure: measureText });
  const { xml } = toDrawio({ nodes: graph.nodes, edges: graph.edges, frames: graph.frames, layout }, guide);
  return { graph, model: readModel(xml) };
}

describe("draw.io export in the guide's look (AC-10)", () => {
  it("class, individual and frame cells have the guide's fill, stroke, width and rounding", async () => {
    const { graph, model } = await exported(VARIANT_B);
    const frames = new Set(graph.frames.frames.map((f) => f.key));
    const kinds = new Set<string>();
    for (const v of model.vertices) {
      const style = styleMap(v.style);
      const node = graph.nodes.find((n) => n.iri === v.data.iri)!;
      const kind = frames.has(node.key) ? `${node.kind}-frame` : node.kind;
      const spec = frames.has(node.key) ? frameLook(VARIANT_B, node.kind) : VARIANT_B.shapes[node.kind];
      kinds.add(kind);
      expect(style, v.data.iri).toMatchObject({ fillColor: spec.fill, strokeColor: spec.stroke.color, strokeWidth: String(spec.stroke.width) });
      const arc = spec.outline.kind === "pill" ? String(v.h) : String(spec.outline.cornerRadius * 2);
      expect(style.arcSize, v.data.iri).toBe(arc);
    }
    expect([...kinds].sort()).toEqual(["class", "class-frame", "individual", "individual-frame"]);
  });

  it("edges have the guide's end arrow, size and dash; with straight they are not orthogonal", async () => {
    const { model } = await exported(VARIANT_B);
    expect(model.connectors.length).toBeGreaterThan(0);
    const arrow = { triangle: ["block", "1"], "hollow-triangle": ["block", "0"], open: ["open", "0"], none: ["none", undefined] } as const;
    for (const c of model.connectors) {
      const spec = VARIANT_B.lines.kinds[c.data.kind as keyof DesignGuide["lines"]["kinds"]];
      const [endArrow, endFill] = arrow[spec.arrowhead];
      expect([c.style.endArrow, c.style.endFill, c.style.endSize], c.data.kind).toEqual([endArrow, endFill, String(spec.arrowSize)]);
      expect(c.style.dashPattern, c.data.kind).toBe(spec.dash === "none" ? undefined : spec.dash);
      expect(c.style.edgeStyle).toBe("none");
    }
  });

  it("with orthogonal lines the edges are orthogonal", async () => {
    const { model } = await exported(ORTHOGONAL);
    for (const c of model.connectors) expect(c.style.edgeStyle).toBe("orthogonalEdgeStyle");
  });

  it("two-line values hold both lines; a label with markup is escaped", () => {
    const node: DiagramNode = { key: "http://x#A", kind: "individual", label: '<b>&"', iri: "http://x#A", level: 1, types: ["T"] };
    const other: DiagramNode = { key: "http://x#B", kind: "class", label: "B", iri: "http://x#B", level: 1 };
    const key = edgeKey("type", node.key, "http://www.w3.org/1999/02/22-rdf-syntax-ns#type", other.key);
    const layout: Layout = { nodes: { [node.key]: { x: 0, y: 0, w: 150, h: 50 }, [other.key]: { x: 0, y: 200, w: 150, h: 50 } }, edges: { [key]: { points: [[75, 50], [75, 200]] } } };
    const edge = { key, kind: "type" as const, source: node.key, target: other.key, predicate: "rdf:type", label: "a", definedBy: node.key };
    const { xml } = toDrawio({ nodes: [node, other], edges: [edge], layout }, VARIANT_B);
    const model = readModel(xml);
    const value = model.vertices.find((v) => v.data.iri === node.iri)!.data.label!;
    expect(value).not.toContain("<b>");
    expect(valueLines(value)).toEqual(['<b>&"', "a T"]);
    // The edge takes the individual's colour, as on the canvas (FR-3).
    expect(model.connectors[0]!.style.strokeColor).toBe(VARIANT_B.shapes.individual.stroke.color);
  });
});
