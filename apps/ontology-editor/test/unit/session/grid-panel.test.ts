// Spec 0021 FR-1, FR-5, FR-6, FR-9, FR-11 - FR-13: what the panel says about a grid, its bars and its dots.
import { describe, expect, it } from "vitest";
import { convertGridToShape, convertToFrame, crossingPanel, gridPanel, moveBar, reloadSession, select, setClassShapes, setGridClass, setMember, type SessionState } from "../../../src/session/index.ts";
import { C, c1, c2, G, gridTtl, individual, R, r1, r2, r3, rule, VIA, W } from "../../support/grids.ts";
import { options, visit } from "./frame-helpers.ts";
import { makeGrid, openGrid } from "./grid-helpers.ts";

const panelOf = (s: SessionState, ...keys: string[]) => gridPanel(select(s, { kind: "nodes", keys }));
const FACTS = `${VIA}:r1 :via :c1 .\n:c1 :hosts :r1 .\n`;
const P = `${G}P`;
const IN_P = `${VIA}${individual("P")}:P :hosts :W , :c1 .\n`;
const cls = (name: string, level = 1) => `:${name} a owl:Class ; rdfs:label "${name}" ; :level ${level} .\n`;

describe("a shape that is no grid (FR-1)", () => {
  it("AC-1 preselection, ties and the owner's own class", async () => {
    const s = await openGrid(1);
    expect(panelOf(s, W)).toEqual({
      key: W,
      isGrid: false,
      convert: { enabled: true },
      classes: [{ key: R, label: "R", parts: 3 }, { key: C, label: "C", parts: 2 }],
      columns: R,
      rows: C,
      edit: { enabled: true },
      bars: { columns: [], rows: [] },
      hiddenLinks: [],
      crossings: [],
      notes: [],
    });
    const tie = panelOf(await openGrid(1, `${cls("B")}${individual("b1", "B")}${individual("b2", "B")}:W :consistsOf :b1 , :b2 .\n`), W)!;
    expect([tie.classes.map((c) => c.label), tie.columns, tie.rows]).toEqual([["R", "B", "C"], R, `${G}B`]);
    expect(panelOf(s, C)).toMatchObject({ classes: [], convert: { enabled: false } });
  });

  it("AC-1 one class, or none: the reason", async () => {
    const one = await openGrid(1, `${individual("V")}${individual("c9", "C")}${individual("N")}:V :consistsOf :c9 .\n`);
    expect(panelOf(one, `${G}V`)!.convert).toEqual({ enabled: false, reason: "A grid needs parts of two classes; V has parts of C only." });
    expect(panelOf(one, `${G}N`)!.convert).toEqual({ enabled: false, reason: "A grid needs parts of two classes; N has none." });
  });

  it("only for exactly one visible shape", async () => {
    const s = await openGrid(1);
    expect(panelOf(s, W, c1)).toBeUndefined();
    expect(gridPanel(select(s, undefined))).toBeUndefined();
    expect(panelOf(s, `${G}consistsOf`)).toBeUndefined();
  });

  it("AC-12 a frame or a bar can't become a grid", async () => {
    const frame = convertToFrame(await openGrid(1), W, options);
    expect(panelOf(frame, W)).toMatchObject({ isGrid: false, convert: { enabled: false, reason: "W is a frame." } });
    const grid = makeGrid(await openGrid(1));
    expect(panelOf(grid, c1)!.convert).toEqual({ enabled: false, reason: "A column of the grid W." });
    expect(panelOf(grid, r2)!.convert).toEqual({ enabled: false, reason: "A row of the grid W." });
  });
});

