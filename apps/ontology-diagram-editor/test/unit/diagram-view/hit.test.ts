// T14: rubberband hit tests (drawio-reference S5, S6) and screen <-> world rectangles.
import { describe, expect, it } from "vitest";
import { caught, normRect, shapesAt, worldRect } from "../../../src/ui/diagram/hit.ts";

const boxes = {
  A: { x: 0, y: 0, w: 100, h: 40 },
  B: { x: 200, y: 0, w: 100, h: 40 },
  D: { x: 50, y: 100, w: 100, h: 40 },
};

describe("hit tests (spec 0002 FR-13, AC-24 S5/S6)", () => {
  it("normalises a rectangle dragged in any direction", () => {
    expect(normRect([50, 60], [10, 20])).toEqual({ x: 10, y: 20, w: 40, h: 40 });
  });

  it("a rubberband catches only fully contained shapes", () => {
    expect(caught(boxes, { x: -10, y: -10, w: 120, h: 200 }, "contain")).toEqual(["A"]);
  });

  it("with Alt it catches every shape it touches", () => {
    expect(caught(boxes, { x: -10, y: -10, w: 120, h: 200 }, "intersect").sort()).toEqual(["A", "D"]);
  });

  it("converts a screen rectangle to world coordinates", () => {
    expect(worldRect({ tx: 10, ty: 20, scale: 2 }, { x: 10, y: 20, w: 100, h: 50 })).toEqual({ x: 0, y: 0, w: 50, h: 25 });
  });

  it("lists the shapes under a point, topmost first", () => {
    const overlapping = { A: boxes.A, X: { x: 50, y: 10, w: 100, h: 40 } };
    expect(shapesAt(overlapping, ["A", "X"], [60, 20])).toEqual(["X", "A"]);
    expect(shapesAt(overlapping, ["A", "X"], [500, 500])).toEqual([]);
  });
});
