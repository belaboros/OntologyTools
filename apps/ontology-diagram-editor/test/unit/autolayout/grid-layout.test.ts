// Spec 0021 FR-10 (ADR-1015): auto-layout treats a grid as one block with its size.
import { describe, expect, it } from "vitest";
import { autoLayout, type ElkLike } from "../../../src/autolayout/index.ts";
import { arrangeBars, frameContext, gridSize, layoutRules } from "../../../src/layout/index.ts";
import { isValidRoute, settleFrames, visibleGraph, type Box, type FrameChoices, type Layout, type VisibleGraph } from "../../../src/model/index.ts";
import { choicesOf } from "../../support/frames.ts";
import { C, c1, c2, G, gridOf, gridTtl, individual, R, r1, r2, r3, rule, VIA, W, withGrid, withShapes } from "../../support/grids.ts";
import { measureText, ORTHOGONAL, VARIANT_B } from "../../support/guide.ts";
import { readText } from "../reader/helpers.ts";

const [X, P] = [`${G}X`, `${G}P`];
const graph = readText(gridTtl(`${VIA}${individual("X")}${individual("P")}:r1 :via :X . :X :hosts :W , :c2 . :c1 :via :c2 , :r3 . :P :hosts :W .\n`));
const visibleWith = (choices: FrameChoices) => {
  const settled = settleFrames(graph, choices);
  expect(settled.dropped).toEqual([]);
  return visibleGraph(graph, 1, settled.choices);
};
const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const contains = (a: Box, b: Box) => b.x >= a.x && b.y >= a.y && b.x + b.w <= a.x + a.w && b.y + b.h <= a.y + a.h;
const bars = [c1, c2, r1, r2, r3];

function check(layout: Layout, visible: VisibleGraph, guide = VARIANT_B) {
  const ctx = frameContext(visible, measureText, layoutRules(guide));
  expect(layout.grids).toEqual({ [W]: bars });
  expect(arrangeBars(layout, ctx, W)).toBe(layout);
  for (const e of visible.edges) expect(isValidRoute(layout.edges[e.key]!.points, layout.nodes[e.source]!, layout.nodes[e.target]!, guide.lines.lineShape), e.key).toBe(true);
  expect(Object.keys(layout.edges).sort()).toEqual(visible.edges.map((e) => e.key).sort());
  return ctx;
}

describe("auto-layout with a grid", () => {
  for (const guide of [VARIANT_B, ORTHOGONAL]) {
    it(`AC-10 auto-layout keeps the size, no overlap (${guide.lines.lineShape})`, async () => {
      const visible = visibleWith(gridOf(1));
      const options = { guide, measure: measureText };
      const first = await autoLayout(visible, options);
      const ctx = check(first, visible, guide);
      expect(first.nodes[W]).toMatchObject(gridSize(ctx, W).preferred);
      const current: Layout = { ...first, nodes: { ...first.nodes, [W]: { x: 0, y: 0, w: 901, h: 703 } } };
      const again = await autoLayout(visible, { ...options, current });
      check(again, visible, guide);
      expect(again.nodes[W]).toMatchObject({ w: 901, h: 703 });
      for (const [key, box] of Object.entries(again.nodes)) if (key !== W && !bars.includes(key)) expect(overlaps(box, again.nodes[W]!), key).toBe(false);
    });
  }

  it("a grid in a frame, also when ELK can't lay out nested graphs", async () => {
    const visible = visibleWith(withGrid(choicesOf(1, { [P]: [W] }), 1));
    const options = { guide: VARIANT_B, measure: measureText };
    const { default: ELK } = await import("elkjs/lib/elk.bundled.js");
    const elk: ElkLike = new ELK();
    const flatOnly: ElkLike = { layout: (g) => (g.children?.some((c) => c.children?.length) ? Promise.reject(new Error("nested")) : elk.layout(g)) };
    for (const layout of [await autoLayout(visible, options), await autoLayout(visible, { ...options, elk: flatOnly })]) {
      check(layout, visible);
      expect(layout.frames).toEqual([P]);
      expect(contains(layout.nodes[P]!, layout.nodes[W]!)).toBe(true);
      expect(overlaps(layout.nodes[P]!, layout.nodes[X]!)).toBe(false);
    }
  });
});

describe("auto-layout with headings (spec 0022 FR-8)", () => {
  for (const guide of [VARIANT_B, ORTHOGONAL]) {
    it(`AC-8 one block with its headings (${guide.lines.lineShape})`, async () => {
      const linked = readText(gridTtl(`${VIA}:X a owl:Class ; rdfs:label "X" ; :level 1 .\n${rule("R", "via", "X")}${rule("C", "via", "R")}${rule("X", "via", "C")}:c1 :via :X .\n`));
      const visible = visibleGraph(linked, 1, withShapes(gridOf(1)));
      const layout = await autoLayout(visible, { guide, measure: measureText });
      const ctx = frameContext(visible, measureText, layoutRules(guide));
      expect(layout.grids).toEqual({ [W]: [C, R, ...bars] });
      expect(arrangeBars(layout, ctx, W)).toBe(layout);
      expect(layout.nodes[W]).toMatchObject(gridSize(ctx, W).preferred);
      for (const key of [C, R]) expect(contains(layout.nodes[W]!, layout.nodes[key]!)).toBe(true);
      expect(overlaps(layout.nodes[X]!, layout.nodes[W]!)).toBe(false);
      for (const e of visible.edges) expect(isValidRoute(layout.edges[e.key]!.points, layout.nodes[e.source]!, layout.nodes[e.target]!, guide.lines.lineShape), e.key).toBe(true);
    });
  }
});