describe("a grid", () => {
  it("lists the bars in order, with what can be moved (FR-9)", async () => {
    const s = moveBar(makeGrid(await openGrid(1)), { owner: W, bar: r3, by: -1 }, options);
    const panel = panelOf(s, W)!;
    expect(panel).toMatchObject({ isGrid: true, convert: { enabled: true }, edit: { enabled: true }, columns: C, rows: R });
    expect(panel.bars).toEqual({
      columns: [{ key: c1, label: "c1", earlier: false, later: true }, { key: c2, label: "c2", earlier: true, later: false }],
      rows: [{ key: r1, label: "r1", earlier: false, later: true }, { key: r3, label: "r3", earlier: true, later: true }, { key: r2, label: "r2", earlier: true, later: false }],
    });
  });

  it("AC-6 hidden links in words", async () => {
    expect(panelOf(makeGrid(await openGrid(1)), W)!.hiddenLinks).toEqual(["c1", "c2", "r1", "r2", "r3"].map((k) => `consists of → ${k}`));
    const more = makeGrid(await openGrid(1, `${VIA}${individual("X")}:r1 :via :W .\n:W :via :X .\n`));
    expect(panelOf(more, W)!.hiddenLinks.sort()).toEqual([...["c1", "c2", "r1", "r2", "r3"].map((k) => `consists of → ${k}`), "← via r1"].sort());
  });

  it("AC-5 its dots, so they can be reached with the keyboard", async () => {
    expect(panelOf(makeGrid(await openGrid(1, FACTS)), W)!.crossings).toEqual([{ column: c1, row: r1, label: "r1 × c1" }]);
  });

  it("AC-11 names the defining level", async () => {
    const s = await visit(makeGrid(await openGrid(2)), 3);
    const here = { enabled: false, reason: "Defined at level 2 (basic)." };
    expect(panelOf(s, W)).toMatchObject({ isGrid: true, convert: here, edit: here });
    expect([...panelOf(s, W)!.bars.columns, ...panelOf(s, W)!.bars.rows].some((b) => b.earlier || b.later)).toBe(false);
    expect(panelOf(await visit(s, 2), W)).toMatchObject({ convert: { enabled: true }, edit: { enabled: true } });
  });

  it("offers a class of the grid that has no parts left (AC-16)", async () => {
    const empty = gridTtl().replace(" , :r1 , :r2 , :r3", "").replace(/:r\d a .*\n/g, "");
    const s = await reloadSession(makeGrid(await openGrid(1)), empty, options);
    expect(panelOf(s, W)).toMatchObject({ classes: [{ key: C, label: "C", parts: 2 }, { key: R, label: "R", parts: 0 }], rows: R });
  });

  it("AC-12 names the parts that are not in the grid, with the reason", async () => {
    let s = setMember(convertToFrame(await openGrid(1, IN_P), P, options), { frame: P, member: c1, inside: true }, options);
    s = makeGrid(convertToFrame(s, r2, options));
    expect(panelOf(s, W)!.notes).toEqual(["c1 is not in the grid: it is in the frame P.", "r2 is not in the grid: it is a frame."]);
    const two = makeGrid(makeGrid(await openGrid(1, `${individual("V")}:V :consistsOf :c1 , :r1 .\n`)), `${G}V`);
    expect(panelOf(two, `${G}V`)!.notes).toEqual(["c1 is not in the grid: it is in the grid W.", "r1 is not in the grid: it is in the grid W."]);
  });

  it("AC-13 note", async () => {
    const s = makeGrid(await openGrid(1, `${individual("x", "C , :R")}:W :consistsOf :x .\n`));
    expect(panelOf(s, W)!.notes).toEqual(["x is a C and an R; it is drawn as a column."]);
  });

  it("after converting back it is a plain shape again", async () => {
    expect(panelOf(convertGridToShape(makeGrid(await openGrid(1)), W, options), W)).toMatchObject({ isGrid: false, convert: { enabled: true } });
  });
});

