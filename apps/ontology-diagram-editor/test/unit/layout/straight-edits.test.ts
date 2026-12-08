// Spec 0007 FR-6, FR-10, idea Q12 (ADR-1011): layout edits with straight lines.
import { describe, expect, it } from "vitest";
import { edgeKey, isValidRoute, type Layout, type Point } from "../../../src/model/index.ts";
import { moveNode, moveNodes, moveSegment } from "../../../src/layout/index.ts";
import { STRAIGHT, routesOf } from "../../support/guide.ts";

const A = "http://x#A";
const B = "http://x#B";
const key = edgeKey("property", A, "http://x#p", B);

describe("straight: moving nodes", () => {
  it("moving a node keeps bend points and refits the ends", () => {
    const bend: Point = [300, 60];
    const layout: Layout = {
      nodes: { [A]: { x: 0, y: 0, w: 150, h: 50 }, [B]: { x: 400, y: 200, w: 150, h: 50 } },
      edges: { [key]: { points: [[150, 25], bend, [475, 200]] } },
    };
    const after = moveNode(layout, A, 0, 40, routesOf(STRAIGHT));
    const points = after.edges[key]!.points;
    expect(points.slice(1, -1)).toEqual([bend]);
    expect(isValidRoute(points, after.nodes[A]!, after.nodes[B]!, "straight")).toBe(true);
  });

  it("an edge without bends stays one segment between the moved boxes", () => {
    const layout: Layout = {
      nodes: { [A]: { x: 0, y: 0, w: 150, h: 50 }, [B]: { x: 400, y: 200, w: 150, h: 50 } },
      edges: { [key]: { points: [[150, 40], [400, 210]] } },
    };
    const after = moveNodes(layout, [A], 0, 100, routesOf(STRAIGHT));
    const points = after.edges[key]!.points;
    expect(points).toHaveLength(2);
    expect(isValidRoute(points, after.nodes[A]!, after.nodes[B]!, "straight")).toBe(true);
  });
});

describe("straight: segment drags", () => {
  it("moveSegment is a no-op", () => {
    const layout: Layout = {
      nodes: { [A]: { x: 0, y: 0, w: 100, h: 40 }, [B]: { x: 0, y: 200, w: 100, h: 40 } },
      edges: { [key]: { points: [[50, 40], [50, 200]] } },
    };
    expect(moveSegment(layout, key, 0, 20, routesOf(STRAIGHT))).toBe(layout);
  });
});
