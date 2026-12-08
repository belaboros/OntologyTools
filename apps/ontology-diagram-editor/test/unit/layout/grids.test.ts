// Spec 0021 FR-3, FR-8, FR-10 (ADR-1015): the geometry of a grid, and edits of a layout that has one.
import { describe, expect, it } from "vitest";
import { boxKinds, edgeKey, frameOf, visibleGraph, type Box, type DiagramEdge, type DiagramNode, type Layout } from "../../../src/model/index.ts";
import {
  arrangeBars,
  crossingCentre,
  frameContext,
  gridAreas,
  gridSize,
  growFrames,
  layoutRules,
  minFrameBox,
  moveLabel,
  moveNodes,
  moveSegment,
  resizeFrame,
  type FrameContext,
  type FrameHandle,
} from "../../../src/layout/index.ts";
import { ORTHOGONAL, withGuide } from "../../support/guide.ts";
import { gridOf } from "../../support/grids.ts";
import { choicesOf } from "../../support/frames.ts";
import { invalidRoutes, randomInt, rng } from "./helpers.ts";

const measure = (text: string) => text.length * 8;
const node = (key: string, kind: DiagramNode["kind"] = "individual", label = key): DiagramNode => ({ key, kind, label, iri: key, level: 1 });
const edge = (kind: "assertion" | "type", source: string, target: string): DiagramEdge => ({ key: edgeKey(kind, source, "p", target), kind, source, target, predicate: "p", label: "p", definedBy: source });

/** A grid W with n columns and m rows, in a frame F, with an outside shape X linked to W, c1 and r1. */
function scene(n: number, m: number, rules = layoutRules(ORTHOGONAL), names: { column?: string; columnClass?: string } = {}) {
  const columns = Array.from({ length: n }, (_, i) => `c${i + 1}`);
  const rows = Array.from({ length: m }, (_, i) => `r${i + 1}`);
  const outside = [edge("assertion", "X", "W"), edge("assertion", "c1", "X"), edge("assertion", "X", "r1"), edge("assertion", "c1", "c2")].filter((e) => [e.source, e.target].every((k) => ["X", "W", ...columns, ...rows].includes(k)));
  const graph = {
    nodes: [node("F"), node("W"), node("X"), node("C", "class", names.columnClass), node("R", "class"), ...columns.map((k, i) => node(k, "individual", i ? k : (names.column ?? k))), ...rows.map((k) => node(k))],
    edges: [edge("assertion", "F", "W"), ...columns.flatMap((k) => [edge("assertion", "W", k), edge("type", k, "C")]), ...rows.flatMap((k) => [edge("assertion", "W", k), edge("type", k, "R")]), ...outside],
  };
  const visible = visibleGraph(graph, 1, { 1: { ...choicesOf(1, { F: ["W"] })[1]!, ...{ grids: gridOf(1, "W", "C", "R")[1]!.grids! } } });
  const ctx = frameContext(visible, measure, rules);
  return { ctx, columns, rows, visible };
}

const right = (b: Box) => b.x + b.w;
const bottom = (b: Box) => b.y + b.h;
const overlaps = (a: Box, b: Box) => a.x < right(b) && b.x < right(a) && a.y < bottom(b) && b.y < bottom(a);
const contains = (a: Box, b: Box) => b.x >= a.x && b.y >= a.y && right(b) <= right(a) && bottom(b) <= bottom(a);
const start = (ctx: FrameContext, box: Box): Layout => arrangeBars({ nodes: { W: box }, edges: {} }, ctx, "W");
const unique = (values: number[]) => new Set(values).size;

function checkGeometry(layout: Layout, ctx: FrameContext, columns: string[], rows: string[]) {
  const grid = layout.nodes["W"]!;
  const at = (keys: string[]) => keys.map((k) => layout.nodes[k]!);
  const [cs, rs] = [at(columns), at(rows)];
  for (const c of cs) for (const r of rs) expect(overlaps(c, r)).toBe(true);
  for (const b of [...cs, ...rs]) {
    expect(contains(grid, b)).toBe(true);
    expect([b.x, b.y, b.w, b.h].every(Number.isInteger)).toBe(true);
  }
  expect([unique(cs.map((c) => c.w)), unique(rs.map((r) => r.h))]).toEqual([Math.min(1, cs.length), Math.min(1, rs.length)]);
  expect([unique(cs.map((c) => c.y)), unique(rs.map((r) => r.x))]).toEqual([Math.min(1, cs.length), Math.min(1, rs.length)]);
  expect(unique(cs.slice(1).map((c, i) => c.x - right(cs[i]!)))).toBeLessThanOrEqual(1);
  expect(unique(rs.slice(1).map((r, i) => r.y - bottom(rs[i]!)))).toBeLessThanOrEqual(1);
  const areas = gridAreas(grid, ctx, "W");
  const crossings = cs.flatMap((c) => rs.map((r): Box => ({ x: c.x, y: r.y, w: c.w, h: r.h })));
  for (const key of [...columns, ...rows]) {
    const name = areas.names[key]!;
    expect(contains(layout.nodes[key]!, name)).toBe(true);
    for (const crossing of crossings) expect(overlaps(name, crossing)).toBe(false);
  }
  for (const c of columns) expect(areas.names[c]!.w).toBeGreaterThanOrEqual(measure(c));
  for (const r of rows) expect(areas.names[r]!.w).toBeGreaterThanOrEqual(measure(r));
  for (const b of [...cs, ...rs]) for (const axis of [areas.axes.columns, areas.axes.rows]) expect(overlaps(axis, b)).toBe(false);
}

