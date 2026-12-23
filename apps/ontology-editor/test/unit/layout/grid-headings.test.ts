// Spec 0022 FR-1, FR-2, FR-8 (ADR-1017): the class shapes of a grid as headings along its top and left edge.
import { describe, expect, it } from "vitest";
import { boxKinds, edgeKey, visibleGraph, type Box, type DiagramEdge, type DiagramNode, type Layout } from "../../../src/model/index.ts";
import { arrangeBars, frameContext, gridAreas, gridSize, growFrames, layoutRules, moveNodes, type FrameContext } from "../../../src/layout/index.ts";
import { VARIANT_B, RULES, withGuide } from "../../support/guide.ts";
import { gridOf, withShapes } from "../../support/grids.ts";
import type { DesignGuide } from "../../../src/guide/index.ts";
import { editorOf } from "../../support/editor.ts";
import { choicesOf } from "../../support/frames.ts";
import { randomInt, rng } from "./helpers.ts";
import { invalidRoutes, moveLabel, plainContext, routeBetween } from "../../support/edits.ts";

const measure = (text: string) => text.length * 8;
const node = (key: string, kind: DiagramNode["kind"] = "individual", label = key): DiagramNode => ({ key, kind, label, iri: key, level: 1 });
const edge = (kind: "assertion" | "type", source: string, target: string): DiagramEdge => ({ key: edgeKey(kind, source, "p", target), kind, source, target, predicate: "p", label: "p", definedBy: source });
const TOP_LABEL = withGuide({ shapes: { frame: { label: { position: "top-left" } } } });
const CLASS = VARIANT_B.shapes.class;
const HEADING = VARIANT_B.shapes.grid.heading;

interface SceneOptions {
  guide?: DesignGuide;
  labels?: { C?: string; R?: string };
  classKind?: DiagramNode["kind"];
  shapes?: boolean;
}

/** A grid W with n columns and m rows in a frame F, and an outside shape X linked to W, the row class and a row. */
function scene(n: number, m: number, { guide = VARIANT_B, labels = {}, classKind = "class", shapes = true }: SceneOptions = {}) {
  const columns = Array.from({ length: n }, (_, i) => `c${i + 1}`);
  const rows = Array.from({ length: m }, (_, i) => `r${i + 1}`);
  const outside = [edge("assertion", "X", "W"), edge("assertion", "R", "X"), edge("assertion", "R", "C"), edge("assertion", "R", "c1"), edge("assertion", "X", "r1"), edge("assertion", "X", "C")];
  const known = ["X", "W", "C", "R", ...columns, ...rows];
  const graph = {
    nodes: [node("F"), node("W"), node("X"), node("C", classKind, labels.C), node("R", classKind, labels.R), ...[...columns, ...rows].map((k) => node(k))],
    edges: [edge("assertion", "F", "W"), ...[...columns, ...rows].flatMap((k) => [edge("assertion", "W", k), edge("type", k, k.startsWith("c") ? "C" : "R")]), ...outside.filter((e) => known.includes(e.source) && known.includes(e.target))],
  };
  const grid = gridOf(1, "W", "C", "R");
  const visible = visibleGraph(graph, 1, { 1: { ...choicesOf(1, { F: ["W"] })[1]!, grids: (shapes ? withShapes(grid) : grid)[1]!.grids! } });
  return { ctx: frameContext(visible, measure, layoutRules(guide)), columns, rows, visible, editor: editorOf(visible, guide, measure) };
}

const right = (b: Box) => b.x + b.w;
const bottom = (b: Box) => b.y + b.h;
const overlaps = (a: Box, b: Box) => a.x < right(b) && b.x < right(a) && a.y < bottom(b) && b.y < bottom(a);
const contains = (a: Box, b: Box) => b.x >= a.x && b.y >= a.y && right(b) <= right(a) && bottom(b) <= bottom(a);
const start = (ctx: FrameContext, box: Box): Layout => arrangeBars({ nodes: { W: box }, edges: {} }, ctx, "W");
const THICKNESS = Math.ceil(1.1 * (CLASS.text[0].size + CLASS.text[1].size)) + 2 * HEADING.paddingY;

