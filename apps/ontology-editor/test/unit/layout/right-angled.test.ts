// Spec 0030 FR-7: when the app itself routes arrows again, right-angled ones stay right-angled, around the shapes,
// and the others straight.
import { rerouteEdges } from "@diagram-layout/edge-layouter";
import { expect, it } from "vitest";
import { fitEdges, hasRoutedCorners, isSettled, resetEnds, rightAngledAlgorithm, routeEdges, type RouteContext } from "../../../src/layout/index.ts";
import { isRightAngled, type Box, type Layout, type Point } from "../../../src/model/index.ts";
import { RULES } from "../../support/guide.ts";

const box = (x: number, y: number): Box => ({ x, y, w: 100, h: 40 });
const key = (from: string, name: string, to: string) => `property ${from} ${name} ${to}`;
const [AC, AC2, AB] = [key("A", "p", "C"), key("A", "q", "C"), key("A", "p", "B")];
const ctx: RouteContext = { rules: RULES, outlineOf: () => ({ kind: "rect", radius: 6 }) };
// B is between A and C.
const nodes = { A: box(0, 0), B: box(200, 10), C: box(400, 20) };
const start = routeEdges({ nodes, edges: { [AC]: { points: [] }, [AC2]: { points: [] }, [AB]: { points: [] } } }, [AC, AC2, AB], ctx);
const layout: Layout = { nodes, edges: { ...start.edges, [AC]: { ...start.edges[AC]!, bends: "rounded", label: { dx: 3, dy: 4 } }, [AC2]: { ...start.edges[AC2]!, bends: "sharp" } } };

it("AC-7: gives the package's right-angled routes, with their bends and label offsets", () => {
  const fitted = fitEdges(layout, [AC, AC2, AB], ctx);
  const shapes = Object.entries(nodes).map(([id, b]) => ({ id, ...b, outline: ctx.outlineOf(id) }));
  const edges = [AC, AC2, AB].map((id) => ({ id, source: "A", target: id === AB ? "B" : "C", points: layout.edges[id]!.points }));
  const wanted = rerouteEdges({ shapes, edges }, ["A"], { algorithm: rightAngledAlgorithm(), parallelGap: RULES.laneStep, keep: [AB] });
  for (const k of [AC, AC2]) {
    const { points } = fitted.edges[k]!;
    expect(points).toEqual(wanted[k]!.map(([x, y]): Point => [Math.round(x) + 0, Math.round(y) + 0]));
    expect(isRightAngled(points)).toBe(true);
    expect(isSettled(fitted, k, ctx)).toBe(true);
    expect(hasRoutedCorners(fitted, k, ctx)).toBe(points.length > 2);
  }
  expect(fitted.edges[AC]).toMatchObject({ bends: "rounded", label: { dx: 3, dy: 4 } });
  expect(fitted.edges[AC2]!.bends).toBe("sharp");
  expect(fitted.edges[AB]).toEqual(start.edges[AB]);
});

it("AC-7: an arrow whose chosen end is reset stays right-angled", () => {
  const placed: Layout = { ...layout, edges: { ...layout.edges, [AC]: { ...layout.edges[AC]!, placed: { source: { side: "bottom", at: 0.25 } } } } };
  const kept = fitEdges(placed, [AC], ctx).edges[AC]!;
  expect(kept.points[0]).toEqual([25, 40]);
  expect(isRightAngled(kept.points)).toBe(true);
  const reset = resetEnds(placed, AC, ctx).edges[AC]!;
  expect(reset.placed).toBeUndefined();
  expect(reset.bends).toBe("rounded");
  expect(isRightAngled(reset.points)).toBe(true);
});
