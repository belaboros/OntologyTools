import { describe, expect, it } from "vitest";
import { edgeKey, type Layout } from "../../../src/model/index.ts";
import { labelAnchor, labelPosition, moveLabel, moveNode, routeBetween } from "../../../src/layout/index.ts";
import { RULES, routesOf } from "../../support/guide.ts";

const A = "http://x#A";
const B = "http://x#B";
const key = edgeKey("property", A, "http://x#p", B);
const boxA = { x: 0, y: 0, w: 100, h: 40 };
const boxB = { x: 300, y: 200, w: 100, h: 40 };
const base: Layout = { nodes: { [A]: boxA, [B]: boxB }, edges: { [key]: { points: routeBetween(boxA, boxB, 0, RULES) } } };

describe("labels (FR-13)", () => {
  it("anchors at half the route length", () => {
    // [[50,40],[50,120],[350,120],[350,200]]: length 80 + 300 + 80 = 460, half = 230 -> (200, 120)
    expect(labelAnchor(base.edges[key]!.points)).toEqual([200, 120]);
  });

  it("moveLabel adds to the offset", () => {
    const once = moveLabel(base, key, 10, -20);
    expect(once.edges[key]!.label).toEqual({ dx: 10, dy: -20 });
    expect(moveLabel(once, key, 5, 5).edges[key]!.label).toEqual({ dx: 15, dy: -15 });
    expect(labelPosition(once.edges[key]!)).toEqual([210, 100]);
  });

  it("offset kept; label follows when an end node moves", () => {
    const labelled = moveLabel(base, key, 10, -20);
    const before = labelPosition(labelled.edges[key]!);
    const moved = moveNode(labelled, B, 100, 0, routesOf(RULES));
    expect(moved.edges[key]!.label).toEqual({ dx: 10, dy: -20 });
    const after = labelPosition(moved.edges[key]!);
    expect(after).not.toEqual(before);
    expect(after).toEqual([labelAnchor(moved.edges[key]!.points)[0] + 10, labelAnchor(moved.edges[key]!.points)[1] - 20]);
  });

  it("ignores an unknown edge", () => {
    expect(moveLabel(base, "nope", 1, 1)).toBe(base);
  });
});