function checkHeadings(layout: Layout, columns: string[], rows: string[], guide = VARIANT_B) {
  const [grid, top, left] = [layout.nodes["W"]!, layout.nodes["C"]!, layout.nodes["R"]!];
  const at = (keys: string[]) => keys.map((k) => layout.nodes[k]!);
  const [cs, rs] = [at(columns), at(rows)];
  for (const heading of [top, left]) {
    expect(contains(grid, heading)).toBe(true);
    expect([heading.x, heading.y, heading.w, heading.h].every(Number.isInteger)).toBe(true);
    for (const bar of [...cs, ...rs]) expect(overlaps(heading, bar)).toBe(false);
  }
  expect(overlaps(top, left)).toBe(false);
  for (const bar of [...cs, ...rs]) {
    expect(bar.y - bottom(top)).toBeGreaterThanOrEqual(HEADING.gap);
    expect(bar.x - right(left)).toBeGreaterThanOrEqual(HEADING.gap);
  }
  if (cs.length) expect([top.x, right(top)]).toEqual([cs[0]!.x, right(cs.at(-1)!)]);
  if (rs.length) expect([left.y, bottom(left)]).toEqual([rs[0]!.y, bottom(rs.at(-1)!)]);
  expect([top.h, left.w]).toEqual([THICKNESS, THICKNESS]);
  const { labelBand, labelPosition } = layoutRules(guide).frame;
  const label = { ...grid, y: labelPosition === "top-left" ? grid.y : bottom(grid) - labelBand, h: labelBand };
  expect([overlaps(top, label), overlaps(left, label)]).toEqual([false, false]);
}

describe("AC-1 geometry", () => {
  for (const [where, guide] of [["bottom-left", VARIANT_B], ["top-left", TOP_LABEL]] as const) {
    it(`0 to 9 columns and rows, smallest, preferred and odd sizes, label ${where}`, () => {
      for (let n = 0; n <= 9; n++) {
        for (let m = 0; m <= 9; m++) {
          const { ctx, columns, rows } = scene(n, m, { guide });
          const { min, preferred } = gridSize(ctx, "W");
          for (const size of [min, preferred, { w: preferred.w + 37, h: preferred.h + 53 }]) checkHeadings(start(ctx, { x: -13, y: 7, ...size }), columns, rows, guide);
        }
      }
    });
  }

  it("a direction without bars has a heading as long as one bar", () => {
    const one = start(scene(2, 1).ctx, { x: 0, y: 0, w: 900, h: 500 });
    const none = start(scene(2, 0).ctx, { x: 0, y: 0, w: 900, h: 500 });
    expect(none.nodes["R"]).toEqual(one.nodes["R"]);
  });

  it("grey text: no headings, and the strips of the guide", () => {
    const { ctx } = scene(2, 2, { shapes: false });
    const areas = gridAreas({ x: 0, y: 0, w: 900, h: 500 }, ctx, "W");
    expect(areas.headings).toBeUndefined();
    expect(areas.axes.columns.h).toBe(RULES.grid.band);
    expect(start(ctx, { x: 0, y: 0, w: 900, h: 500 }).nodes["C"]).toBeUndefined();
  });
});