describe("AC-3 geometry", () => {
  const topLabel = layoutRules(withGuide({ shapes: { frame: { label: { position: "top-left" } } } }, ORTHOGONAL));
  for (const [where, rules] of [["bottom-left", layoutRules(ORTHOGONAL)], ["top-left", topLabel]] as const) {
    it(`1 to 9 columns and rows, smallest, preferred and odd sizes, label ${where}`, () => {
      for (let n = 1; n <= 9; n++) {
        for (let m = 1; m <= 9; m++) {
          const { ctx, columns, rows } = scene(n, m, rules);
          const { min, preferred } = gridSize(ctx, "W");
          for (const size of [min, preferred, { w: preferred.w + 37, h: preferred.h + 53 }]) {
            const layout = start(ctx, { x: -13, y: 7, ...size });
            checkGeometry(layout, ctx, columns, rows);
          }
        }
      }
    });

    it(`the label band stays free, label ${where}`, () => {
      const { ctx } = scene(3, 2, rules);
      const { preferred } = gridSize(ctx, "W");
      const layout = start(ctx, { x: 0, y: 0, ...preferred });
      const band: Box = where === "top-left" ? { x: 0, y: 0, w: preferred.w, h: rules.frame.labelBand } : { x: 0, y: preferred.h - rules.frame.labelBand, w: preferred.w, h: rules.frame.labelBand };
      for (const key of ["c1", "r1", "r2"]) expect(overlaps(layout.nodes[key]!, band)).toBe(false);
    });
  }

  it("an empty direction counts as one bar", () => {
    const { ctx, columns } = scene(2, 0);
    expect(gridSize(ctx, "W").min.h).toBe(gridSize(scene(2, 1).ctx, "W").min.h);
    checkGeometry(start(ctx, { x: 0, y: 0, ...gridSize(ctx, "W").min }), ctx, columns, []);
  });

  it("is wide enough for the longest name, the class names and the owner's label", () => {
    const min = (names: Parameters<typeof scene>[3]) => gridSize(scene(2, 1, undefined, names).ctx, "W").min.w;
    const long = "a long name of a column".padEnd(60, "x");
    expect(min({ column: long })).toBeGreaterThanOrEqual(2 * measure(long));
    expect(min({ columnClass: long })).toBeGreaterThanOrEqual(measure(long));
    const { ctx } = scene(1, 1);
    expect(minFrameBox({ nodes: {}, edges: {} }, { ...ctx, labelWidth: () => 900 }, "W").w).toBeGreaterThanOrEqual(900);
  });

  it("small differences of a font do not change the size", () => {
    const { visible } = scene(2, 2);
    const sizes = [8, 8.2].map((per) => gridSize(frameContext(visible, (text) => text.length * per, layoutRules(ORTHOGONAL)), "W").min);
    expect(sizes[0]).toEqual(sizes[1]);
  });

  it("the centre of a crossing is in both bars", () => {
    expect(crossingCentre({ x: 10, y: 0, w: 20, h: 100 }, { x: 0, y: 40, w: 100, h: 10 })).toEqual([20, 45]);
  });
});

/** A whole layout: the grid in its frame, X beside it, routes between them. */
function fullLayout(s: ReturnType<typeof scene>): Layout {
  const { preferred } = gridSize(s.ctx, "W");
  const nodes: Layout["nodes"] = { W: { x: 100, y: 100, ...preferred }, F: { x: 100, y: 100, w: 10, h: 10 }, X: { x: 1600, y: 1300, w: 100, h: 40 }, C: { x: 1600, y: 0, w: 100, h: 40 }, R: { x: 1600, y: 100, w: 100, h: 40 } };
  const edges = Object.fromEntries(s.visible.edges.map((e) => [e.key, { points: [[0, 0], [1, 0]] as [number, number][] }]));
  const placed: Layout = { nodes, edges, frames: ["F"], grids: { W: [...s.columns, ...s.rows].sort() } };
  const grown = growFrames(placed, s.ctx);
  return moveNodes(grown, ["W", "X", "C", "R"], 10, 10, { rules: s.ctx.rules, frames: s.ctx });
}

const arranged = (layout: Layout, ctx: FrameContext) => JSON.stringify(arrangeBars(layout, ctx, "W").nodes) === JSON.stringify(layout.nodes);

