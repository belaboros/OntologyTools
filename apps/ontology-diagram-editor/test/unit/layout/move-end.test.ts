// Spec 0023 FR-5 to FR-7 and FR-9 (AC-5, AC-6, AC-9): dragging an arrow's end along the outline of its shape,
// and making both ends automatic again.
import { describe, expect, it } from "vitest";
import { endPoint, fitEdge, isSettled, loopRoute, moveEnd, resetEnds, routeBetween, type Outline, type RouteContext } from "../../../src/layout/index.ts";
import { isOrthogonal, SIDES, type Box, type EdgeRoute, type Layout, type PlacedEnd, type Point, type Side } from "../../../src/model/index.ts";
import { RULES, STRAIGHT } from "../../support/guide.ts";
import { randomInt, rng } from "./helpers.ts";

const [A, B] = ["http://x#A", "http://x#B"];
const AB = `property ${A} http://x#p ${B}`;
const AA = `property ${A} http://x#p ${A}`;
const pill: Outline = { spec: { kind: "pill" } };
const context = (rules: typeof RULES): RouteContext => ({ rules, outlineOf: (key) => (key === A ? pill : { spec: { kind: "rect", cornerRadius: 2 } }) });
const boxA: Box = { x: 0, y: 0, w: 150, h: 50 };
const boxB: Box = { x: 400, y: 300, w: 150, h: 50 };
const layoutOf = (route: EdgeRoute, key = AB, b = boxB): Layout => ({ nodes: { [A]: boxA, [B]: b }, edges: { [key]: route } });
const middle = (side: Side): PlacedEnd => ({ side, at: 0.5 });
const OUT: Record<Side, Point> = { top: [0, -1], right: [1, 0], bottom: [0, 1], left: [-1, 0] };

describe("moveEnd, straight lines", () => {
  const ctx = context(STRAIGHT);
  const label = { dx: 3, dy: 4 };
  const bent = layoutOf({ points: [[150, 25], [300, 60], [475, 300]], label });

  it("AC-5: only the dragged end moves and is placed", () => {
    for (const side of SIDES) {
      const to = { side, at: 0.25 };
      const copy = structuredClone(bent);
      expect(moveEnd(bent, AB, "source", to, ctx).edges[AB]).toEqual({ points: [endPoint(to, boxA, pill), [300, 60], [475, 300]], label, placed: { source: to } });
      expect(moveEnd(bent, AB, "target", to, ctx).edges[AB]).toEqual({ points: [[150, 25], [300, 60], endPoint(to, boxB, ctx.outlineOf(B))], label, placed: { target: to } });
      expect(bent).toEqual(copy);
    }
  });

  it("the other end stays placed if it was", () => {
    const after = moveEnd(moveEnd(bent, AB, "source", middle("top"), ctx), AB, "target", middle("left"), ctx);
    expect(after.edges[AB]!.placed).toEqual({ source: middle("top"), target: middle("left") });
  });

  it("is refused on the next point of the line", () => {
    const layout = layoutOf({ points: [[75, 0], [150, 25], [475, 300]] });
    expect(moveEnd(layout, AB, "source", middle("right"), ctx)).toBe(layout);
  });
});

describe("moveEnd, orthogonal lines", () => {
  const ctx = context(RULES);

  it("AC-6: four sides of both shapes: horizontal and vertical segments, out of the shape, the other end stays", () => {
    const start = layoutOf({ points: routeBetween(boxA, boxB, 0, RULES) });
    const old = start.edges[AB]!.points;
    for (const which of ["source", "target"] as const) {
      for (const side of SIDES) {
        for (const at of [0, 0.1, 0.5, 1]) {
          const after = moveEnd(start, AB, which, { side, at }, ctx);
          const route = after.edges[AB]!;
          const [end, next] = which === "source" ? route.points : [...route.points].reverse();
          const key = which === "source" ? A : B;
          expect(route.placed).toEqual({ [which]: { side, at } });
          expect(end).toEqual(endPoint({ side, at }, start.nodes[key]!, ctx.outlineOf(key)));
          expect([Math.sign(next![0] - end![0]), Math.sign(next![1] - end![1])]).toEqual(OUT[side]);
          expect(isOrthogonal(route.points)).toBe(true);
          expect(which === "source" ? route.points.at(-1) : route.points[0]).toEqual(which === "source" ? old.at(-1) : old[0]);
          expect(isSettled(after, AB, ctx)).toBe(true);
        }
      }
    }
  });

  it("the other end keeps its direction, also at a corner", () => {
    const layout = layoutOf({ points: [[75, 50], [75, 100], [380, 100], [380, 300], [400, 300]] });
    const { points } = moveEnd(layout, AB, "source", middle("top"), ctx).edges[AB]!;
    const [before, last] = points.slice(-2) as [Point, Point];
    expect(last).toEqual([400, 300]);
    expect(before[1]).toBe(300);
    expect(before[0]).toBeLessThan(400);
  });

  it("an automatic end that a segment drag turned inward leaves its shape again", () => {
    const layout = layoutOf({ points: [[75, 50], [75, 20], [475, 20], [475, 300]] });
    const after = moveEnd(layout, AB, "target", middle("left"), ctx);
    expect(after.edges[AB]!.points[0]).toEqual([75, 50]);
    expect(isSettled(after, AB, ctx)).toBe(true);
  });
});

