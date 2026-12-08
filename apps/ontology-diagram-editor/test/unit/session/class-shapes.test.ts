// Spec 0022 FR-3 - FR-6, FR-9, FR-10, FR-13: the class shapes of a grid in the session.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { boxKinds, frameOf, type Box } from "../../../src/model/index.ts";
import { applyEdit, convertGridToShape, convertToFrame, convertToGrid, convertToShape, currentLayout, layoutText, openSession, select, setClassShapes, setGridClass, setMember, showLevel, undo, unsavedLevels, visibleAt, type Level, type LevelFiles, type SessionState } from "../../../src/session/index.ts";
import { C, c1, G, gridTtl, individual, R, r1, rule, VIA, W } from "../../support/grids.ts";
import { budget } from "../../support/perf-budget.ts";
import { options, visit } from "./frame-helpers.ts";
import { bars, box, makeGrid, openGrid } from "./grid-helpers.ts";

const [F, V, D] = ["F", "V", "D"].map((k) => G + k) as [string, string, string];
/** F has links to both classes and to W. */
const IN_F = `${VIA}${individual("F")}:F :hosts :C , :R , :W .\n`;
const WITH_D = `:D a owl:Class ; rdfs:label "D" ; :level 1 .\n${individual("d", "D")}:W :consistsOf :d .\n`;
const WITH_V = `${individual("V")}${individual("c9", "C")}${individual("d9", "D")}:V :consistsOf :c9 , :d9 .\n`;

const LEVELS: readonly Level[] = [1, 2, 3, 4];
/** Per level: whether the grid has class shapes; undefined where there is no grid. */
const shapes = (s: SessionState, owner = W) => LEVELS.map((level) => { const grid = frameOf(visibleAt(s, level).frames, owner)?.grid; return grid && grid.classShapes === true; });
const conflicts = (s: SessionState) => s.banners.filter((b) => b.kind === "frame-conflict").map((b) => b.message);
const turn = (s: SessionState, on: boolean, owner = W) => setClassShapes(s, { owner, on }, options);
const putIn = (s: SessionState, member: string) => setMember(convertToFrame(s, F, options), { frame: F, member, inside: true }, options);

const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/** The shape is plain and overlaps no other shape that is not in the grid. */
function expectFree(s: SessionState, key: string) {
  const layout = currentLayout(s);
  const kinds = boxKinds(layout);
  expect(kinds.get(key)).toBe("shape");
  for (const [other, b] of Object.entries(layout.nodes)) if (other !== key) expect(overlaps(box(s, key), b), `${key} ${other}`).toBe(false);
}

