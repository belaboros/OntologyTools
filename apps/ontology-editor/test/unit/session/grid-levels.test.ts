// Spec 0021 FR-11, FR-12: grids across levels, and against frames of other levels.
import { describe, expect, it } from "vitest";
import { frameContext, moveNodes } from "../../../src/layout/index.ts";
import { boxKinds } from "../../../src/model/index.ts";
import { applyEdit, convertGridToShape, convertToFrame, convertToGrid, isUnsaved, layoutText, moveBar, openSession, setGridClass, setMember, showLevel, unsavedLevels, visibleAt, type LevelFiles, type SessionState } from "../../../src/session/index.ts";
import { C, c1, c2, G, gridOf, gridTtl, individual, R, r1, VIA, W, withShapes } from "../../support/grids.ts";
import { RULES } from "../../support/guide.ts";
import { options, visit } from "./frame-helpers.ts";
import { bars, box, makeGrid, openGrid } from "./grid-helpers.ts";
import { plainContext } from "../../support/edits.ts";

const LEVELS = [1, 2, 3, 4] as const;
const P = `${G}P`;
const IN_P = `${VIA}${individual("P")}:P :hosts :W , :c1 .\n`;
const conflicts = (s: SessionState) => s.banners.filter((b) => b.kind === "frame-conflict").map((b) => b.message);
const CONFLICT = "Level 3 (detailed): c1 left the frame P, because level 2 (basic) makes it a column of the grid W";

describe("a grid made at level 2", () => {
  it("AC-11 inherited", async () => {
    const s = makeGrid(await openGrid(2));
    const all = [["c1", "c2"], ["r1", "r2", "r3"]];
    expect(LEVELS.map((l) => bars(s, l))).toEqual([undefined, all, all, all]);
    expect(LEVELS.filter((l) => s.levels[l]?.layout.grids)).toEqual([2, 3, 4]);
    expect(unsavedLevels(s)).toEqual([2, 3, 4]);
    expect(JSON.parse(layoutText(s, 2)).grids[W]).toMatchObject({ columns: { class: C }, rows: { class: R } });
    expect(JSON.parse(layoutText(s, 3)).grids[W].columns).toBeUndefined();
    const l3 = await visit(s, 3);
    expect(convertGridToShape(l3, W, options)).toBe(l3);
    expect(setGridClass(l3, { owner: W, axis: "columns", class: R }, options)).toBe(l3);
    expect(moveBar(l3, { owner: W, bar: c1, by: 1 }, options)).toBe(l3);
    const reordered = moveBar(s, { owner: W, bar: c1, by: 1 }, options);
    expect(LEVELS.map((l) => bars(reordered, l)?.[0])).toEqual([undefined, ["c2", "c1"], ["c2", "c1"], ["c2", "c1"]]);
  });

  it("AC-11 part from level 3 on", async () => {
    const s = makeGrid(await openGrid(2, `:C owl:oneOf ( :c0 :c1 :c2 ) .\n${individual("c0", "C", 3)}:W :consistsOf :c0 .\n`));
    expect(LEVELS.map((l) => bars(s, l)?.[0])).toEqual([undefined, ["c1", "c2"], ["c1", "c2", "c0"], ["c1", "c2", "c0"]]);
  });

  it("AC-11 moving at level 3", async () => {
    const s = await visit(makeGrid(await openGrid(2)), 3);
    const moved = applyEdit(s, (l) => moveNodes(l, [W, c1, c2], 70, 0, plainContext(RULES)));
    expect(box(moved, W).x).toBe(box(s, W).x + 70);
    expect(moved.levels[2]).toBe(s.levels[2]);
  });

  it("AC-11 convert back", async () => {
    const s = convertGridToShape(makeGrid(await openGrid(2)), W, options);
    expect(LEVELS.map((l) => bars(s, l))).toEqual([undefined, undefined, undefined, undefined]);
    for (const l of [2, 3, 4] as const) expect(s.levels[l]!.layout.grids).toBeUndefined();
  });

  it("a level that is built later shows it too", async () => {
    const s = makeGrid(await openGrid(2, "", [2]));
    expect(s.levels[4]).toBeUndefined();
    expect((await visit(s, 4)).levels[4]!.layout.grids).toEqual(s.levels[2]!.layout.grids);
  });
});