describe("AC-2 sizes", () => {
  it("AC-2 long class names: the grid can't be smaller than they need", () => {
    const long = "AVeryLongNameOfAClass".padEnd(90, "x");
    for (const n of [0, 1, 2, 7]) {
      const wide = scene(n, 2, { labels: { C: long } });
      const top = start(wide.ctx, { x: 0, y: 0, ...gridSize(wide.ctx, "W").min }).nodes["C"]!;
      expect(top.w).toBeGreaterThanOrEqual(measure(long) + 2 * CLASS.size.paddingX);
      const high = scene(2, n, { labels: { R: long } });
      const left = start(high.ctx, { x: 0, y: 0, ...gridSize(high.ctx, "W").min }).nodes["R"]!;
      expect(left.h).toBeGreaterThanOrEqual(measure(long) + 2 * CLASS.size.paddingX);
    }
  });

  it("other guide values change the strips", () => {
    const guide = withGuide({ shapes: { grid: { heading: { paddingY: 11, gap: 3 } } } });
    const { ctx } = scene(2, 2, { guide });
    const { nodes } = start(ctx, { x: 0, y: 0, ...gridSize(ctx, "W").preferred });
    expect([nodes["C"]!.h, nodes["c1"]!.y - bottom(nodes["C"]!)]).toEqual([THICKNESS + 10, 3]);
  });

  it("a class from another ontology has one line, so its strip is thinner", () => {
    const { ctx } = scene(2, 2, { classKind: "external" });
    const { nodes } = start(ctx, { x: 0, y: 0, ...gridSize(ctx, "W").preferred });
    expect(nodes["C"]!.h).toBe(Math.ceil(VARIANT_B.shapes.external.text[0].size) + 2 * HEADING.paddingY);
  });

  it("small differences of a font do not change the size", () => {
    const { visible } = scene(2, 2, { labels: { C: "SomeLongerName", R: "OtherLongNames" } });
    const sizes = [8, 8.1].map((per) => gridSize(frameContext(visible, (text) => text.length * per, RULES), "W").min);
    expect(sizes[0]).toEqual(sizes[1]);
  });
});

function fullLayout(s: ReturnType<typeof scene>): Layout {
  const nodes: Layout["nodes"] = { W: { x: 100, y: 100, ...gridSize(s.ctx, "W").preferred }, F: { x: 100, y: 100, w: 10, h: 10 }, X: { x: 1600, y: 1300, w: 100, h: 40 } };
  const grown = growFrames({ nodes, edges: {}, frames: ["F"], grids: { W: ["C", "R", ...s.columns, ...s.rows].sort() } }, s.ctx);
  return { ...grown, edges: Object.fromEntries(s.visible.edges.map((e) => [e.key, { points: routeBetween(grown.nodes[e.source]!, grown.nodes[e.target]!, plainContext(s.ctx.rules)) }])) };
}

describe("edits of a layout with headings", () => {
  const s = scene(2, 3);
  const layout = fullLayout(s);
  const move = s.ctx;

  it("AC-8 a heading that is moved stands for its grid", () => {
    expect(boxKinds(layout).get("R")).toBe("bar");
    for (const heading of ["C", "R"]) expect(moveNodes(layout, [heading], 30, -20, move)).toEqual(moveNodes(layout, ["W"], 30, -20, move));
  });

  it("AC-8 the headings follow a resize, which stops at the smallest size", () => {
    const small = s.editor.resize(layout, { id: "W", handle: "se", dx: -5000, dy: -5000 });
    expect(small.nodes["W"]).toMatchObject(gridSize(s.ctx, "W").min);
    checkHeadings(small, s.columns, s.rows);
    checkHeadings(s.editor.resize(layout, { id: "W", handle: "nw", dx: -173, dy: -91 }), s.columns, s.rows);
  });

  it("every edit keeps `grids`, the arrangement and valid routes", () => {
    const next = rng(22);
    const pick = (keys: string[]) => keys[randomInt(next, 0, keys.length - 1)]!;
    const [nodeKeys, edgeKeys] = [Object.keys(layout.nodes), Object.keys(layout.edges)];
    const handles = ["n", "ne", "e", "se", "s", "sw", "w", "nw"] as const;
    let l = layout;
    for (let i = 0; i < 400; i++) {
      const [dx, dy] = [randomInt(next, -80, 80), randomInt(next, -80, 80)];
      const edits: (() => Layout)[] = [
        () => moveNodes(l, [pick(nodeKeys), pick(nodeKeys)], dx, dy, s.ctx),
        () => s.editor.move(l, [pick(nodeKeys), pick(nodeKeys)], dx, dy),
        () => s.editor.resize(l, { id: pick(["W", "F"]), handle: handles[randomInt(next, 0, 7)]!, dx, dy }),
        () => moveLabel(l, pick(edgeKeys), dx, dy),
      ];
      l = edits[randomInt(next, 0, 3)]!();
      expect(l.grids).toEqual(layout.grids);
      expect(arrangeBars(l, s.ctx, "W")).toBe(l);
      expect(invalidRoutes(l)).toEqual([]);
    }
    checkHeadings(l, s.columns, s.rows);
  });
});