describe("switching (FR-3)", () => {
  it("AC-3 off and on in a crowded layout", async () => {
    const names = Array.from({ length: 16 }, (_, i) => `n${i}`);
    const made = makeGrid(await openGrid(1, names.map((n) => individual(n)).join("")));
    const w = box(made, W);
    const on = applyEdit(made, (l) => ({
      ...l,
      nodes: { ...l.nodes, ...Object.fromEntries(names.map((n, i) => [G + n, { ...box(made, G + n), x: w.x - 340 + (i % 4) * 190, y: i < 8 ? w.y - 130 - Math.floor(i / 4) * 80 : w.y + w.h + 80 + Math.floor(i / 4) * 80 }])) },
    }));
    const off = turn(on, false);
    expect(shapes(off)).toEqual([false, false, false, false]);
    for (const key of [C, R]) expectFree(off, key);
    expect(box(off, W)).toMatchObject({ x: w.x, y: w.y });
    for (const n of names) expect(box(off, G + n)).toEqual(box(on, G + n));
    const again = turn(off, true);
    expect([box(again, W), box(again, C), box(again, R)]).toEqual([box(on, W), box(on, C), box(on, R)]);
    for (const n of names) expect(box(again, G + n)).toEqual(box(on, G + n));
  });

  it("changes nothing if it is as asked, or no grid of this level", async () => {
    const s = makeGrid(await openGrid(1));
    expect([turn(s, true), turn(s, false, C)]).toEqual([s, s]);
    const off = turn(s, false);
    expect(turn(off, false)).toBe(off);
  });

  it("with the grid in a frame", async () => {
    const s = makeGrid(putIn(await openGrid(1, IN_F), W));
    const off = turn(s, false);
    for (const key of [C, R]) expectFree(off, key);
    const on = turn(off, true);
    expect(visibleAt(on).frames.parent.get(W)).toBe(F);
    expect(visibleAt(on).frames.parent.get(C)).toBe(W);
  });

  it("a selected heading stays selected; a selected arrow that gets hidden does not", async () => {
    const s = makeGrid(await openGrid(1, `${VIA}${rule("C", "hosts", "W", "value")}`));
    const off = turn(select(s, { kind: "nodes", keys: [C] }), false);
    expect(off.selection).toEqual({ kind: "nodes", keys: [C] });
    const edge = visibleAt(off).edges.find((e) => e.source === C)!.key;
    expect(turn(select(off, { kind: "edge", key: edge }), true).selection).toBeUndefined();
  });

  it("switch at level 1 of acme-v5 with four levels within budget(200)", async () => {
    const acme = readFileSync(new URL("../../fixtures/acme-v5.owl.ttl", import.meta.url), "utf8");
    const N = "http://analytical.platform.acme.org#";
    const parts = ["K1", "K2"].map((k) => `:${k} a owl:Class ; :level 1 .\n${[1, 2, 3, 4].map((n) => `:${k}_${n} a owl:NamedIndividual , :${k} ; :level 1 .\n:Whole :hasPart :${k}_${n} .\n`).join("")}`);
    let s = await openSession({ path: "x", text: `${acme}\n:Whole a owl:NamedIndividual ; :level 1 .\n:hasPart a owl:ObjectProperty ; :level 1 .\n${parts.join("")}` }, options);
    for (const level of [2, 3, 4, 1] as const) s = await showLevel(s, level, options);
    s = convertToGrid(s, { owner: `${N}Whole`, columns: `${N}K1`, rows: `${N}K2` }, options);
    for (const on of [false, true]) {
      const start = performance.now();
      s = turn(s, on, `${N}Whole`);
      expect(performance.now() - start).toBeLessThan(budget(200));
      expect(shapes(s, `${N}Whole`)).toEqual([on, on, on, on]);
    }
  });
});

describe("the first look (FR-4)", () => {
  it("AC-4 a new grid", async () => {
    const s = makeGrid(await openGrid(1));
    expect(shapes(s)).toEqual([true, true, true, true]);
    expect(conflicts(s)).toEqual([]);
    expect(boxKinds(currentLayout(s)).get(C)).toBe("bar");
  });

  it("AC-4 a v4 file opens as stored, nothing unsaved", async () => {
    const grey = turn(makeGrid(await openGrid(1)), false);
    const files: LevelFiles = {};
    for (const level of LEVELS) files[level] = layoutText(await visit(grey, level), level).replace('"version": 5', '"version": 4');
    expect(files[1]).toContain('"version": 4');
    const s = await visit(await openSession({ path: "x", text: gridTtl(), files }, options), 2, 3, 4, 1);
    expect(shapes(s)).toEqual([false, false, false, false]);
    expect(s.levels[1]!.layout).toEqual(grey.levels[1]!.layout);
    expect([unsavedLevels(s), s.banners]).toEqual([[], []]);
  });
});

