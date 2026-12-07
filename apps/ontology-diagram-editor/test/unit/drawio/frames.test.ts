// @vitest-environment jsdom
// Spec 0006 FR-13 (copy for draw.io with frames): AC-13. Copied frames are container cells (outer
// first), their copied members and nested frames are children with geometry relative to them, and a
// member copied without its frame is a plain shape on the default layer.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { frameStyle, toDrawio } from "../../../src/drawio/index.ts";
import { frameLook } from "../../../src/guide/index.ts";
import { autoLayout } from "../../../src/autolayout/index.ts";
import { readOntology } from "../../../src/reader/index.ts";
import { visibleGraph, type Box, type Layout, type VisibleGraph } from "../../../src/model/index.ts";
import { styleMap, valueLines } from "./helpers.ts";
import { V5_FRAMES } from "../../support/frames.ts";
import { ORTHOGONAL } from "../../support/guide.ts";

const NS = "http://analytical.platform.acme.org#";
const P = `${NS}Productionization`;
const E = `${NS}Environment`;
const STEPS = ["LAB_to_DEV", "DEV_to_ACC", "ACC_to_PRD"].map((k) => NS + k);
const ENVS = ["LAB", "DEV", "ACC", "PRD"].map((k) => NS + k);
let graph: VisibleGraph;
let layout: Layout;

beforeAll(async () => {
  const read = readOntology(readFileSync(join(import.meta.dirname, "../../fixtures/acme-v5.owl.ttl"), "utf8"));
  if (!read.ok) throw new Error("parse");
  graph = visibleGraph(read.graph, 2, V5_FRAMES);
  layout = await autoLayout(graph, { guide: ORTHOGONAL, measure: (t) => t.length * 7 });
});

interface Cell {
  id: string;
  iri?: string | undefined;
  label?: string | undefined;
  parent: string;
  style: string;
  geometry: Box;
}

/** Every vertex (an <object> with an mxCell vertex="1") in document order. */
function vertices(xml: string): Cell[] {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  return [...doc.querySelectorAll("object")].flatMap((obj) => {
    const cell = obj.querySelector("mxCell")!;
    if (cell.getAttribute("vertex") !== "1") return [];
    const g = cell.querySelector("mxGeometry")!;
    const n = (name: string) => Number(g.getAttribute(name) ?? 0);
    return [{ id: obj.getAttribute("id")!, iri: obj.getAttribute("iri") ?? undefined, label: obj.getAttribute("label") ?? undefined, parent: cell.getAttribute("parent")!, style: cell.getAttribute("style")!, geometry: { x: n("x"), y: n("y"), w: n("width"), h: n("height") } }];
  });
}

const byIri = (cells: Cell[], iri: string) => cells.find((c) => c.iri === iri)!;
const kindOf = (key: string) => graph.nodes.find((n) => n.key === key)!.kind;

describe("copy for draw.io with frames (FR-13, AC-13)", () => {
  it("v5 level 2", () => {
    const { xml } = toDrawio({ nodes: graph.nodes, edges: graph.edges, frames: graph.frames, layout }, ORTHOGONAL);
    const cells = vertices(xml);
    for (const [frame, members] of [[P, STEPS], [E, ENVS]] as const) {
      const f = byIri(cells, frame);
      const look = frameLook(ORTHOGONAL, kindOf(frame));
      expect(styleMap(f.style)).toMatchObject({ container: "1", collapsible: "0", rounded: "1", fillColor: look.fill, strokeColor: look.stroke.color, align: "left", verticalAlign: "bottom" });
      expect(f.style).toBe(frameStyle(ORTHOGONAL, kindOf(frame), f.geometry.h));
      expect(f.parent).toBe("1");
      for (const m of members) {
        const c = byIri(cells, m);
        expect(c.parent, m).toBe(f.id);
        const box = layout.nodes[m]!;
        const fb = layout.nodes[frame]!;
        expect(c.geometry, m).toEqual({ x: box.x - fb.x, y: box.y - fb.y, w: box.w, h: box.h });
      }
    }
    expect(valueLines(byIri(cells, P).label!)).toEqual(["productionization", "Process"]);
    expect(valueLines(byIri(cells, E).label!)).toEqual(["Environment", "class"]);
    expect(xml).toContain("productionization&lt;/span&gt;&lt;br&gt;");
  });

  it("frames come first (outer first), then connectors, then plain vertices; a parent precedes its children", () => {
    const { xml } = toDrawio({ nodes: graph.nodes, edges: graph.edges, frames: graph.frames, layout }, ORTHOGONAL);
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    const order = [...doc.querySelector("root")!.children].map((el) => {
      const cell = el.tagName === "object" ? el.querySelector("mxCell")! : el;
      if (cell.getAttribute("edge") === "1") return "edge";
      if (el.tagName === "object" && cell.getAttribute("style")?.includes("container=1")) return "frame";
      return el.tagName === "object" ? "vertex" : "other";
    });
    expect(order.filter((o) => o === "frame")).toHaveLength(2);
    expect(order.indexOf("frame")).toBeLessThan(order.indexOf("edge"));
    const firstEdge = order.indexOf("edge");
    expect(order.lastIndexOf("frame")).toBeLessThan(firstEdge);
    expect(order.indexOf("vertex")).toBeGreaterThan(order.lastIndexOf("edge") - 1);
  });

  it("copy of :LAB_to_DEV alone", () => {
    const node = graph.nodes.find((n) => n.key === `${NS}LAB_to_DEV`)!;
    const cells = vertices(toDrawio({ nodes: [node], edges: [], frames: graph.frames, layout }, ORTHOGONAL).xml);
    expect(cells).toHaveLength(1);
    expect(cells[0]!.parent).toBe("1");
    expect(cells[0]!.style).not.toContain("container=1");
    expect(cells[0]!.geometry).toMatchObject({ x: 0, y: 0 });
  });

  it("a frame copied alone is still a container, drawn empty", () => {
    const node = graph.nodes.find((n) => n.key === P)!;
    const cells = vertices(toDrawio({ nodes: [node], edges: [], frames: graph.frames, layout }, ORTHOGONAL).xml);
    expect(cells).toHaveLength(1);
    expect(cells[0]!.style).toBe(frameStyle(ORTHOGONAL, node.kind, layout.nodes[P]!.h));
    expect(cells[0]!.geometry).toEqual({ x: 0, y: 0, w: layout.nodes[P]!.w, h: layout.nodes[P]!.h });
  });
});
