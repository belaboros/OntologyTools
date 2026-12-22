// Spec 0021 FR-8, FR-11, FR-15, FR-16: a level with a grid is built from its file and a changed ontology.
import { describe, expect, it } from "vitest";
import { levelLayout, readDocument, readFrames, serializeLayout, type LevelFiles } from "../../../src/codec/index.ts";
import { arrangeBars, frameContext, gridSize, layoutRules } from "../../../src/layout/index.ts";
import { boxKinds, visibleGraph, type DiagramGraph, type Layout, type Level } from "../../../src/model/index.ts";
import { C, c1, c2, choiceOf, G, gridOf, gridTtl, individual, R, r1, r2, r3, VIA, W, withShapes } from "../../support/grids.ts";
import { measureText, VARIANT_B } from "../../support/guide.ts";
import { isValidRoute } from "../../support/edits.ts";

const options = { guide: VARIANT_B, measure: measureText };
const X = `${G}X`;
const OUT = `${VIA}${individual("X")}:r1 :via :X . :X :hosts :W .\n`;

function graphOf(text: string): DiagramGraph {
  const doc = readDocument(text);
  if ("parseError" in doc) throw new Error(doc.parseError.message);
  return doc.graph;
}

const contextAt = (graph: DiagramGraph, files: LevelFiles, level: Level) => frameContext(visibleGraph(graph, level, readFrames(graph, files).choices), measureText, layoutRules(VARIANT_B));

/** A file of the grid at (100, 100), larger than needed; the other shapes are placed when it is opened. */
async function gridFile(text: string, level: Level = 1, choices = gridOf(level)): Promise<string> {
  const bare: Layout = { nodes: { [W]: { x: 100, y: 100, w: 700, h: 500 } }, edges: {}, grids: { [W]: [c1, c2, r1, r2, r3] } };
  const first = await levelLayout(graphOf(text), level, { [level]: serializeLayout(bare, choices[level]) }, options);
  return serializeLayout(first.layout, choices[level]);
}

const open = (text: string, files: LevelFiles, level: Level = 1) => levelLayout(graphOf(text), level, files, options);

function expectArranged(text: string, files: LevelFiles, layout: Layout, level: Level = 1) {
  const graph = graphOf(text);
  expect(arrangeBars(layout, contextAt(graph, files, level), W)).toBe(layout);
  for (const e of visibleGraph(graph, level, readFrames(graph, files).choices).edges) {
    expect(isValidRoute(layout.edges[e.key]!.points, layout.nodes[e.source]!, layout.nodes[e.target]!), e.key).toBe(true);
  }
}

describe("opening a level with a grid", () => {
  it("an unchanged file gives the same bytes and reports nothing; the bars are arranged", async () => {
    const text = gridTtl(OUT);
    const file = await gridFile(text);
    const { layout, report, origin } = await open(text, { 1: file });
    expect([report, origin]).toEqual([{ added: 0, removed: 0 }, "file"]);
    expect(serializeLayout(layout, gridOf(1)[1])).toBe(file);
    expect(layout.nodes[W]).toEqual({ x: 100, y: 100, w: 700, h: 500 });
    expectArranged(text, { 1: file }, layout);
  });

  it("a route of a bar that still fits is kept as saved, also in another lane", async () => {
    const text = gridTtl(OUT);
    const { layout } = await open(text, { 1: await gridFile(text) });
    const key = Object.keys(layout.edges).find((k) => k.includes(`${r1} `) && k.endsWith(X))!;
    const [bar, x] = [layout.nodes[r1]!, layout.nodes[X]!];
    const points = x.x > bar.x + bar.w ? [[bar.x + bar.w, bar.y + 3], [x.x, x.y + 1]] : [[bar.x + 3, x.y > bar.y ? bar.y + bar.h : bar.y], [x.x + 1, x.y > bar.y ? x.y : x.y + x.h]];
    const moved: Layout = { ...layout, edges: { ...layout.edges, [key]: { ...layout.edges[key]!, points: points as [number, number][] } } };
    const again = await open(text, { 1: serializeLayout(moved, gridOf(1)[1]) });
    expect(again.layout.edges[key]).toEqual(moved.edges[key]);
  });

  it("AC-8 the same when the file opens: a part added, a part removed", async () => {
    const file = await gridFile(gridTtl());
    const added = gridTtl(`${individual("r4", "R")}:W :consistsOf :r4 .\n`);
    const more = await open(added, { 1: file });
    expect(more.report).toEqual({ added: 1, removed: 0 });
    expect(more.layout.grids).toEqual({ [W]: [c1, c2, r1, r2, r3, `${G}r4`] });
    expectArranged(added, { 1: file }, more.layout);
    const removed = gridTtl().replace(":r1 , :r2 , :r3", ":r1 , :r3").replace(/:r2 a .*\n/, "");
    const less = await open(removed, { 1: file });
    expect(less.report).toEqual({ added: 0, removed: 1 });
    expect(less.layout.grids).toEqual({ [W]: [c1, c2, r1, r3] });
    expect(less.layout.nodes[W]).toEqual(more.layout.nodes[W]);
  });

  it("the grid grows if its parts need it, over another shape if it must", async () => {
    const many = gridTtl(Array.from({ length: 12 }, (_, i) => `${individual(`c9${i}`, "C")}:W :consistsOf :c9${i} .\n`).join(""));
    const file = await gridFile(gridTtl());
    const before = await open(gridTtl(), { 1: file });
    const { layout } = await open(many, { 1: file });
    expect(layout.nodes[W]!.w).toBe(gridSize(contextAt(graphOf(many), { 1: file }, 1), W).min.w);
    expect(layout.nodes[C]).toEqual(before.layout.nodes[C]);
    expectArranged(many, { 1: file }, layout);
  });

  it("AC-16 a class removed: the grid is gone, its bars are plain shapes near it, and it is reported", async () => {
    const file = await gridFile(gridTtl());
    const text = gridTtl().replace(/:R a owl:Class.*\n/, "").replace(/, :R ;/g, ";");
    const { layout, report } = await open(text, { 1: file });
    expect([...boxKinds(layout).values()].every((kind) => kind === "shape")).toBe(true);
    expect(report.removed).toBeGreaterThan(0);
    for (const key of [c1, c2, r1, r2, r3]) {
      const b = layout.nodes[key]!;
      expect(b.h).toBe(VARIANT_B.shapes.individual.size.height);
      expect(Math.hypot(b.x - 450, b.y - 350)).toBeLessThan(900);
    }
  });
});

