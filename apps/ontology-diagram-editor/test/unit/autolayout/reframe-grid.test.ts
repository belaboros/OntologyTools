// Spec 0021 FR-1, FR-2, FR-6: converting a shape to a grid and back in an existing layout.
import { describe, expect, it } from "vitest";
import { autoLayout, reframe, type FrameChange } from "../../../src/autolayout/index.ts";
import { arrangeBars, frameContext, gridSize, layoutRules } from "../../../src/layout/index.ts";
import { isOnBorder, isValidRoute, settleFrames, visibleGraph, type Box, type FrameChoices, type Layout } from "../../../src/model/index.ts";
import type { DesignGuide } from "../../../src/guide/index.ts";
import { choicesOf } from "../../support/frames.ts";
import { C, c1, c2, choiceOf, G, gridOf, gridTtl, individual, R, r1, r2, r3, VIA, W, withGrid } from "../../support/grids.ts";
import { measureText, ORTHOGONAL, VARIANT_B } from "../../support/guide.ts";
import { readText } from "../reader/helpers.ts";

const [X, P] = [`${G}X`, `${G}P`];
const graph = readText(gridTtl(`${VIA}${individual("X")}${individual("P")}:r1 :via :X . :X :hosts :W . :c1 :via :c2 . :P :hosts :W , :c1 .\n`));
const bars = [c1, c2, r1, r2, r3];
const visibleOf = (choices: FrameChoices) => visibleGraph(graph, 1, settleFrames(graph, choices).choices);
const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function change(before: FrameChoices, after: FrameChoices): FrameChange {
  const [from, to] = [visibleOf(before).frames.parent, visibleOf(after).frames.parent];
  return { entered: [...to].filter(([m, o]) => from.get(m) !== o).map(([m]) => m), released: [...from].filter(([m, o]) => to.get(m) !== o).map(([member, owner]) => ({ member, from: owner })) };
}

const convert = (layout: Layout, before: FrameChoices, after: FrameChoices, guide: DesignGuide = VARIANT_B) => reframe(layout, visibleOf(after), change(before, after), { guide, measure: measureText });
const plain = (guide: DesignGuide = VARIANT_B, choices: FrameChoices = {}) => autoLayout(visibleOf(choices), { guide, measure: measureText });

function checkRoutes(layout: Layout, choices: FrameChoices, guide: DesignGuide = VARIANT_B) {
  const edges = visibleOf(choices).edges;
  expect(Object.keys(layout.edges).sort()).toEqual(edges.map((e) => e.key).sort());
  for (const e of edges) expect(isValidRoute(layout.edges[e.key]!.points, layout.nodes[e.source]!, layout.nodes[e.target]!, guide.lines.lineShape), e.key).toBe(true);
}

describe("converting to a grid", () => {
  for (const guide of [VARIANT_B, ORTHOGONAL]) {
    it(`AC-6 routes end at the bar and at the border (${guide.lines.lineShape})`, async () => {
      const before = await plain(guide);
      const after = convert(before, {}, gridOf(1), guide);
      checkRoutes(after, gridOf(1), guide);
      const ends = (source: string, target: string) => after.edges[Object.keys(after.edges).find((k) => k.includes(` ${source} `) && k.endsWith(` ${target}`))!]!.points;
      expect(isOnBorder(ends(r1, X)[0]!, after.nodes[r1]!)).toBe(true);
      expect(isOnBorder(ends(X, W).at(-1)!, after.nodes[W]!)).toBe(true);
    });
  }

  it("the grid has the shape's corner and the preferred size; no other shape moves", async () => {
    const before = await plain();
    const after = convert(before, {}, gridOf(1));
    const ctx = frameContext(visibleOf(gridOf(1)), measureText, layoutRules(VARIANT_B));
    expect(after.nodes[W]).toEqual({ x: before.nodes[W]!.x, y: before.nodes[W]!.y, ...gridSize(ctx, W).preferred });
    expect(after.grids).toEqual({ [W]: bars });
    expect(arrangeBars(after, ctx, W)).toBe(after);
    for (const key of [C, R, X, P]) expect(after.nodes[key]).toEqual(before.nodes[key]);
    expect(reframe(after, visibleOf(gridOf(1)), { entered: [], released: [] }, { guide: VARIANT_B, measure: measureText })).toBe(after);
  });

  it("another class and another order keep the box of the grid and fit the routes", async () => {
    const start = convert(await plain(), {}, gridOf(1));
    const reordered = withGrid({}, 1, W, { columns: { class: C, order: [c2, c1] }, rows: { class: R } });
    const moved = convert(start, gridOf(1), reordered);
    expect([moved.nodes[W], moved.nodes[c2], moved.nodes[c1]]).toEqual([start.nodes[W], start.nodes[c1], start.nodes[c2]]);
    checkRoutes(moved, reordered);
    const swapped = convert(start, gridOf(1), withGrid({}, 1, W, choiceOf(R, C)));
    expect(swapped.nodes[W]).toMatchObject({ x: start.nodes[W]!.x, y: start.nodes[W]!.y });
    checkRoutes(swapped, withGrid({}, 1, W, choiceOf(R, C)));
  });
});

