// Spec 0007 FR-6, FR-10 (ADR-1011): refitting a route's ends keeps its bend points.
import { describe, expect, it } from "vitest";
import { isValidRoute, type Box, type Point } from "../../../src/model/index.ts";
import { fitRoute, refitEnds } from "../../../src/layout/index.ts";
import { RULES, STRAIGHT } from "../../support/guide.ts";

const a: Box = { x: 0, y: 0, w: 100, h: 40 };
const b: Box = { x: 300, y: 300, w: 100, h: 40 };

describe("refitEnds, straight", () => {
  it("keeps the bends and puts each end on its border, towards the nearest bend", () => {
    const route: Point[] = [[50, 40], [200, 100], [350, 300]];
    const grown: Box = { x: 0, y: 0, w: 150, h: 60 };
    const refit = refitEnds(route, grown, b, STRAIGHT)!;
    expect(refit.slice(1, -1)).toEqual([[200, 100]]);
    expect(isValidRoute(refit, grown, b, "straight")).toBe(true);
  });

  it("drops bends that are now inside an end box", () => {
    const route: Point[] = [[50, 40], [60, 80], [200, 150], [350, 300]];
    const grown: Box = { x: 0, y: 0, w: 120, h: 100 };
    expect(refitEnds(route, grown, b, STRAIGHT)!.slice(1, -1)).toEqual([[200, 150]]);
  });

  it("gives nothing for a route without bends", () => {
    expect(refitEnds([[50, 40], [350, 300]], a, b, STRAIGHT)).toBeUndefined();
  });
});

describe("refitEnds, orthogonal", () => {
  it("slides each end along its end segment to the new border", () => {
    const route: Point[] = [[50, 40], [50, 150], [350, 150], [350, 300]];
    const grown: Box = { x: 0, y: 0, w: 100, h: 60 };
    expect(refitEnds(route, grown, b, RULES)).toEqual([[50, 60], [50, 150], [350, 150], [350, 300]]);
  });

  it("gives nothing when an end segment no longer leaves its box", () => {
    const route: Point[] = [[50, 40], [50, 150], [350, 150], [350, 300]];
    expect(refitEnds(route, { x: 0, y: 0, w: 100, h: 200 }, b, RULES)).toBeUndefined();
  });
});

describe("fitRoute", () => {
  it("orthogonal: keeps a clean route as it is", () => {
    const route: Point[] = [[50, 40], [50, 150], [350, 150], [350, 300]];
    expect(fitRoute(route, a, b, 0, RULES)).toEqual(route);
  });

  it("straight: a route without bends follows the centres", () => {
    const moved: Box = { ...a, x: 200 };
    const route = fitRoute([[50, 40], [350, 300]], moved, b, 0, STRAIGHT);
    expect(route).toHaveLength(2);
    expect(isValidRoute(route, moved, b, "straight")).toBe(true);
  });

  it("falls back to a new route when the ends cannot be refitted", () => {
    const route: Point[] = [[50, 40], [50, 150], [350, 150], [350, 300]];
    const tall: Box = { x: 0, y: 0, w: 100, h: 200 };
    const fitted = fitRoute(route, tall, b, 0, RULES);
    expect(isValidRoute(fitted, tall, b, "orthogonal")).toBe(true);
  });
});