describe("levels", () => {
  it("a level without a file derives the grid from another level's file", async () => {
    const text = gridTtl();
    const files = { 2: await gridFile(text, 2) };
    const { layout, origin } = await open(text, files, 3);
    expect([origin, layout.nodes[W], layout.grids]).toEqual(["derived", { x: 100, y: 100, w: 700, h: 500 }, { [W]: [c1, c2, r1, r2, r3] }]);
    expect((await open(text, files, 1)).layout.grids).toBeUndefined();
  });

  it("a corrupt, unknown or deleted file of the defining level: no grid at the more detailed one", async () => {
    const text = gridTtl();
    const own = JSON.parse(await gridFile(text, 2)) as { grids: Record<string, Record<string, unknown>>; version: number };
    const { columns: _c, rows: _r, ...inherited } = own.grids[W]!;
    const level3 = JSON.stringify({ ...own, grids: { [W]: inherited } });
    for (const level2 of ["{ nope", JSON.stringify({ ...own, version: 7 }), undefined]) {
      const files: LevelFiles = level2 === undefined ? { 3: level3 } : { 2: level2, 3: level3 };
      expect(readFrames(graphOf(text), files).choices).toEqual({});
      expect((await open(text, files, 3)).layout.grids).toBeUndefined();
    }
    expect((await open(text, { 2: JSON.stringify(own), 3: level3 }, 3)).layout.grids).toEqual({ [W]: [c1, c2, r1, r2, r3] });
  });

  it("the same shape as a frame and a grid: the frame is kept and the grid dropped", async () => {
    const text = gridTtl();
    const own = { x: 0, y: 0, w: 500, h: 400 };
    const file = JSON.stringify({ format: "ontology-diagram-editor/layout", version: 4, nodes: {}, edges: {}, frames: { [W]: { ...own, made: true } }, grids: { [W]: { ...own, bars: [c1], ...choiceOf(C, R) } } });
    const settled = readFrames(graphOf(text), { 1: file });
    expect(settled.choices).toEqual({ 1: { made: [W], members: {} } });
    expect(settled.dropped).toMatchObject([{ owner: W, reason: "conflict" }]);
    const { layout } = await open(text, { 1: file });
    expect([layout.frames, layout.grids, layout.nodes[W]]).toEqual([[W], undefined, own]);
  });
});

describe("class shapes (spec 0022 FR-4, FR-12)", () => {
  const shapes = withShapes(gridOf(1));
  const all = [C, R, c1, c2, r1, r2, r3];

  /** A file of the grid with class shapes at (100, 100); X is placed when it is opened. */
  async function shapesFile(text: string): Promise<string> {
    const bare: Layout = { nodes: { [W]: { x: 100, y: 100, w: 700, h: 500 } }, edges: {}, grids: { [W]: all } };
    const first = await levelLayout(graphOf(text), 1, { 1: serializeLayout(bare, shapes[1]) }, options);
    return serializeLayout(first.layout, shapes[1]);
  }

  it("AC-12 an unchanged file gives the same bytes and reports nothing; the headings are arranged", async () => {
    const text = gridTtl(OUT);
    const file = await shapesFile(text);
    const { layout, report } = await open(text, { 1: file });
    expect(report).toEqual({ added: 0, removed: 0 });
    expect(serializeLayout(layout, shapes[1])).toBe(file);
    expect([layout.grids, layout.nodes[W]]).toEqual([{ [W]: all }, { x: 100, y: 100, w: 700, h: 500 }]);
    expect(Object.keys((JSON.parse(file) as { nodes: object }).nodes)).toEqual([X]);
    expectArranged(text, { 1: file }, layout);
  });

  it("a more detailed level without a file derives the headings; a v4 file keeps its boxes and grey text", async () => {
    const text = gridTtl(OUT);
    expect((await open(text, { 1: await shapesFile(text) }, 3)).layout.grids).toEqual({ [W]: all });
    const current = JSON.parse(await gridFile(text)) as { nodes: Record<string, object>; version: number };
    const { layout, report } = await open(text, { 1: JSON.stringify({ ...current, version: 4 }) });
    expect(report).toEqual({ added: 0, removed: 0 });
    expect(JSON.parse(serializeLayout(layout, gridOf(1)[1]))).toEqual(current);
    expect([C, R].map((key) => boxKinds(layout).get(key))).toEqual(["shape", "shape"]);
  });

  it("the other class is a plain shape near the grid when one disappears", async () => {
    const text = gridTtl().replace(/:R a owl:Class.*\n/, "").replace(/, :R ;/g, ";");
    const { layout } = await open(text, { 1: await shapesFile(gridTtl()) });
    expect([layout.grids, boxKinds(layout).get(C), layout.nodes[C]!.h]).toEqual([undefined, "shape", VARIANT_B.shapes.class.size.height]);
  });
});
