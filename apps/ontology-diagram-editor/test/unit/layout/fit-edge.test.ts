// Spec 0023 FR-8 (AC-7, AC-8) and its edge cases, ADR-1019: a placed end is always at its point on the drawn
// outline, and the rest of the route is fitted around it. Arrows without a placed end are fitted as before.
import { describe, expect, it } from "vitest";
import { endPoint, fitEdge, fitRoute, frameContext, growFrames, isSettled, moveNodes, resizeFrame, type Outline, type RouteContext } from "../../../src/layout/index.ts";
import { hasNoZeroSegment, SIDES, visibleGraph, type Box, type DiagramEdge, type DiagramNode, type EdgeRoute, type Layout, type PlacedEnd, type PlacedEnds, type Point } from "../../../src/model/index.ts";
import { choicesOf } from "../../support/frames.ts";
import { RULES, STRAIGHT } from "../../support/guide.ts";
import { randomInt, rng } from "./helpers.ts";

const [A, B] = ["http://x#A", "http://x#B"];
const AB = `property ${A} http://x#p ${B}`;
const AA = `property ${A} http://x#p ${A}`;
const pill: Outline = { spec: { kind: "pill" } };
const context = (rules: typeof RULES): RouteContext => ({ rules, outlineOf: (key) => (key === A ? pill : { spec: { kind: "rect", cornerRadius: 2 } }) });
const boxA: Box = { x: 0, y: 0, w: 150, h: 50 };
const boxB: Box = { x: 400, y: 300, w: 150, h: 50 };
const quarter: PlacedEnd = { side: "top", at: 0.25 };

const layoutOf = (route: EdgeRoute, a = boxA, b = boxB, key = AB): Layout => ({ nodes: { [A]: a, [B]: b }, edges: { [key]: route } });
const withRoute = (layout: Layout, key: string, route: EdgeRoute): Layout => ({ ...layout, edges: { ...layout.edges, [key]: route } });