describe("grids and frames", () => {
  it("AC-12 grid in a frame: it moves with its bars", async () => {
    let s = convertToFrame(makeGrid(await openGrid(2, IN_P)), P, options);
    s = setMember(s, { frame: P, member: W, inside: true }, options);
    const ctx = frameContext(visibleAt(s), options.measure, RULES);
    const moved = applyEdit(s, (l) => moveNodes(l, [P], 40, 30, ctx));
    for (const key of [P, W, c1, r1]) expect(box(moved, key)).toEqual({ ...box(s, key), x: box(s, key).x + 40, y: box(s, key).y + 30 });
  });

  it("AC-12 a part in a frame of the same level stays there", async () => {
    let s = setMember(convertToFrame(await openGrid(2, IN_P), P, options), { frame: P, member: c1, inside: true }, options);
    s = makeGrid(s);
    expect(bars(s)![0]).toEqual(["c2"]);
    expect(visibleAt(s).frames.parent.get(c1)).toBe(P);
    expect(conflicts(s)).toEqual([]);
  });

  it("AC-12 message", async () => {
    const framed = setMember(convertToFrame(await openGrid(3, IN_P), P, options), { frame: P, member: c1, inside: true }, options);
    const s = makeGrid(await visit(framed, 2));
    expect(([2, 3, 4] as const).map((l) => bars(s, l)![0])).toEqual([["c1", "c2"], ["c1", "c2"], ["c1", "c2"]]);
    expect(conflicts(s)).toEqual([CONFLICT]);
    expect([isUnsaved(s, 2), isUnsaved(s, 3)]).toEqual([true, true]);
    expect(boxKinds(s.levels[3]!.layout).get(P)).toBe("frame");
  });

  it("AC-12 messages for a frame, its members and a grid", async () => {
    const frame = setMember(convertToFrame(await openGrid(3, `${IN_P}:c1 :via :c2 .\n`), c1, options), { frame: c1, member: P, inside: true }, options);
    expect(conflicts(makeGrid(await visit(frame, 2)))).toEqual(["Level 3 (detailed): c1 is no longer a frame, because level 2 (basic) makes it a column of the grid W; P left the frame c1, because level 2 (basic) makes c1 a column of the grid W"]);
    const whole = setMember(convertToFrame(await openGrid(3, IN_P), W, options), { frame: W, member: P, inside: true }, options);
    expect(conflicts(makeGrid(await visit(whole, 2)))).toEqual(["Level 3 (detailed): W is no longer a frame, because level 2 (basic) makes it a grid; P left the frame W, because level 2 (basic) makes W a grid"]);
    const grid = await visit(makeGrid(await openGrid(3)), 2);
    expect(conflicts(convertToFrame(grid, W, options))).toEqual(["Level 3 (detailed): W is no longer a grid, because level 2 (basic) makes it a frame"]);
    expect(conflicts(convertToGrid(grid, { owner: W, columns: R, rows: C }, options))).toEqual(["Level 3 (detailed): W is no longer a grid, because level 2 (basic) makes it a grid with other classes"]);
    expect(conflicts(makeGrid(grid))).toEqual([]);
  });

  it("AC-12 contradicting files", async () => {
    const text = gridTtl(IN_P);
    const l2 = layoutText(makeGrid(await openGrid(2, IN_P)), 2);
    const l3 = layoutText(setMember(convertToFrame(await openGrid(3, IN_P), P, options), { frame: P, member: c1, inside: true }, options), 3);
    const files: LevelFiles = { 2: l2, 3: l3 };
    const s = await showLevel(await openSession({ path: "x", text, files }, options), 3, options);
    expect(bars(s)![0]).toEqual(["c1", "c2"]);
    expect(conflicts(s)).toEqual([CONFLICT]);
    expect(s.frames).toEqual({ ...withShapes(gridOf(2)), 3: { made: [P], members: {} } });
    expect(isUnsaved(s, 3)).toBe(true);
  });
});