describe("a dot (FR-5)", () => {
  const dot = { kind: "crossing" as const, grid: W, column: c1, row: r1 };

  it("AC-5 links of a dot", async () => {
    const s = select(makeGrid(await openGrid(1, FACTS)), dot);
    const panel = crossingPanel(s)!;
    expect(panel).toMatchObject({ dot: { grid: W, column: c1, row: r1 }, title: "r1 × c1", gridLabel: "W" });
    expect(panel.links.map((l) => [l.label, l.chosen]).sort()).toEqual([["c1 hosts → r1", false], ["r1 via → c1", false]]);
    const chosen = crossingPanel(select(s, { ...dot, link: panel.links[1]!.key }))!;
    expect(chosen.links.map((l) => l.chosen)).toEqual([false, true]);
  });

  it("nothing for another selection", async () => {
    const s = makeGrid(await openGrid(1, FACTS));
    expect(crossingPanel(select(s, { kind: "nodes", keys: [W] }))).toBeUndefined();
    expect(gridPanel(select(s, dot))).toBeUndefined();
  });
});

describe("class shapes (spec 0022)", () => {
  const F = `${G}F`;
  const IN_F = `${VIA}${individual("F")}:F :hosts :C , :W .\n`;
  const putIn = (s: SessionState) => setMember(convertToFrame(s, F, options), { frame: F, member: C, inside: true }, options);
  const shapesOf = (s: SessionState, key = W) => panelOf(s, key)!.classShapes;
  const off = (s: SessionState) => setClassShapes(s, { owner: W, on: false }, options);

  it("AC-3 the switch says what the grid shows; a shape that is no grid has none", async () => {
    const s = makeGrid(await openGrid(1));
    expect([shapesOf(s), shapesOf(off(s))]).toEqual([{ on: true, enabled: true }, { on: false, enabled: true }]);
    expect(shapesOf(s, c1)).toBeUndefined();
  });

  it("AC-5 reason", async () => {
    const no = (reason: string) => ({ on: false, enabled: false, reason });
    expect(shapesOf(makeGrid(putIn(await openGrid(1, IN_F))))).toEqual(no("C is in the frame F at level 1 (core)."));
    expect(shapesOf(makeGrid(await visit(putIn(await openGrid(3, IN_F)), 1)))).toEqual(no("C is in the frame F at level 3 (detailed)."));
    expect(shapesOf(makeGrid(convertToFrame(await openGrid(1, IN_F), C, options)))).toEqual(no("C is a frame at level 1 (core)."));
    const two = `${individual("V")}${individual("c9", "C")}${individual("r9", "R")}:V :consistsOf :c9 , :r9 .\n`;
    expect(shapesOf(makeGrid(makeGrid(await openGrid(1, two)), `${G}V`), `${G}V`)).toEqual(no("C is a heading of the grid W at level 1 (core)."));
  });

  it("no longer in use: the choice is on offer", async () => {
    const freed = setMember(makeGrid(putIn(await openGrid(1, IN_F))), { frame: F, member: C, inside: false }, options);
    expect(shapesOf(freed)).toEqual({ on: false, enabled: true });
  });

  it("AC-10 names the defining level", async () => {
    const s = await visit(makeGrid(await openGrid(2)), 3);
    expect(shapesOf(s)).toEqual({ on: true, enabled: false, reason: "Defined at level 2 (basic)." });
  });

  it("AC-6 names the grid; AC-6 after grey text", async () => {
    const more = `${cls("D")}${individual("d", "D")}${VIA}${rule("C", "hosts", "r1", "value")}${rule("C", "hosts", "d", "value")}`;
    const made = makeGrid(await openGrid(2, more));
    for (const level of [2, 3, 4] as const) expect(panelOf(await visit(made, level), C)!.convert).toEqual({ enabled: false, reason: "A heading of the grid W." });
    expect(panelOf(off(made), C)!.convert).toEqual({ enabled: true });
  });

  it("AC-7 hidden links in words", async () => {
    const s = makeGrid(await openGrid(1, `${VIA}${rule("C", "hosts", "W", "value")}`));
    const bars = ["c1", "c2", "r1", "r2", "r3"].map((k) => `consists of → ${k}`);
    expect(panelOf(s, W)!.hiddenLinks).toEqual([...bars, "← hosts value C"]);
    expect(panelOf(off(s), W)!.hiddenLinks).toEqual(bars);
    expect(panelOf(setGridClass(s, { owner: W, axis: "columns", class: R }, options), W)!.hiddenLinks).toContain("← hosts value C");
  });
});
