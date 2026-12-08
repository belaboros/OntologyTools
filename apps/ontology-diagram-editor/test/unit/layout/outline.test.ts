// Spec 0023 FR-4 (AC-4), ADR-1019: a placed end lies on the drawn outline, for every kind of shape.
import { describe, expect, it } from "vitest";
import { cornerRadius, type OutlineSpec } from "../../../src/guide/index.ts";
import { endPoint, layoutRules, nearestEnd, outlinesOf, type Outline } from "../../../src/layout/index.ts";
import { visibleGraph, type Box, type PlacedEnd, type Point, type Side } from "../../../src/model/index.ts";
import { readOntology } from "../../../src/reader/index.ts";
import { c1, C, G, gridOf, gridTtl, individual, R, r1, W, withShapes } from "../../support/grids.ts";
import { VARIANT_B } from "../../support/guide.ts";
import { randomInt, rng } from "./helpers.ts";

const SIDES: Side[] = ["top", "right", "bottom", "left"];
const pill: Outline = { spec: { kind: "pill" } };
const rect = (cornerRadius: number): Outline => ({ spec: { kind: "rect", cornerRadius } });

/** Points of the outline as SVG draws it, at most 0.1 apart on the arcs: rx given, ry the same, each at most half the size. */
function drawn({ spec, turned }: Outline, box: Box): Point[] {
  const r = cornerRadius(spec, { h: turned ? box.w : box.h }) ?? 0;
  const [rx, ry] = [Math.min(r, box.w / 2), Math.min(r, box.h / 2)];
  const points: Point[] = [];
  for (let i = 0; i <= 1000; i++) {
    const t = i / 1000;
    const [x, y] = [box.x + rx + t * (box.w - 2 * rx), box.y + ry + t * (box.h - 2 * ry)];
    points.push([x, box.y], [x, box.y + box.h], [box.x, y], [box.x + box.w, y]);
    const [dx, dy] = [rx * (1 - Math.cos((t * Math.PI) / 2)), ry * (1 - Math.sin((t * Math.PI) / 2))];
    for (const px of [box.x + dx, box.x + box.w - dx]) points.push([px, box.y + dy], [px, box.y + box.h - dy]);
  }
  return points;
}
const distance = ([x, y]: Point, points: readonly Point[]) => Math.min(...points.map((p) => Math.hypot(p[0] - x, p[1] - y)));

const BOX: Box = { x: 100, y: 200, w: 150, h: 50 };
const CASES: [string, Outline, Box][] = [
  ["pill", pill, BOX],
  ["narrow pill", pill, { x: -40, y: 10, w: 30, h: 90 }],
  ["turned pill", { ...pill, turned: true }, { x: 5, y: 5, w: 44, h: 300 }],
  ["sharp box", rect(0), BOX],
  ["class shape", rect(2), BOX],
  ["very round box", rect(60), BOX],
  ["frame", rect(6), { x: 0, y: 0, w: 900, h: 700 }],
];

describe.each(CASES)("outline of a %s", (_name, outline, box) => {
  const shape = drawn(outline, box);

  it("every end is a whole point at most 1 unit from the drawn outline", () => {
    for (const side of SIDES)
      for (let i = 0; i <= 200; i++) {
        const p = endPoint({ side, at: i / 200 }, box, outline);
        expect(p.every(Number.isInteger)).toBe(true);
        expect(distance(p, shape), `${side} ${i / 200}`).toBeLessThanOrEqual(1);
      }
  });

  it("the nearest end is as near as the drawn outline, from inside and outside", () => {
    const next = rng(7);
    for (let i = 0; i < 60; i++) {
      const from: Point = [randomInt(next, box.x - 80, box.x + box.w + 80), randomInt(next, box.y - 80, box.y + box.h + 80)];
      const end = nearestEnd(from, box, outline);
      expect(end.at).toBeGreaterThanOrEqual(0);
      expect(end.at).toBeLessThanOrEqual(1);
      expect(end.at).toBe(Math.round(end.at * 10000) / 10000);
      const p = endPoint(end, box, outline);
      expect(Math.hypot(p[0] - from[0], p[1] - from[1]), `${from} ${JSON.stringify(end)}`).toBeLessThanOrEqual(distance(from, shape) + 1);
    }
  });

  it("an end, its point and back: the same point", () => {
    for (const side of SIDES)
      for (let i = 0; i <= 40; i++) {
        const p = endPoint({ side, at: i / 40 }, box, outline);
        const q = endPoint(nearestEnd(p, box, outline), box, outline);
        expect(Math.hypot(p[0] - q[0], p[1] - q[1]), `${side} ${i / 40}`).toBeLessThanOrEqual(1);
      }
  });

  it("moves with its box by whole units", () => {
    const moved = { ...box, x: box.x + 12345, y: box.y - 777 };
    for (let i = 0; i <= 100; i++) {
      const end: PlacedEnd = { side: SIDES[i % 4]!, at: i / 100 };
      const [x, y] = endPoint(end, box, outline);
      expect(endPoint(end, moved, outline)).toEqual([x + 12345, y - 777]);
    }
  });
});

