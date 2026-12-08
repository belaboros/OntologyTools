import { describe, expect, it } from "vitest";
import { edgeKey, isOnBorder, isValidRoute, type Box, type Layout, type Point } from "../../../src/model/index.ts";
import { moveLabel, moveNode, moveNodes, moveSegment } from "../../../src/layout/index.ts";
import { RULES, routesOf } from "../../support/guide.ts";

const a: Box = { x: 0, y: 0, w: 100, h: 40 };
const b: Box = { x: 200, y: 200, w: 100, h: 40 };

describe("isOnBorder", () => {
  it("accepts points on each side and the corners", () => {
    for (const p of [[50, 0], [50, 40], [0, 20], [100, 20], [0, 0], [100, 40]] as Point[]) {
      expect(isOnBorder(p, a)).toBe(true);
    }
  });

  it("rejects points inside or outside the box", () => {
    for (const p of [[50, 20], [150, 20], [50, -1], [101, 20]] as Point[]) {
      expect(isOnBorder(p, a)).toBe(false);
    }
  });
});

describe("isValidRoute with straight lines (spec 0007 FR-6, ADR-1011)", () => {
  it("straight allows diagonal segments", () => {
    expect(isValidRoute([[100, 40], [200, 200]], a, b, "straight")).toBe(true);
    expect(isValidRoute([[100, 40], [150, 120], [200, 200]], a, b, "straight")).toBe(true);
    expect(isValidRoute([[100, 40], [200, 200]], a, b, "orthogonal")).toBe(false);
  });

  it("straight keeps the other rules: integer points, no zero-length segment, ends on the borders", () => {
    expect(isValidRoute([[100, 40], [100, 40], [200, 200]], a, b, "straight")).toBe(false);
    expect(isValidRoute([[100.5, 40], [200, 200]], a, b, "straight")).toBe(false);
    expect(isValidRoute([[90, 30], [200, 200]], a, b, "straight")).toBe(false);
    expect(isValidRoute([[100, 40]], a, b, "straight")).toBe(false);
  });
});

describe("isValidRoute", () => {
  it("accepts an L route from the bottom of a to the left of b", () => {
    expect(isValidRoute([[50, 40], [50, 220], [200, 220]], a, b, "orthogonal")).toBe(true);
  });

  it("accepts a Z route", () => {
    expect(isValidRoute([[50, 40], [50, 120], [250, 120], [250, 200]], a, b, "orthogonal")).toBe(true);
  });

  it("rejects fewer than two points", () => {
    expect(isValidRoute([[50, 40]], a, b, "orthogonal")).toBe(false);
    expect(isValidRoute([], a, b, "orthogonal")).toBe(false);
  });

  it("rejects a diagonal segment", () => {
    expect(isValidRoute([[50, 40], [250, 200]], a, b, "orthogonal")).toBe(false);
  });

  it("rejects a zero-length segment", () => {
    expect(isValidRoute([[50, 40], [50, 40], [50, 220], [200, 220]], a, b, "orthogonal")).toBe(false);
  });

  it("rejects a start that is not on the source border", () => {
    expect(isValidRoute([[50, 30], [50, 220], [200, 220]], a, b, "orthogonal")).toBe(false);
  });

  it("rejects an end that is not on the target border", () => {
    expect(isValidRoute([[50, 40], [50, 220], [210, 220]], a, b, "orthogonal")).toBe(false);
  });

  it("rejects non-integer or non-finite coordinates", () => {
    expect(isValidRoute([[50, 40], [50, Number.NaN]], a, b, "orthogonal")).toBe(false);
  });
});

describe("frames survives every edit (spec 0006, plan risk)", () => {
  const key = edgeKey("assertion", "f", "p", "n");
  const layout: Layout = {
    nodes: { f: { x: 0, y: 0, w: 200, h: 120 }, n: { x: 400, y: 0, w: 100, h: 40 } },
    edges: { [key]: { points: [[200, 20], [300, 20], [300, 30], [400, 30]] } },
    frames: ["f"],
  };

  it.each([
    ["moveNode", (l: Layout) => moveNode(l, "n", 10, 10, routesOf(RULES))],
    ["moveNodes", (l: Layout) => moveNodes(l, ["n", "f"], 10, 10, routesOf(RULES))],
    ["moveNodes of one end", (l: Layout) => moveNodes(l, ["f"], 0, 30, routesOf(RULES))],
    ["moveSegment", (l: Layout) => moveSegment(l, key, 1, 10, routesOf(RULES))],
    ["moveLabel", (l: Layout) => moveLabel(l, key, 5, 5)],
  ])("%s", (_name, edit) => {
    const after = edit(layout);
    expect(after).not.toBe(layout);
    expect(after.frames).toEqual(["f"]);
  });
});