describe.each([["straight", STRAIGHT], ["orthogonal", RULES]] as const)("moveEnd, %s lines", (_shape, rules) => {
  const ctx = context(rules);

  it("is refused where both ends would be the same point", () => {
    const touching = { ...boxB, x: 150, y: 0 };
    const layout = layoutOf(fitEdge(layoutOf({ points: [], placed: { source: middle("right") , target: middle("top") } }, AB, touching), AB, ctx), AB, touching);
    expect(moveEnd(layout, AB, "target", middle("left"), ctx)).toBe(layout);
    const loop = layoutOf(fitEdge(layoutOf({ points: [], placed: { source: middle("right"), target: middle("top") } }, AA), AA, ctx), AA);
    expect(moveEnd(loop, AA, "target", middle("right"), ctx)).toBe(loop);
  });

  it("ignores an unknown arrow and a missing shape", () => {
    const layout = layoutOf({ points: routeBetween(boxA, boxB, 0, rules) });
    expect(moveEnd(layout, "nope", "source", middle("top"), ctx)).toBe(layout);
    const half: Layout = { ...layout, nodes: { [A]: boxA } };
    expect(moveEnd(half, AB, "source", middle("top"), ctx)).toBe(half);
    expect(resetEnds(layout, "nope", ctx)).toBe(layout);
  });

  it("random drags: always settled, self-loops too", () => {
    const next = rng(23);
    for (const key of [AB, AA]) {
      let layout = layoutOf({ points: key === AA ? loopRoute(boxA, boxA, 0, rules) : routeBetween(boxA, boxB, 0, rules) }, key);
      let moved = 0;
      for (let i = 0; i < 300; i++) {
        const after = moveEnd(layout, key, i % 2 ? "source" : "target", { side: SIDES[randomInt(next, 0, 3)]!, at: randomInt(next, 0, 20) / 20 }, ctx);
        if (after !== layout) moved++;
        layout = after;
        expect(isSettled(layout, key, ctx), JSON.stringify(layout.edges)).toBe(true);
      }
      expect(moved).toBeGreaterThan(250);
    }
  });

  it("AC-9: reset gives the route of an untouched arrow and keeps the label offset", () => {
    const label = { dx: 5, dy: -6 };
    const points = routeBetween(boxA, boxB, 0, rules);
    let layout = layoutOf({ points, label });
    expect(resetEnds(layout, AB, ctx)).toBe(layout);
    layout = moveEnd(moveEnd(layout, AB, "source", middle("left"), ctx), AB, "target", { side: "right", at: 0.1 }, ctx);
    expect(layout.edges[AB]!.points).not.toEqual(points);
    const after = resetEnds(layout, AB, ctx).edges[AB]!;
    expect(after).toEqual({ points, label });
    expect("placed" in after).toBe(false);
  });

  it("AC-9: reset uses the arrow's own lane", () => {
    const other = `property ${A} http://x#q ${B}`;
    const layout: Layout = { nodes: { [A]: boxA, [B]: boxB }, edges: { [AB]: { points: routeBetween(boxA, boxB, 0, rules) }, [other]: { points: routeBetween(boxA, boxB, 1, rules) } } };
    expect(resetEnds(moveEnd(layout, other, "source", middle("left"), ctx), other, ctx)).toEqual(layout);
  });
});

it("AC-9: reset keeps the bend points of a straight arrow", () => {
  const ctx = context(STRAIGHT);
  const layout = moveEnd(layoutOf({ points: [[150, 40], [300, 60], [475, 300]] }), AB, "source", middle("left"), ctx);
  const { points } = resetEnds(layout, AB, ctx).edges[AB]!;
  expect(points).toHaveLength(3);
  expect(points[1]).toEqual([300, 60]);
  expect(points[0]![0]).toBe(150);
});
