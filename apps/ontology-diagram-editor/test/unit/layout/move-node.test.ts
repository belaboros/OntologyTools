import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { edgeKey, isValidRoute, type Box, type Layout } from "../../../src/model/index.ts";
import { moveNode, normaliseRoute, routeBetween } from "../../../src/layout/index.ts";
import { readOntology } from "../../../src/reader/index.ts";
import { gridLayout, invalidRoutes, randomInt, rng } from "./helpers.ts";
import { RULES, routesOf } from "../../support/guide.ts";

const a: Box = { x: 0, y: 0, w: 100, h: 40 };

describe("routeBetween", () => {
  const cases: [string, Box][] = [
    ["below, overlapping in x", { x: 40, y: 200, w: 100, h: 40 }],
    ["below and to the right", { x: 300, y: 200, w: 100, h: 40 }],
    ["above and to the left", { x: -300, y: -200, w: 100, h: 40 }],
    ["right", { x: 400, y: 10, w: 100, h: 40 }],
    ["left", { x: -400, y: 30, w: 100, h: 40 }],
    ["overlapping", { x: 50, y: 20, w: 100, h: 40 }],
    ["same box (self-loop)", a],
  ];
  for (const [name, b] of cases) {
    it(`gives a valid orthogonal route: ${name}`, () => {
      const route = routeBetween(a, b, 0, RULES);
      expect(isValidRoute(route, a, b, "orthogonal")).toBe(true);
      expect(route.length).toBeLessThanOrEqual(5);
    });
  }

  it("uses facing sides: bottom of the upper box to the top of the lower box", () => {
    const b = { x: 300, y: 200, w: 100, h: 40 };
    const route = routeBetween(a, b, 0, RULES);
    expect(route[0]).toEqual([50, 40]);
    expect(route.at(-1)).toEqual([350, 200]);
    expect(route).toHaveLength(4);
  });

  it("is a single straight segment when the boxes overlap in x", () => {
    expect(routeBetween(a, { x: 40, y: 200, w: 100, h: 40 }, 0, RULES)).toEqual([[70, 40], [70, 200]]);
  });

  it("separates parallel edges by lane", () => {
    const b = { x: 300, y: 200, w: 100, h: 40 };
    expect(routeBetween(a, b, 1, RULES)).not.toEqual(routeBetween(a, b, 0, RULES));
    expect(isValidRoute(routeBetween(a, b, 1, RULES), a, b, "orthogonal")).toBe(true);
  });
});

describe("normaliseRoute", () => {
  it("drops zero-length segments and collinear points", () => {
    expect(normaliseRoute([[0, 0], [0, 0], [0, 10], [0, 20], [10, 20], [10, 20]])).toEqual([[0, 0], [0, 20], [10, 20]]);
  });

  it("keeps a two-point route", () => {
    expect(normaliseRoute([[0, 0], [0, 10]])).toEqual([[0, 0], [0, 10]]);
  });
});

describe("moveNode", () => {
  const key = edgeKey("subclass", "http://x#A", "http://p", "http://x#B");
  const base: Layout = {
    nodes: { "http://x#A": { ...a }, "http://x#B": { x: 300, y: 200, w: 100, h: 40 }, "http://x#C": { x: 600, y: 0, w: 80, h: 30 } },
    edges: { [key]: { points: routeBetween(a, { x: 300, y: 200, w: 100, h: 40 }, 0, RULES), label: { dx: 5, dy: -5 } } },
  };

  it("moves the box to the drop position and nothing else", () => {
    const moved = moveNode(base, "http://x#A", 30, 10, routesOf(RULES));
    expect(moved.nodes["http://x#A"]).toEqual({ x: 30, y: 10, w: 100, h: 40 });
    expect(moved.nodes["http://x#B"]).toEqual(base.nodes["http://x#B"]);
    expect(moved.nodes["http://x#C"]).toEqual(base.nodes["http://x#C"]);
  });

  it("keeps attached edges ending on the border and orthogonal", () => {
    const moved = moveNode(base, "http://x#A", 30, 10, routesOf(RULES));
    expect(invalidRoutes(moved)).toEqual([]);
    expect(moved.edges[key]!.points[0]).toEqual([80, 50]);
  });

  it("keeps the label offset", () => {
    expect(moveNode(base, "http://x#A", 30, 10, routesOf(RULES)).edges[key]!.label).toEqual({ dx: 5, dy: -5 });
  });

  it("only adjusts the bend next to the moved end when the shape still fits", () => {
    const moved = moveNode(base, "http://x#A", 10, 0, routesOf(RULES));
    expect(moved.edges[key]!.points).toEqual([[60, 40], [60, 120], [350, 120], [350, 200]]);
  });

  it("re-routes when the moved node passes its edge's first bend", () => {
    const moved = moveNode(base, "http://x#A", 0, 300, routesOf(RULES));
    expect(invalidRoutes(moved)).toEqual([]);
    const first = moved.edges[key]!.points[0]!;
    expect(first[1]).toBe(300); // now leaves A from its top towards B above it
  });

  it("does not change its input", () => {
    const copy = structuredClone(base);
    moveNode(base, "http://x#A", 30, 10, routesOf(RULES));
    expect(base).toEqual(copy);
  });

  it("returns the layout unchanged for an unknown key", () => {
    expect(moveNode(base, "http://x#nope", 5, 5, routesOf(RULES))).toBe(base);
  });

  it("property-based: random moves over the acme layout keep every route valid", () => {
    const read = readOntology(readFileSync(new URL("../../fixtures/acme-v2.owl.ttl", import.meta.url), "utf8"));
    if (!read.ok) throw new Error("fixture must parse");
    for (const seed of [42, 7, 2026]) {
      let layout = gridLayout(read.graph);
      expect(invalidRoutes(layout)).toEqual([]);
      const next = rng(seed);
      const keys = Object.keys(layout.nodes);
      for (let i = 0; i < 1000; i++) {
        const node = keys[randomInt(next, 0, keys.length - 1)]!;
        layout = moveNode(layout, node, randomInt(next, -300, 300), randomInt(next, -300, 300), routesOf(RULES));
        const bad = invalidRoutes(layout);
        if (bad.length) throw new Error(`seed ${seed}, move ${i} of ${node} broke ${bad.join(", ")}`);
      }
    }
  });
});
