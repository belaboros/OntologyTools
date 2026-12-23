// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { downloadSvg, drawnDiagram, toSvg } from "../../../src/ui/diagram/index.ts";
import { load } from "../../../src/codec/index.ts";
import { VARIANT_B } from "../../support/guide.ts";
import { idsOf, pathThrough, routeOf } from "../../support/canvas.ts";
import { editorOf } from "../../support/editor.ts";
import { EMPTY_FRAME_TREE, type Layout, type VisibleGraph } from "../../../src/model/index.ts";

const measure = (t: string) => t.length * 7;

async function acme() {
  const text = readFileSync(join(import.meta.dirname, "../../fixtures/acme-v2.owl.ttl"), "utf8");
  const doc = await load(text, undefined, { guide: VARIANT_B, measure });
  if ("parseError" in doc) throw new Error("parse");
  return doc;
}

const exported = (graph: Pick<VisibleGraph, "nodes" | "edges">, layout: Layout) => new DOMParser().parseFromString(toSvg(drawnDiagram(graph, layout, VARIANT_B, measure)), "image/svg+xml");

afterEach(() => vi.restoreAllMocks());

describe("Export SVG (FR-24)", () => {
  it("has every shape, arrow and text, and nothing of the editor", async () => {
    const { graph, layout } = await acme();
    const doc = exported(graph, layout);
    expect(doc.querySelector("parsererror")).toBeNull();
    const texts = [...doc.querySelectorAll("text")].map((t) => t.textContent);
    for (const node of graph.nodes) expect(texts, node.key).toContain(node.label);
    for (const edge of graph.edges) if (edge.label) expect(texts, edge.key).toContain(edge.label);
    expect(idsOf(doc.querySelectorAll("g.shape")).sort()).toEqual(graph.nodes.map((n) => n.key).sort());
    expect(idsOf(doc.querySelectorAll("g.edge")).sort()).toEqual(graph.edges.map((e) => e.key).sort());
    expect(doc.querySelector(".selection-outline, .end-handle, .resize-handle, .edge-band, .background, style")).toBeNull();
    expect(doc.querySelector("g.shape rect")!.getAttribute("fill")).toMatch(/^#/);
  });

  it("spec 0023 AC-16: placed ends", async () => {
    const { graph, layout } = await acme();
    const { key } = graph.edges[0]!;
    const moved = editorOf({ ...graph, frames: EMPTY_FRAME_TREE }, VARIANT_B, measure).end(layout, key, "source", { side: "left", at: 0.25 });
    const { points, placed } = moved.edges[key]!;
    expect(placed).toEqual({ source: { side: "left", at: 0.25 } });
    expect(points).not.toEqual(layout.edges[key]!.points);
    expect(routeOf(exported(graph, moved), key).getAttribute("d")).toBe(pathThrough(points));
  });

  it("the viewBox holds everything, whatever part the screen shows", async () => {
    const { graph, layout } = await acme();
    const root = exported(graph, layout).documentElement;
    const [x, y, w, h] = root.getAttribute("viewBox")!.split(" ").map(Number) as [number, number, number, number];
    for (const box of Object.values(layout.nodes)) {
      expect(box.x).toBeGreaterThan(x);
      expect(box.y).toBeGreaterThan(y);
      expect(box.x + box.w).toBeLessThan(x + w);
      expect(box.y + box.h).toBeLessThan(y + h);
    }
    expect(root.getAttribute("width")).toBe(String(w));
    expect(root.getAttribute("xmlns")).toBe("http://www.w3.org/2000/svg");
  });

  it("downloads through a Blob link with the given name", () => {
    const click = vi.fn();
    const created: HTMLAnchorElement[] = [];
    const original = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
      const el = original(tag);
      if (tag === "a") {
        (el as HTMLAnchorElement).click = click;
        created.push(el as HTMLAnchorElement);
      }
      return el;
    });
    URL.createObjectURL = vi.fn(() => "blob:local/1");
    URL.revokeObjectURL = vi.fn();
    downloadSvg("<svg/>", "acme-v2.owl.svg");
    expect(click).toHaveBeenCalled();
    expect(created[0]!.download).toBe("acme-v2.owl.svg");
    expect(created[0]!.href).toBe("blob:local/1");
  });
});