describe("a class in use (FR-5)", () => {
  const because = (why: string, level = "Level 1 (core)", grid = "W") => [`${level}: the grid ${grid} shows grey text, because ${why}`];

  it("AC-5 new grid", async () => {
    const member = makeGrid(putIn(await openGrid(1, IN_F), C));
    expect([shapes(member)[0], conflicts(member)]).toEqual([false, because("C is in the frame F at level 1 (core)")]);
    expect([boxKinds(currentLayout(member)).get(R), visibleAt(member).frames.parent.get(C)]).toEqual(["shape", F]);
    const frame = makeGrid(convertToFrame(await openGrid(1, IN_F), C, options));
    expect([shapes(frame)[0], conflicts(frame)]).toEqual([false, because("C is a frame at level 1 (core)")]);
    expect(turn(frame, true)).toBe(frame);
  });

  it("AC-5 a heading of another grid, also of a more detailed one", async () => {
    for (const level of [1, 3] as const) {
      const first = makeGrid(await openGrid(level, WITH_D + WITH_V));
      const s = convertToGrid(await visit(first, 1), { owner: V, columns: C, rows: D }, options);
      expect([shapes(s)[3], shapes(s, V)]).toEqual([true, [false, false, false, false]]);
      expect(conflicts(s)).toEqual(because(`C is a heading of the grid W at level ${level === 1 ? "1 (core)" : "3 (detailed)"}`, undefined, "V"));
    }
  });

  it("AC-5 a column of another grid", async () => {
    // T is the type of t1, and itself a D and a part of V.
    const more = `${WITH_D}${individual("T", "D")}${individual("t1", "T")}:W :consistsOf :t1 .\n${individual("V")}${individual("c9", "C")}:V :consistsOf :T , :c9 .\n`;
    const first = convertToGrid(await openGrid(1, more), { owner: V, columns: D, rows: C }, options);
    const s = convertToGrid(first, { owner: W, columns: `${G}T`, rows: R }, options);
    expect(conflicts(s)).toEqual(because("T is a column of the grid V at level 1 (core)"));
  });

  it("AC-5 changed class", async () => {
    const start = makeGrid(putIn(await openGrid(1, `${IN_F}${WITH_D}:F :hosts :D .\n`), D));
    expect(shapes(start)[0]).toBe(true);
    const s = setGridClass(start, { owner: W, axis: "columns", class: D }, options);
    expect([shapes(s)[0], bars(s)![0], conflicts(s)]).toEqual([false, ["d"], because("D is in the frame F at level 1 (core)")]);
    for (const key of [C, R]) expectFree(s, key);
    const back = setGridClass(s, { owner: W, axis: "columns", class: C }, options);
    expect([shapes(back)[0], conflicts(back)]).toEqual([false, []]);
    expect(shapes(turn(back, true))[0]).toBe(true);
  });

  it("AC-5 frame at level 3", async () => {
    const s = makeGrid(await visit(putIn(await openGrid(3, IN_F), C), 1));
    expect(shapes(s)).toEqual([false, false, false, false]);
    expect(conflicts(s)).toEqual(because("C is in the frame F at level 3 (detailed)"));
    expect(visibleAt(s, 3).frames.parent.get(C)).toBe(F);
    expect(turn(s, true)).toBe(s);
  });

  it("a frame that the new grid ends does not count", async () => {
    const more = `${VIA}${rule("C", "hosts", "W", "value")}`;
    const framed = setMember(convertToFrame(await openGrid(3, more), W, options), { frame: W, member: C, inside: true }, options);
    expect(visibleAt(framed).frames.parent.get(C)).toBe(W);
    expect(shapes(makeGrid(await visit(framed, 1)))).toEqual([true, true, true, true]);
  });

  it("no longer in use: the grid stays grey, and can be switched", async () => {
    const grey = makeGrid(putIn(await openGrid(1, IN_F), C));
    const freed = setMember(grey, { frame: F, member: C, inside: false }, options);
    expect([shapes(freed)[0], conflicts(freed)]).toEqual([false, []]);
    expect(shapes(turn(freed, true))[0]).toBe(true);
  });
});

describe("a heading is taken (FR-6)", () => {
  const more = `${IN_F}${rule("C", "hosts", "r1", "value")}${WITH_D}${rule("C", "hosts", "d", "value")}`;

  it("AC-6 refused at levels 2, 3 and 4", async () => {
    const made = convertToFrame(makeGrid(await openGrid(2, more)), F, options);
    for (const level of [2, 3, 4] as const) {
      const s = await visit(made, level);
      expect(convertToFrame(s, C, options), String(level)).toBe(s);
      expect(convertToGrid(s, { owner: C, columns: R, rows: D }, options)).toBe(s);
      expect(setMember(s, { frame: F, member: C, inside: true }, options)).toBe(s);
    }
    const off = turn(made, false);
    expect(convertToFrame(off, C, options)).not.toBe(off);
    expect(visibleAt(setMember(off, { frame: F, member: C, inside: true }, options)).frames.parent.get(C)).toBe(F);
  });

  it("a less detailed level may use it: the grid gets grey text, and undo restores both", async () => {
    const start = await visit(makeGrid(await openGrid(2, more)), 1);
    const s = convertToFrame(start, C, options);
    expect(shapes(s)).toEqual([undefined, false, false, false]);
    expect(conflicts(s)).toEqual(["Level 2 (basic): the grid W shows grey text, because C is a frame at level 1 (core)"]);
    const undone = undo(s, options);
    expect(undone.frames).toEqual(start.frames);
    for (const level of [2, 3, 4] as const) expect(undone.levels[level]!.layout).toEqual(start.levels[level]?.layout ?? undone.levels[level]!.layout);
    expect([shapes(undone), conflicts(undone)]).toEqual([[undefined, true, true, true], []]);
  });
});

