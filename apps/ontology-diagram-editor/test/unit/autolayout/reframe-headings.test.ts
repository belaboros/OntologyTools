// Spec 0022 FR-3, FR-7, FR-9: the two classes move into a grid as headings and out again.
import { describe, expect, it } from "vitest";
import { autoLayout, reframe, type FrameChange } from "../../../src/autolayout/index.ts";
import { arrangeBars, frameContext, gridSize, layoutRules } from "../../../src/layout/index.ts";
import { isOnBorder, isValidRoute, settleFrames, visibleGraph, type Box, type FrameChoices, type Layout } from "../../../src/model/index.ts";
import type { DesignGuide } from "../../../src/guide/index.ts";
import { choicesOf } from "../../support/frames.ts";
import { C, c1, c2, G, gridOf, gridTtl, individual, R, r1, r2, r3, rule, VIA, W, withGrid, withShapes } from "../../support/grids.ts";
import { measureText, ORTHOGONAL, VARIANT_B } from "../../support/guide.ts";
import { readText } from "../reader/helpers.ts";

const [X, P] = [`${G}X`, `${G}P`];
const graph = readText(
  gridTtl(`${VIA}:X a owl:Class ; rdfs:label "X" ; :level 1 .\n${individual("P")}:P :hosts :W .\n${rule("C", "hosts", "W", "value")}${rule("R", "via", "X")}${rule("R", "via", "c1", "value")}${rule("R", "via", "C")}:W :via :X .\n`),
);
const grey = gridOf(1);
const shapes = withShapes(grey);
const bars = [c1, c2, r1, r2, r3];
const visibleOf = (choices: FrameChoices) => visibleGraph(graph, 1, settleFrames(graph, choices).choices);
const contextOf = (choices: FrameChoices, guide = VARIANT_B) => frameContext(visibleOf(choices), measureText, layoutRules(guide));
const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function change(before: FrameChoices, after: FrameChoices): FrameChange {
  const [from, to] = [visibleOf(before).frames.parent, visibleOf(after).frames.parent];
  return { entered: [...to].filter(([m, o]) => from.get(m) !== o).map(([m]) => m), released: [...from].filter(([m, o]) => to.get(m) !== o).map(([member, owner]) => ({ member, from: owner })) };
}

const convert = (layout: Layout, before: FrameChoices, after: FrameChoices, guide: DesignGuide = VARIANT_B) => reframe(layout, visibleOf(after), change(before, after), { guide, measure: measureText });
const start = (choices: FrameChoices, guide: DesignGuide = VARIANT_B) => autoLayout(visibleOf(choices), { guide, measure: measureText });
const routeOf = (layout: Layout, source: string, target: string) => layout.edges[Object.keys(layout.edges).find((k) => k.includes(` ${source} `) && k.endsWith(` ${target}`))!]?.points;

function check(layout: Layout, choices: FrameChoices, guide: DesignGuide = VARIANT_B) {
  const { edges } = visibleOf(choices);
  expect(Object.keys(layout.edges).sort()).toEqual(edges.map((e) => e.key).sort());
  for (const e of edges) expect(isValidRoute(layout.edges[e.key]!.points, layout.nodes[e.source]!, layout.nodes[e.target]!, guide.lines.lineShape), e.key).toBe(true);
  expect(arrangeBars(layout, contextOf(choices, guide), W)).toBe(layout);
}

function expectFree(layout: Layout, keys: readonly string[]) {
  for (const key of keys) for (const [other, box] of Object.entries(layout.nodes)) if (other !== key) expect(overlaps(layout.nodes[key]!, box), `${key} ${other}`).toBe(false);
}