describe("edits of a layout with a grid", () => {
  const s = scene(2, 3);
  const layout = fullLayout(s);
  const move = { rules: s.ctx.rules, frames: s.ctx };
  const offset = (key: string, l: Layout) => [l.nodes[key]!.x - l.nodes["W"]!.x, l.nodes[key]!.y - l.nodes["W"]!.y];

  it("boxKinds tells shapes, frames, grids and bars apart", () => {
    expect(Object.fromEntries(boxKinds(layout))).toEqual({ F: "frame", W: "grid", X: "shape", C: "shape", R: "shape", c1: "bar", c2: "bar", r1: "bar", r2: "bar", r3: "bar" });
  });

  it("AC-10 a bar that is moved stands for its grid", () => {
    const byBar = moveNodes(layout, ["r2"], 30, -20, move);
    expect(byBar).toEqual(moveNodes(layout, ["W"], 30, -20, move));
    expect(byBar.nodes["W"]).toMatchObject({ x: layout.nodes["W"]!.x + 30, y: layout.nodes["W"]!.y - 20 });
    for (const bar of [...s.columns, ...s.rows]) expect(offset(bar, byBar)).toEqual(offset(bar, layout));
    expect(moveNodes(layout, ["r2", "c1", "W"], 30, -20, move)).toEqual(byBar);
  });

  it("AC-10 resize stops at the smallest size, from every handle, and spreads the bars evenly", () => {
    const { min } = gridSize(s.ctx, "W");
    for (const handle of ["n", "ne", "e", "se", "s", "sw", "w", "nw"] as FrameHandle[]) {
      const [x, y] = [handle.includes("w") ? 1 : handle.includes("e") ? -1 : 0, handle.includes("n") ? 1 : handle.includes("s") ? -1 : 0];
      const small = resizeFrame(layout, s.ctx, { key: "W", handle, dx: x * 5000, dy: y * 5000 });
      if (x) expect(small.nodes["W"]!.w).toBe(min.w);
      if (y) expect(small.nodes["W"]!.h).toBe(min.h);
      const before = layout.nodes["W"]!;
      if (x === 1) expect(right(small.nodes["W"]!)).toBe(right(before));
      if (y === 1) expect(bottom(small.nodes["W"]!)).toBe(bottom(before));
      checkGeometry(small, s.ctx, s.columns, s.rows);
      checkGeometry(resizeFrame(layout, s.ctx, { key: "W", handle, dx: -x * 173, dy: -y * 91 }), s.ctx, s.columns, s.rows);
    }
  });

  it("growing: the bars are spread again; the grid grows only if they would be too small", () => {
    const more = scene(3, 3);
    const roomy: Layout = { ...layout, nodes: { ...layout.nodes, W: { ...layout.nodes["W"]!, w: 900, h: 700 } } };
    expect(growFrames(roomy, more.ctx).nodes["W"]).toEqual(roomy.nodes["W"]);
    checkGeometry(growFrames(roomy, more.ctx), more.ctx, more.columns, more.rows);
    const tight: Layout = { ...layout, nodes: { ...layout.nodes, W: { ...layout.nodes["W"]!, ...gridSize(s.ctx, "W").min } } };
    const many = scene(9, 9);
    const grown = growFrames(tight, many.ctx);
    expect(grown.nodes["W"]).toEqual({ ...tight.nodes["W"]!, ...gridSize(many.ctx, "W").min });
    checkGeometry(grown, many.ctx, many.columns, many.rows);
    expect(grown.nodes["X"]).toEqual(layout.nodes["X"]); // a grid may grow over another shape, which stays
  });

  it("every edit keeps `grids`, the arrangement and valid routes", () => {
    const next = rng(21);
    const nodeKeys = Object.keys(layout.nodes);
    const edgeKeys = Object.keys(layout.edges);
    const pick = (keys: string[]) => keys[randomInt(next, 0, keys.length - 1)]!;
    const handles: FrameHandle[] = ["n", "ne", "e", "se", "s", "sw", "w", "nw"];
    let l = layout;
    for (let i = 0; i < 400; i++) {
      const [dx, dy] = [randomInt(next, -80, 80), randomInt(next, -80, 80)];
      const edits: (() => Layout)[] = [
        () => moveNodes(l, [pick(nodeKeys), pick(nodeKeys)], dx, dy, move),
        () => resizeFrame(l, s.ctx, { key: pick(["W", "F"]), handle: handles[randomInt(next, 0, 7)]!, dx, dy }),
        () => moveLabel(l, pick(edgeKeys), dx, dy),
        () => moveSegment(l, pick(edgeKeys), randomInt(next, 0, 2), dx, s.ctx.rules),
      ];
      l = edits[randomInt(next, 0, 3)]!();
      expect(l.grids).toEqual(layout.grids);
      expect(arranged(l, s.ctx)).toBe(true);
      expect(contains(l.nodes["F"]!, l.nodes["W"]!)).toBe(true);
      expect(invalidRoutes(l)).toEqual([]);
    }
    expect(frameOf(s.ctx.tree, "W")!.grid!.columns).toEqual(["c1", "c2"]);
  });
});
