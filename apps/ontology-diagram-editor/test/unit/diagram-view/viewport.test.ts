import { describe, expect, it } from "vitest";
import type { Layout } from "../../../src/model/index.ts";
import { centerOn, contentBounds, fitView, pan, toScreen, toWorld, zoomAt, IDENTITY } from "../../../src/ui/diagram/index.ts";

const layout: Layout = {
  nodes: { a: { x: 100, y: 50, w: 80, h: 30 }, b: { x: 600, y: 400, w: 120, h: 30 } },
  edges: { "subclass a p b": { points: [[140, 80], [140, 700], [660, 700], [660, 430]], label: { dx: 0, dy: -10 } } },
};

describe("viewport (FR-23)", () => {
  it("zoom keeps the cursor point fixed", () => {
    const vp = { tx: 30, ty: -20, scale: 1.5 };
    const cursor: [number, number] = [250, 180];
    const before = toWorld(vp, cursor);
    const zoomed = zoomAt(vp, 2, cursor);
    expect(zoomed.scale).toBe(3);
    const after = toWorld(zoomed, cursor);
    expect(after[0]).toBeCloseTo(before[0]);
    expect(after[1]).toBeCloseTo(before[1]);
  });

  it("zoom is clamped", () => {
    expect(zoomAt(IDENTITY, 1e6, [0, 0]).scale).toBeLessThanOrEqual(160);
    expect(zoomAt(IDENTITY, 0.0001, [0, 0]).scale).toBeGreaterThanOrEqual(0.05);
  });

  it("pan translates", () => {
    expect(pan({ tx: 1, ty: 2, scale: 2 }, 10, -5)).toEqual({ tx: 11, ty: -3, scale: 2 });
  });

  it("content bounds include nodes and routes", () => {
    expect(contentBounds(layout)).toEqual({ x: 100, y: 50, w: 620, h: 650 });
    expect(contentBounds({ nodes: {}, edges: {} })).toEqual({ x: 0, y: 0, w: 0, h: 0 });
  });

  it("fit contains all node boxes", () => {
    const pane = { w: 400, h: 300 };
    const vp = fitView(layout, pane);
    for (const box of Object.values(layout.nodes)) {
      const [x0, y0] = toScreen(vp, [box.x, box.y]);
      const [x1, y1] = toScreen(vp, [box.x + box.w, box.y + box.h]);
      expect(x0).toBeGreaterThanOrEqual(0);
      expect(y0).toBeGreaterThanOrEqual(0);
      expect(x1).toBeLessThanOrEqual(pane.w);
      expect(y1).toBeLessThanOrEqual(pane.h);
    }
  });

  it("fit does not blow up a tiny diagram beyond 100 %", () => {
    expect(fitView({ nodes: { a: { x: 0, y: 0, w: 10, h: 10 } }, edges: {} }, { w: 1000, h: 800 }).scale).toBe(1);
  });

  it("centerOn puts a box in the middle of the pane", () => {
    const vp = centerOn({ tx: 0, ty: 0, scale: 2 }, layout.nodes.b!, { w: 400, h: 300 });
    const [cx, cy] = toScreen(vp, [660, 415]);
    expect(cx).toBeCloseTo(200);
    expect(cy).toBeCloseTo(150);
    expect(vp.scale).toBe(2);
  });
});