describe("from grey text to headings", () => {
  for (const guide of [VARIANT_B, ORTHOGONAL]) {
    it(`AC-7 routes end at the heading and at the border (${guide.lines.lineShape})`, async () => {
      const after = convert(await start(grey, guide), grey, shapes, guide);
      check(after, shapes, guide);
      expect(isOnBorder(routeOf(after, R, X)![0]!, after.nodes[R]!)).toBe(true);
      expect(isOnBorder(routeOf(after, R, C)!.at(-1)!, after.nodes[C]!)).toBe(true);
      expect(isOnBorder(routeOf(after, R, c1)!.at(-1)!, after.nodes[c1]!)).toBe(true);
      expect(isOnBorder(routeOf(after, W, X)![0]!, after.nodes[W]!)).toBe(true);
      expect(routeOf(after, C, W)).toBeUndefined();
    });
  }

  it("the grid keeps its corner and grows only to its smallest size; no other shape moves", async () => {
    const before = await start(grey);
    const { min } = gridSize(contextOf(shapes), W);
    const w = before.nodes[W]!;
    const small = arrangeBars({ ...before, nodes: { ...before.nodes, [W]: { ...w, ...gridSize(contextOf(grey), W).min } } }, contextOf(grey), W);
    const grown = convert(small, grey, shapes);
    expect(grown.nodes[W]).toEqual({ x: w.x, y: w.y, ...min });
    const large: Layout = arrangeBars({ ...before, nodes: { ...before.nodes, [W]: { ...w, w: 1200, h: 900 } } }, contextOf(grey), W);
    const kept = convert(large, grey, shapes);
    expect(kept.nodes[W]).toEqual(large.nodes[W]);
    for (const layout of [grown, kept]) for (const key of [X, P]) expect(layout.nodes[key]).toEqual(before.nodes[key]);
    expect(kept.grids).toEqual({ [W]: [C, R, ...bars] });
  });

  it("the grid may grow over another shape, which stays where it is", async () => {
    const before = await start(grey);
    const w = { ...before.nodes[W]!, ...gridSize(contextOf(grey), W).min };
    const x = { ...before.nodes[X]!, x: w.x + w.w + 2, y: w.y };
    const after = convert(arrangeBars({ ...before, nodes: { ...before.nodes, [W]: w, [X]: x } }, contextOf(grey), W), grey, shapes);
    expect([after.nodes[X], overlaps(after.nodes[W]!, x)]).toEqual([x, true]);
  });
});

describe("AC-3 from headings to grey text", () => {
  it("both classes are plain shapes at free spots near the grid, which keeps its box", async () => {
    const before = await start(shapes);
    const w = before.nodes[W]!;
    const crowded = { ...before, nodes: { ...before.nodes, [X]: { ...before.nodes[X]!, x: w.x, y: w.y - 70 } } };
    const after = convert(crowded, shapes, grey);
    expect([after.nodes[W], after.nodes[X], after.nodes[P]]).toEqual([w, crowded.nodes[X], before.nodes[P]]);
    expect(after.grids).toEqual({ [W]: bars });
    for (const key of [C, R]) {
      expect(after.nodes[key]).toMatchObject({ w: VARIANT_B.shapes.class.size.minWidth, h: VARIANT_B.shapes.class.size.height });
      expect(Math.hypot(after.nodes[key]!.x - w.x - w.w / 2, after.nodes[key]!.y - w.y - w.h / 2)).toBeLessThan(w.w + w.h);
    }
    expectFree(after, [C, R]);
    check(after, grey);
    check(convert(after, grey, shapes), shapes);
  });

  it("with the grid in a frame they leave the frame, and go back into it as headings", async () => {
    const inFrame = (choices: FrameChoices): FrameChoices => withGrid(choicesOf(1, { [P]: [W] }), 1, W, choices[1]!.grids![W]);
    const before = await start(inFrame(shapes));
    const after = convert(before, inFrame(shapes), inFrame(grey));
    expect([after.nodes[P], after.nodes[W]]).toEqual([before.nodes[P], before.nodes[W]]);
    expectFree(after, [C, R]);
    check(after, inFrame(grey));
    check(convert(after, inFrame(grey), inFrame(shapes)), inFrame(shapes));
  });

  it("AC-9 the grid becomes a shape: former bars and headings are at free spots near the owner", async () => {
    const before = await start(shapes);
    const after = convert(before, shapes, {});
    expect(after.grids).toBeUndefined();
    expect(after.nodes[W]).toMatchObject({ x: before.nodes[W]!.x, y: before.nodes[W]!.y });
    expectFree(after, [C, R, ...bars]);
  });
});
