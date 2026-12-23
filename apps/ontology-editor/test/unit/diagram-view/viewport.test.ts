// Fit, zoom and centring of the canvas (FR-23, spec 0025 FR-8). Fit and zoom are the package's; the app gives them
// the drawn diagram and shows a box in the middle by itself.
import { describe, expect, it } from "vitest";
import type { DiagramGraph, Layout } from "../../../src/model/index.ts";
import type { Point } from "../../../src/model/index.ts";
import { centerOn, drawnDiagram, fitView, IDENTITY, zoomAt, type Viewport } from "../../../src/ui/diagram/index.ts";
import { VARIANT_B } from "../../support/guide.ts";

const node = (key: string): DiagramGraph["nodes"][0] => ({ key, kind: "class", label: key, iri: key, level: 1 });
const edge = { key: "subclass a p b", kind: "subclass", source: "a", target: "b", predicate: "p", label: "", definedBy: "a" } as const;
const graph = { nodes: [node("a"), node("b")], edges: [edge] };
const layout: Layout = {
  nodes: { a: { x: 100, y: 50, w: 80, h: 30 }, b: { x: 600, y: 400, w: 120, h: 30 } },
  edges: { [edge.key]: { points: [[140, 80], [140, 700], [660, 700], [660, 430]], label: { dx: 0, dy: -10 } } },
};
const measure = (text: string) => text.length * 7;
const toScreen = ({ tx, ty, scale }: Viewport, [x, y]: Point): Point => [x * scale + tx, y * scale + ty];

describe("viewport (FR-23)", () => {
  it("zoom keeps the given point fixed and has limits", () => {
    const vp = { tx: 30, ty: -20, scale: 1.5 };
    const cursor: Point = [250, 180];
    const world: Point = [(cursor[0] - vp.tx) / vp.scale, (cursor[1] - vp.ty) / vp.scale];
    const zoomed = zoomAt(vp, 2, cursor);
    expect(zoomed.scale).toBe(3);
    const [x, y] = toScreen(zoomed, world);
    expect(x).toBeCloseTo(cursor[0]);
    expect(y).toBeCloseTo(cursor[1]);
    expect(zoomAt(IDENTITY, 1e6, [0, 0]).scale).toBeLessThanOrEqual(160);
    expect(zoomAt(IDENTITY, 0.0001, [0, 0]).scale).toBeGreaterThanOrEqual(0.05);
  });

  it("fit shows all boxes and routes", () => {
    const pane = { w: 400, h: 300 };
    const vp = fitView(drawnDiagram(graph, layout, VARIANT_B, measure), pane);
    const corners = Object.values(layout.nodes).flatMap((b): Point[] => [[b.x, b.y], [b.x + b.w, b.y + b.h]]);
    for (const point of [...corners, ...layout.edges[edge.key]!.points]) {
      const [x, y] = toScreen(vp, point);
      expect(Math.min(x, y)).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(pane.w);
      expect(y).toBeLessThanOrEqual(pane.h);
    }
  });

  it("fit does not blow up a tiny diagram beyond 100 %", () => {
    const tiny = drawnDiagram({ nodes: [node("a")], edges: [] }, { nodes: { a: { x: 0, y: 0, w: 10, h: 10 } }, edges: {} }, VARIANT_B, measure);
    expect(fitView(tiny, { w: 1000, h: 800 }).scale).toBe(1);
  });

  it("centerOn puts a box in the middle of the pane", () => {
    const vp = centerOn({ tx: 0, ty: 0, scale: 2 }, layout.nodes.b!, { w: 400, h: 300 });
    const [cx, cy] = toScreen(vp, [660, 415]);
    expect(cx).toBeCloseTo(200);
    expect(cy).toBeCloseTo(150);
    expect(vp.scale).toBe(2);
  });
});
