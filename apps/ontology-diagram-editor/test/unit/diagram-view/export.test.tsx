// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DiagramView, downloadSvg, exportSvg } from "../../../src/ui/diagram/index.ts";
import { load } from "../../../src/codec/index.ts";
import { ORTHOGONAL } from "../../support/guide.ts";

afterEach(cleanup);

async function acme() {
  const text = readFileSync(join(import.meta.dirname, "../../fixtures/acme-v2.owl.ttl"), "utf8");
  const doc = await load(text, undefined, { guide: ORTHOGONAL, measure: (t) => t.length * 7 });
  if ("parseError" in doc) throw new Error("parse");
  return doc;
}

describe("Export SVG (FR-24)", () => {
  it("export contains every node label and edge label, no overlays", async () => {
    const { graph, layout } = await acme();
    const selected = graph.edges[0]!.key;
    const { container } = render(
      <DiagramView guide={ORTHOGONAL} graph={graph} layout={layout} selection={{ kind: "edge", key: selected }} viewport={{ tx: 300, ty: -50, scale: 0.5 }} onSelect={() => undefined} onEdit={() => undefined} />,
    );
    const svgText = exportSvg(container.querySelector("svg")!, layout);
    const doc = new DOMParser().parseFromString(svgText, "image/svg+xml");
    expect(doc.querySelector("parsererror")).toBeNull();
    const texts = [...doc.querySelectorAll("text")].map((t) => t.textContent);
    for (const node of graph.nodes) expect(texts, node.key).toContain(node.label);
    for (const edge of graph.edges) if (edge.label) expect(texts, edge.key).toContain(edge.label);
    expect(doc.querySelector(".overlay, .segment-handle, .hit")).toBeNull();
    expect(doc.querySelector(".selected")).toBeNull();
    // The look travels as presentation attributes (spec 0007), the inline style only with rules without visual values.
    expect(doc.querySelector("style")!.textContent).toContain(".node text");
    expect(doc.querySelector("g.node rect.node-box")!.getAttribute("fill")).toMatch(/^#/);
    expect(doc.querySelector(".selection-outline")).toBeNull();
  });

  it("sets the viewBox to the content bounds plus a margin and drops the screen transform", async () => {
    const { graph, layout } = await acme();
    const { container } = render(<DiagramView guide={ORTHOGONAL} graph={graph} layout={layout} viewport={{ tx: 300, ty: -50, scale: 0.5 }} onSelect={() => undefined} onEdit={() => undefined} />);
    const doc = new DOMParser().parseFromString(exportSvg(container.querySelector("svg")!, layout), "image/svg+xml");
    const root = doc.documentElement;
    const [x, y, w, h] = root.getAttribute("viewBox")!.split(" ").map(Number);
    const xs = Object.values(layout.nodes).map((b) => b.x);
    expect(x).toBeLessThan(Math.min(...xs));
    expect(w).toBeGreaterThan(0);
    expect(h).toBeGreaterThan(0);
    expect(y).toBeDefined();
    expect(root.getAttribute("width")).toBe(String(w));
    expect(root.getAttribute("xmlns")).toBe("http://www.w3.org/2000/svg");
    expect(root.querySelector("g.viewport")!.getAttribute("transform")).toBeNull();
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
    vi.restoreAllMocks();
  });
});