describe("changing classes (FR-9)", () => {
  it("AC-9 another class", async () => {
    const s = setGridClass(makeGrid(await openGrid(1, WITH_D)), { owner: W, axis: "columns", class: D }, options);
    const { parent } = visibleAt(s).frames;
    expect([shapes(s)[0], parent.get(D), parent.get(R), parent.get(C)]).toEqual([true, W, W, undefined]);
    expectFree(s, C);
  });

  it("another class, while a later grid would have the kept class as a bar", async () => {
    // R is itself a D and a part of V.
    const more = `${WITH_D}${individual("c9", "C")}${individual("V")}:R a owl:NamedIndividual , :D .\n:V :consistsOf :R , :d , :c9 .\n`;
    const two = makeGrid(await openGrid(1, more));
    const s = convertToGrid(two, { owner: V, columns: D, rows: C }, options);
    expect(bars(s, 1, V)?.[0]).not.toContain("R");
    expect(shapes(setGridClass(s, { owner: W, axis: "columns", class: D }, options))[0]).toBe(true);
  });

  it("AC-9 swap", async () => {
    const start = makeGrid(await openGrid(1));
    const s = setGridClass(start, { owner: W, axis: "columns", class: R }, options);
    expect(shapes(s)[0]).toBe(true);
    expect(box(s, R).y).toBeLessThan(box(s, C).y);
    expect(box(start, C).y).toBeLessThan(box(start, R).y);
    const grey = setGridClass(turn(start, false), { owner: W, axis: "columns", class: R }, options);
    expect(shapes(grey)[0]).toBe(false);
  });

  it("AC-9 convert to shape", async () => {
    const s = convertGridToShape(makeGrid(await openGrid(1)), W, options);
    for (const key of [W, C, R, c1, r1]) expectFree(s, key);
  });
});

describe("levels and files", () => {
  it("AC-10 inherited", async () => {
    const s = turn(makeGrid(await openGrid(2)), false);
    expect(shapes(s)).toEqual([undefined, false, false, false]);
    const l3 = await visit(s, 3);
    expect(turn(l3, true)).toBe(l3);
    expect(shapes(turn(await visit(l3, 2), true))).toEqual([undefined, true, true, true]);
  });

  it("AC-13 contradicting files", async () => {
    const text = gridTtl(IN_F);
    const l1 = layoutText(makeGrid(await openGrid(1, IN_F)), 1);
    const l3 = layoutText(putIn(await openGrid(3, IN_F), C), 3);
    const s = await visit(await openSession({ path: "x", text, files: { 1: l1, 3: l3 } }, options), 3);
    expect(shapes(s)).toEqual([false, false, false, false]);
    expect(visibleAt(s).frames.parent.get(C)).toBe(F);
    expect(conflicts(s)).toEqual(["Level 1 (core): the grid W shows grey text, because C is in the frame F at level 3 (detailed)"]);
    expect(unsavedLevels(s)).toContain(1);
  });

  it("AC-13 contradicting files: the same level", async () => {
    // The file of a grid with grey text and a frame with C, changed by hand.
    const grey = layoutText(makeGrid(putIn(await openGrid(1, IN_F), C)), 1);
    const file = JSON.parse(grey);
    file.grids[W].classShapes = true;
    const s = await openSession({ path: "x", text: gridTtl(IN_F), files: { 1: JSON.stringify(file) } }, options);
    expect(shapes(s)[0]).toBe(false);
    expect(visibleAt(s).frames.parent.get(C)).toBe(F);
    expect(conflicts(s)).toEqual(["Level 1 (core): the grid W shows grey text, because C is in the frame F at level 1 (core)"]);
  });

  it("the next command removes the message, and the grid stays grey", async () => {
    const grey = makeGrid(putIn(await openGrid(1, IN_F), C));
    expect(conflicts(grey)).toHaveLength(1);
    const s = convertToShape(grey, F, options);
    expect([conflicts(s), shapes(s)[0]]).toEqual([[], false]);
  });
});