describe("sides and corners", () => {
  it("measures from the left and from the top", () => {
    expect(endPoint({ side: "top", at: 0.2 }, BOX, rect(0))).toEqual([130, 200]);
    expect(endPoint({ side: "bottom", at: 0.2 }, BOX, rect(0))).toEqual([130, 250]);
    expect(endPoint({ side: "left", at: 0.2 }, BOX, rect(0))).toEqual([100, 210]);
    expect(endPoint({ side: "right", at: 0.2 }, BOX, rect(0))).toEqual([250, 210]);
  });

  it("a corner stays a corner at any size, and belongs to one side", () => {
    const corners: [Point, PlacedEnd][] = [[[90, 190], { side: "top", at: 0 }], [[260, 190], { side: "top", at: 1 }], [[260, 260], { side: "right", at: 1 }], [[90, 260], { side: "bottom", at: 0 }]];
    for (const [from, end] of corners) expect(nearestEnd(from, BOX, rect(0))).toEqual(end);
    expect(endPoint({ side: "right", at: 1 }, { ...BOX, w: 400, h: 90 }, rect(0))).toEqual([500, 290]);
  });

  it("equal distances: top, right, bottom, left", () => {
    const square: Box = { x: 0, y: 0, w: 40, h: 40 };
    expect(nearestEnd([20, 20], square, rect(0))).toEqual({ side: "top", at: 0.5 });
    expect(nearestEnd([30, 30], square, rect(0))).toEqual({ side: "right", at: 0.75 });
    expect(nearestEnd([10, 30], square, rect(0))).toEqual({ side: "bottom", at: 0.25 });
  });

  it("the diagonal of a round corner separates its two sides", () => {
    expect(nearestEnd([95, 170], BOX, pill).side).toBe("top");
    expect(nearestEnd([70, 205], BOX, pill).side).toBe("left");
  });
});

describe("outlinesOf", () => {
  const read = readOntology(gridTtl(`:K a owl:Class ; :level 1 .\n:E a owl:Class ; :level 1 ; rdfs:subClassOf <http://other.org/X> .\n${individual("F")}${individual("i")}`));
  if (!read.ok) throw new Error("parse");
  const { shapes } = VARIANT_B;
  const rules = layoutRules(VARIANT_B);
  const bar = (kind: "column" | "row"): OutlineSpec => ({ kind: "rect", cornerRadius: shapes.grid[kind].cornerRadius });

  it("gives every shape the outline it is drawn with", () => {
    const choices = withShapes(gridOf(1));
    const of = outlinesOf(visibleGraph(read.graph, 4, { 1: { ...choices[1]!, made: [`${G}F`] } }), rules);
    expect(of(`${G}K`)).toEqual({ spec: shapes.class.outline });
    expect(of(`${G}i`)).toEqual({ spec: shapes.individual.outline });
    expect(of("http://other.org/X")).toEqual({ spec: shapes.external.outline });
    expect(of(`${G}F`)).toEqual({ spec: shapes.frame.outline });
    expect(of(W)).toEqual({ spec: shapes.frame.outline });
    expect(of(c1)).toEqual({ spec: bar("column") });
    expect(of(r1)).toEqual({ spec: bar("row") });
    expect(of(C)).toEqual({ spec: shapes.class.outline });
    expect(of(R)).toEqual({ spec: shapes.class.outline, turned: true });
  });
});
