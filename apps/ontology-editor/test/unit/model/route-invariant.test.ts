import { describe, expect, it } from "vitest";
import { edgeKey, hasNoZeroSegment, isOnBorder, type Box, type Layout, type Point } from "../../../src/model/index.ts";
import { moveNodes } from "../../../src/layout/index.ts";
import { RULES } from "../../support/guide.ts";
import { moveLabel, moveNode, plainContext } from "../../support/edits.ts";

const a: Box = { x: 0, y: 0, w: 100, h: 40 };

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

describe("hasNoZeroSegment", () => {
  it("allows bends and diagonal lines, but not the same point twice in a row", () => {
    expect(hasNoZeroSegment([[50, 40], [50, 120], [250, 200]])).toBe(true);
    expect(hasNoZeroSegment([[50, 40], [50, 40], [250, 200]])).toBe(false);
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
    ["moveNode", (l: Layout) => moveNode(l, "n", 10, 10, plainContext(RULES))],
    ["moveNodes", (l: Layout) => moveNodes(l, ["n", "f"], 10, 10, plainContext(RULES))],
    ["moveNodes of one end", (l: Layout) => moveNodes(l, ["f"], 0, 30, plainContext(RULES))],
    ["moveLabel", (l: Layout) => moveLabel(l, key, 5, 5)],
  ])("%s", (_name, edit) => {
    const after = edit(layout);
    expect(after).not.toBe(layout);
    expect(after.frames).toEqual(["f"]);
  });
});