describe("converting back", () => {
  it("the owner is at the corner, the former bars on free spots near it, all else stays", async () => {
    const crowded = convert(await plain(), {}, gridOf(1));
    // Other shapes lie close around the grid.
    const w = crowded.nodes[W]!;
    const nodes = { ...crowded.nodes, [X]: { ...crowded.nodes[X]!, x: w.x + w.w + 20, y: w.y }, [C]: { ...crowded.nodes[C]!, x: w.x, y: w.y - 80 } };
    const after = convert({ ...crowded, nodes }, gridOf(1), {});
    expect([after.grids, after.frames]).toEqual([undefined, undefined]);
    expect(after.nodes[W]).toMatchObject({ x: w.x, y: w.y, h: VARIANT_B.shapes.individual.size.height });
    for (const key of [X, C, R, P]) expect(after.nodes[key]).toEqual(nodes[key]);
    for (const bar of bars) {
      for (const [key, box] of Object.entries(after.nodes)) if (key !== bar) expect(overlaps(after.nodes[bar]!, box), `${bar} ${key}`).toBe(false);
      expect(Math.hypot(after.nodes[bar]!.x - w.x - w.w / 2, after.nodes[bar]!.y - w.y - w.h / 2)).toBeLessThan(w.w + w.h);
    }
    checkRoutes(after, {});
  });

  it("a grid in a frame: the former bars leave the frame, the owner stays in it", async () => {
    const framed = withGrid(choicesOf(1, { [P]: [W] }), 1);
    const start = await plain(VARIANT_B, framed);
    const after = convert(start, framed, choicesOf(1, { [P]: [W] }));
    expect(after.nodes[P]).toEqual(start.nodes[P]);
    for (const bar of bars) expect(overlaps(after.nodes[bar]!, after.nodes[P]!), bar).toBe(false);
    expect(after.nodes[W]).toMatchObject({ x: start.nodes[W]!.x, y: start.nodes[W]!.y });
    checkRoutes(after, choicesOf(1, { [P]: [W] }));
  });

  it("a bar that becomes a member of a frame goes into it", async () => {
    const before = withGrid(choicesOf(1, { [P]: [] }), 1);
    const after = withGrid(choicesOf(1, { [P]: [c1] }), 1);
    const layout = convert(await plain(VARIANT_B, before), before, after);
    const [p, c] = [layout.nodes[P]!, layout.nodes[c1]!];
    expect(layout.grids).toEqual({ [W]: [c2, r1, r2, r3] });
    expect(c.h).toBe(VARIANT_B.shapes.individual.size.height);
    expect(c.x >= p.x && c.y >= p.y && c.x + c.w <= p.x + p.w && c.y + c.h <= p.y + p.h).toBe(true);
    checkRoutes(layout, after);
  });
});