describe.each([["straight", STRAIGHT], ["orthogonal", RULES]] as const)("fitEdge, %s lines", (shape, rules) => {
  const ctx = context(rules);
  const at = (end: PlacedEnd, box: Box, key = A) => endPoint(end, box, ctx.outlineOf(key));

  /** Fits, and checks what holds for every result. */
  function fitted(layout: Layout, key = AB): EdgeRoute {
    const route = fitEdge(layout, key, ctx);
    const next = withRoute(layout, key, route);
    expect(isSettled(next, key, ctx), JSON.stringify(next)).toBe(true);
    expect(fitEdge(next, key, ctx), JSON.stringify(next)).toEqual(route);
    return route;
  }

  it("without a placed end: the same as fitRoute", () => {
    const route: EdgeRoute = { points: [[150, 25], [475, 25], [475, 300]], label: { dx: 1, dy: 2 } };
    const moved = { ...boxB, x: 500, y: 200 };
    expect(fitEdge(layoutOf(route, boxA, moved), AB, ctx)).toEqual({ ...route, points: fitRoute(route.points, boxA, moved, 0, rules) });
  });

  it("AC-7: the end stays at 25% of the top when A moves, when B moves across, and when A changes size", () => {
    const placed: PlacedEnds = { source: quarter };
    let route = fitted(layoutOf({ points: [[38, 0], [475, 300]], label: { dx: 3, dy: 4 }, placed }));
    const cases: [Box, Box][] = [[{ ...boxA, x: 60, y: -90 }, boxB], [boxA, { ...boxB, x: -600, y: -400 }], [{ ...boxA, w: 400, h: 90 }, boxB], [{ ...boxA, w: 60, h: 30 }, { ...boxB, y: 0 }]];
    for (const [a, b] of cases) {
      route = fitted(layoutOf(route, a, b));
      expect(route.points[0]).toEqual(at(quarter, a));
      expect(Math.abs(route.points[0]![0] - (a.x + a.w / 4))).toBeLessThanOrEqual(2);
      expect(route).toMatchObject({ placed, label: { dx: 3, dy: 4 } });
    }
  });

  it("a corner stays a corner when the shape changes size", () => {
    const corner: PlacedEnd = { side: "right", at: 1 };
    const route = fitted(layoutOf({ points: [[75, 50], [550, 350]], placed: { target: corner } }));
    expect(route.points.at(-1)).toEqual([549, 349]);
    expect(fitted(layoutOf(route, boxA, { ...boxB, w: 300, h: 100 })).points.at(-1)).toEqual([699, 399]);
  });

  it("a self-loop stays visible, also when both ends are at the same point", () => {
    for (const placed of [{ source: quarter }, { source: quarter, target: { side: "left", at: 0.5 } }, { source: quarter, target: quarter }] as PlacedEnds[]) {
      const route = fitted(layoutOf({ points: [[150, 25], [174, 25], [174, -24], [75, -24], [75, 0]], placed }, boxA, boxB, AA), AA);
      expect(route.points[0]).toEqual(at(quarter, boxA));
      expect(route.points.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("shapes that overlap: a visible route, and the ends are back in their places once apart", () => {
    const placed: PlacedEnds = { source: { side: "right", at: 0.5 }, target: { side: "left", at: 0.5 } };
    const start = fitted(layoutOf({ points: [[150, 25], [400, 325]], placed }));
    const touching = { ...boxB, x: 150, y: 0 };
    const over = fitted(layoutOf(start, boxA, touching));
    expect(over.points[0]).toEqual(over.points.at(-1));
    expect(over.points.length).toBeGreaterThan(2);
    const apart = fitted(layoutOf(over));
    expect([apart.points[0], apart.points.at(-1)]).toEqual([start.points[0], start.points.at(-1)]);
  });

  it("one shape inside the other: a visible route from the placed end", () => {
    const route = fitted(layoutOf({ points: [[38, 0], [475, 300]], placed: { source: quarter } }, boxA, { x: -100, y: -100, w: 500, h: 300 }));
    expect(route.points[0]).toEqual(at(quarter, boxA));
    expect(hasNoZeroSegment(route.points)).toBe(true);
  });

  it("the route of the other line shape: the placed ends stay", () => {
    const placed: PlacedEnds = { source: quarter, target: { side: "bottom", at: 0.1 } };
    const other: Point[] = shape === "straight" ? [[38, 0], [38, -24], [300, -24], [300, 374], [415, 374], [415, 350]] : [[38, 0], [200, 90], [415, 350]];
    const route = fitted(layoutOf({ points: other, placed }));
    expect([route.points[0], route.points.at(-1)]).toEqual([at(quarter, boxA), at(placed.target!, boxB, B)]);
  });

  it("random boxes: always settled, and fitting again changes nothing", () => {
    const next = rng(rules === STRAIGHT ? 5 : 6);
    const box = (): Box => ({ x: randomInt(next, -250, 250), y: randomInt(next, -250, 250), w: randomInt(next, 20, 300), h: randomInt(next, 20, 200) });
    const end = (): PlacedEnd => ({ side: SIDES[randomInt(next, 0, 3)]!, at: randomInt(next, 0, 20) / 20 });
    for (let run = 0; run < 150; run++) {
      const key = run % 5 === 0 ? AA : AB;
      const placed: PlacedEnds = run % 3 === 0 ? { source: end(), target: end() } : run % 3 === 1 ? { source: end() } : { target: end() };
      let route: EdgeRoute = { points: [[0, 0], [10, 10]], placed };
      for (let step = 0; step < 12; step++) {
        const [a, b] = [box(), box()];
        route = fitted(layoutOf(route, a, b, key), key);
        if (placed.source) expect(route.points[0]).toEqual(at(placed.source, a));
        if (placed.target) expect(route.points.at(-1)).toEqual(key === AA ? at(placed.target, a) : at(placed.target, b, B));
      }
    }
  });
});

describe.each([["straight", STRAIGHT], ["orthogonal", RULES]] as const)("edits of shapes with placed ends, %s lines", (_shape, rules) => {
  const nodes = ["F", "m", "x", "y"].map((key): DiagramNode => ({ key, kind: "individual", label: key, iri: key, level: 1 }));
  const link = (source: string, predicate: string, target: string): DiagramEdge => ({ key: `assertion ${source} ${predicate} ${target}`, kind: "assertion", source, target, predicate, label: "", definedBy: source });
  const edges = [link("F", "has", "m"), link("F", "p", "x"), link("x", "p", "m"), link("x", "p", "y"), link("y", "p", "y")];
  const graph = visibleGraph({ nodes, edges }, 1, choicesOf(1, { F: ["m"] }));
  const ctx = frameContext(graph, (text) => text.length * 8, rules);
  const [Fx, xm, xy, yy] = ["assertion F p x", "assertion x p m", "assertion x p y", "assertion y p y"] as const;
  const placed: Record<string, PlacedEnds> = { [Fx]: { source: { side: "right", at: 0.25 } }, [xm]: { source: quarter, target: { side: "left", at: 0.1 } }, [xy]: { target: { side: "bottom", at: 0.75 } }, [yy]: { source: quarter } };
  const boxes: Layout = { nodes: { F: { x: 0, y: 0, w: 300, h: 200 }, m: { x: 40, y: 40, w: 150, h: 50 }, x: { x: 500, y: 0, w: 150, h: 50 }, y: { x: 500, y: 300, w: 150, h: 50 } }, edges: Object.fromEntries(Object.entries(placed).map(([key, p]) => [key, { points: [], placed: p }])), frames: ["F"] };
  const start: Layout = { ...boxes, edges: Object.fromEntries(Object.keys(placed).map((key) => [key, fitEdge(boxes, key, ctx)])) };

  function expectPlaced(layout: Layout) {
    for (const [key, ends] of Object.entries(placed)) {
      const route = layout.edges[key]!;
      const [, source, , target] = key.split(" ") as [string, string, string, string];
      expect(route.placed).toEqual(ends);
      expect(isSettled(layout, key, ctx), `${key} ${JSON.stringify(layout)}`).toBe(true);
      if (ends.source) expect(route.points[0]).toEqual(endPoint(ends.source, layout.nodes[source]!, ctx.outlineOf(source)));
      if (ends.target) expect(route.points.at(-1)).toEqual(endPoint(ends.target, layout.nodes[target]!, ctx.outlineOf(target)));
    }
  }

  it("AC-7: moving one shape, moving it across and resizing a frame keep the ends at their places", () => {
    expectPlaced(start);
    expectPlaced(moveNodes(start, ["x"], 37, -21, ctx));
    expectPlaced(moveNodes(start, ["x"], -1200, 90, { frames: ctx }));
    expectPlaced(resizeFrame(start, ctx, { key: "F", handle: "se", dx: 171, dy: 93 }));
  });

  it("moving both shapes shifts the whole route", () => {
    const after = moveNodes(start, ["x", "y"], 13, 27, ctx);
    expect(after.edges[xy]).toEqual({ ...start.edges[xy], points: start.edges[xy]!.points.map(([x, y]) => [x + 13, y + 27]) });
    expect(after.edges[yy]!.points).toEqual(start.edges[yy]!.points.map(([x, y]) => [x + 13, y + 27]));
    expectPlaced(after);
  });

  it("random edits: all routes stay settled", () => {
    const next = rng(99);
    let layout = start;
    for (let i = 0; i < 250; i++) {
      const [dx, dy] = [randomInt(next, -150, 150), randomInt(next, -150, 150)];
      const key = ["F", "m", "x", "y"][randomInt(next, 0, 3)]!;
      layout = i % 4 === 0 ? resizeFrame(layout, ctx, { key: "F", handle: (["n", "e", "sw", "se"] as const)[randomInt(next, 0, 3)]!, dx, dy }) : moveNodes(layout, [key], dx, dy, { frames: ctx });
      layout = growFrames(layout, ctx);
      expectPlaced(layout);
    }
  });
});

describe("fitEdge, straight lines", () => {
  const ctx = context(STRAIGHT);

  it("AC-8: the automatic end aims from its centre", () => {
    for (const b of [boxB, { ...boxB, x: -500 }, { ...boxB, x: 30, y: -200 }]) {
      const { points } = fitEdge(layoutOf({ points: [[38, 0], [475, 300]], placed: { source: quarter } }, boxA, b), AB, ctx);
      expect(points).toHaveLength(2);
      const [[sx, sy], [tx, ty]] = points as [Point, Point];
      const [cx, cy] = [b.x + b.w / 2, b.y + b.h / 2];
      const offLine = Math.abs((sx - cx) * (ty - cy) - (sy - cy) * (tx - cx)) / Math.hypot(sx - cx, sy - cy);
      expect(offLine).toBeLessThanOrEqual(1);
    }
  });

  it("keeps the bends outside the boxes; the automatic end aims at the next one", () => {
    const route = fitEdge(layoutOf({ points: [[38, 0], [200, -100], [475, 100], [480, 310], [475, 300]], placed: { source: quarter } }), AB, ctx);
    expect(route.points).toEqual([endPoint(quarter, boxA, pill), [200, -100], [475, 100], [475, 300]]);
  });

  it("a line may cross its own shape", () => {
    const route = fitEdge(layoutOf({ points: [[38, 0], [475, 300]], placed: { source: { side: "left", at: 0.5 }, target: { side: "right", at: 0.5 } } }), AB, ctx);
    expect(route.points).toEqual([[0, 25], [550, 325]]);
  });
});

describe("fitEdge, orthogonal lines", () => {
  const ctx = context(RULES);

  it("a placed end that would meet the other end gets a new route", () => {
    for (const points of [[], [[0, 0]], [[400, 25], [150, 25]], [[160, 25], [150, 25]]] as Point[][]) {
      for (const placed of [{ source: { side: "right", at: 0.5 } }, { source: { side: "right", at: 0.5 }, target: { side: "left", at: 0.5 } }] as PlacedEnds[]) {
        const layout = layoutOf({ points, placed }, boxA, { ...boxB, x: 150, y: 0 });
        const route = fitEdge(layout, AB, ctx);
        expect(isSettled(withRoute(layout, AB, route), AB, ctx), JSON.stringify(route)).toBe(true);
      }
    }
  });

  it("keeps the bends and the automatic end while they fit; the bend next to the placed end slides along", () => {
    const placed: PlacedEnds = { source: { side: "right", at: 0.5 } };
    const route: EdgeRoute = { points: [[150, 25], [300, 25], [300, 310], [400, 310]], placed };
    expect(fitEdge(layoutOf(route, { ...boxA, y: 40 }), AB, ctx).points).toEqual([[150, 65], [300, 65], [300, 310], [400, 310]]);
  });
});
