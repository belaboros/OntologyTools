// T16 / AC-27: grid snapping and alignment guides (drawio-reference S18 - S22).
import { describe, expect, it } from "vitest";
import { ORTHOGONAL } from "../../support/guide.ts";
import { snapMove } from "../../../src/ui/diagram/snap.ts";
import { NO_MODS } from "../../../src/ui/diagram/selection.ts";

const A = { x: 0, y: 0, w: 100, h: 40 };

describe("snapping (spec 0002 FR-24, AC-27)", () => {
  it("S18: the moved shape's top-left lands on the 10 px grid", () => {
    expect(ORTHOGONAL.spacing.grid).toBe(10);
    expect(snapMove({ boxes: { A }, moving: ["A"], dx: 37, dy: 12, mods: NO_MODS, scale: 1, grid: 10 })).toEqual({ dx: 40, dy: 10, guides: [] });
    const off = { A: { ...A, x: 3, y: 7 } };
    expect(snapMove({ boxes: off, moving: ["A"], dx: 10, dy: 10, mods: NO_MODS, scale: 1, grid: 10 })).toMatchObject({ dx: 7, dy: 13 });
  });

  it("S19: with Alt the shape lands exactly at the drop position, without guides", () => {
    const B = { x: 200, y: 103, w: 100, h: 40 };
    expect(snapMove({ boxes: { A, B }, moving: ["A"], dx: 37, dy: 101, mods: { ...NO_MODS, alt: true }, scale: 1, grid: 10 })).toEqual({ dx: 37, dy: 101, guides: [] });
  });

  it("S20: Shift locks the move to one axis, without guides", () => {
    expect(snapMove({ boxes: { A }, moving: ["A"], dx: 50, dy: 12, mods: { ...NO_MODS, shift: true }, scale: 1, grid: 10 })).toEqual({ dx: 50, dy: 0, guides: [] });
  });

  it("S21: near another shape's edge a guide wins over the grid on that axis, and is shown", () => {
    const B = { x: 200, y: 103, w: 100, h: 40 };
    const r = snapMove({ boxes: { A, B }, moving: ["A"], dx: 2, dy: 101, mods: NO_MODS, scale: 1, grid: 10 });
    expect(r.dx).toBe(0);
    expect(r.dy).toBe(103);
    expect(r.guides.some((g) => g.y1 === g.y2)).toBe(true);
  });

  it("guides ignore shapes that are moved with the selection, and shapes that are not passed (hidden)", () => {
    const B = { x: 200, y: 103, w: 100, h: 40 };
    expect(snapMove({ boxes: { A, B }, moving: ["A", "B"], dx: 0, dy: 101, mods: NO_MODS, scale: 1, grid: 10 })).toEqual({ dx: 0, dy: 100, guides: [] });
    expect(snapMove({ boxes: { A }, moving: ["A"], dx: 0, dy: 101, mods: NO_MODS, scale: 1, grid: 10 }).guides).toEqual([]);
  });

  it("S22: an equal-spacing position between two shapes is preferred over an edge guide", () => {
    const L = { x: 0, y: 0, w: 100, h: 40 };
    const R = { x: 406, y: 0, w: 100, h: 40 };
    const M = { x: 1000, y: 0, w: 100, h: 40 };
    const E = { x: 200, y: 300, w: 50, h: 40 };
    const r = snapMove({ boxes: { L, R, M, E }, moving: ["M"], dx: -799, dy: 0, mods: NO_MODS, scale: 1, grid: 10 });
    expect(1000 + r.dx).toBe(203);
    expect(r.guides.length).toBeGreaterThanOrEqual(2);
  });

  it("the guide tolerance is half the grid, but at least 2 screen pixels when zoomed out", () => {
    const B = { x: 200, y: 115, w: 100, h: 40 };
    expect(snapMove({ boxes: { A, B }, moving: ["A"], dx: 0, dy: 100, mods: NO_MODS, scale: 1, grid: 10 }).dy).toBe(100);
    expect(snapMove({ boxes: { A, B }, moving: ["A"], dx: 0, dy: 100, mods: NO_MODS, scale: 0.1, grid: 10 }).dy).toBe(115);
  });
});

describe("grid from the design guide (spec 0007 FR-7)", () => {
  it("snaps to the given grid step", () => {
    const A = { x: 0, y: 0, w: 100, h: 40 };
    expect(snapMove({ boxes: { A }, moving: ["A"], dx: 37, dy: 12, mods: NO_MODS, scale: 1, grid: 25 })).toEqual({ dx: 25, dy: 0, guides: [] });
  });
});
