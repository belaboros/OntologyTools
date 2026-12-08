// Spec 0021 FR-14: undo, redo and unsaved changes of the grid commands.
import { describe, expect, it } from "vitest";
import { convertGridToShape, convertToFrame, layoutText, moveBar, redo, setClassShapes, setGridClass, setMember, undo, unsavedLevels, visibleAt, type SessionState } from "../../../src/session/index.ts";
import { C, c1, G, individual, R, r1, VIA, W } from "../../support/grids.ts";
import { options, visit } from "./frame-helpers.ts";
import { bars, makeGrid, openGrid } from "./grid-helpers.ts";

const P = `${G}P`;
const IN_P = `${VIA}${individual("P")}:P :hosts :W , :c1 .\n`;
const texts = (s: SessionState) => ([1, 2, 3, 4] as const).map((l) => (s.levels[l] ? layoutText(s, l) : ""));
/** Everything undo has to bring back, the boxes of bars included. */
const layouts = (s: SessionState) => ([1, 2, 3, 4] as const).map((l) => s.levels[l]?.layout);

describe("AC-14 one undo per command", () => {
  const commands: [string, (s: SessionState) => SessionState][] = [
    ["converting", (s) => convertGridToShape(s, W, options)],
    ["swapping", (s) => setGridClass(s, { owner: W, axis: "columns", class: R }, options)],
    ["changing a class", (s) => setGridClass(s, { owner: W, axis: "rows", class: `${G}D` }, options)],
    ["reordering", (s) => moveBar(s, { owner: W, bar: r1, by: 1 }, options)],
  ];
  const D = `:D a owl:Class ; rdfs:label "D" ; :level 1 .\n${individual("d", "D")}:W :consistsOf :d .\n`;

  it("converting to a grid, and redo", async () => {
    const before = await openGrid(2);
    const after = makeGrid(before);
    const undone = undo(after, options);
    expect(layouts(undone).slice(1)).toEqual([2, 3, 4].map((l) => (before.levels[l as 2] ?? undo(after, options).levels[l as 2])!.layout));
    expect([undone.frames, unsavedLevels(undone)]).toEqual([before.frames, []]);
    expect(undone.levels[2]!.history.past).toEqual([]);
    const redone = redo(undone, options);
    expect([texts(redone), layouts(redone)]).toEqual([texts(after), layouts(after)]);
  });

  it.each(commands)("%s", async (_name, command) => {
    const before = makeGrid(await openGrid(2, D));
    const after = command(before);
    expect(after).not.toBe(before);
    expect(after.levels[2]!.history.past).toHaveLength(2);
    const undone = undo(after, options);
    expect([undone.frames, texts(undone), layouts(undone)]).toEqual([before.frames, texts(before), layouts(before)]);
    const redone = redo(undone, options);
    expect([redone.frames, texts(redone), layouts(redone)]).toEqual([after.frames, texts(after), layouts(after)]);
  });
});

describe("AC-14 conflict undone at both levels", () => {
  it("a membership at level 3 comes back", async () => {
    const framed = setMember(convertToFrame(await openGrid(3, IN_P), P, options), { frame: P, member: c1, inside: true }, options);
    const start = await visit(framed, 2);
    const s = makeGrid(start);
    expect(unsavedLevels(s)).toEqual([2, 3, 4]);
    const undone = undo(s, options);
    expect(undone.frames).toEqual(start.frames);
    expect(visibleAt(undone, 3).frames.parent.get(c1)).toBe(P);
    expect(undone.levels[3]!.layout).toEqual(start.levels[3]!.layout);
    expect(undone.banners.filter((b) => b.kind === "frame-conflict")).toEqual([]);
  });

  it("a grid at level 3 comes back with its order", async () => {
    const reordered = moveBar(makeGrid(await openGrid(3)), { owner: W, bar: r1, by: 1 }, options);
    const start = await visit(reordered, 2);
    const s = convertToFrame(start, W, options);
    expect(bars(s, 3)).toBeUndefined();
    const undone = undo(s, options);
    expect(bars(undone, 3)![1]).toEqual(["r2", "r1", "r3"]);
    expect(undone.levels[3]!.layout).toEqual(start.levels[3]!.layout);
  });
});

describe("spec 0022 AC-11: class shapes", () => {
  const F = `${G}F`;
  const IN_F = `${VIA}${individual("F")}:F :hosts :C , :W .\n`;
  const turn = (s: SessionState, on: boolean) => setClassShapes(s, { owner: W, on }, options);
  const all = (s: SessionState) => visit(s, 2, 3, 4, 1);

  it("AC-11 one undo for four levels, and redo", async () => {
    const before = await all(makeGrid(await openGrid(1)));
    const after = turn(before, false);
    expect(after.levels[1]!.history.past).toHaveLength(before.levels[1]!.history.past.length + 1);
    const undone = undo(after, options);
    expect([undone.frames, texts(undone), layouts(undone)]).toEqual([before.frames, texts(before), layouts(before)]);
    const redone = redo(undone, options);
    expect([redone.frames, texts(redone), layouts(redone)]).toEqual([after.frames, texts(after), layouts(after)]);
  });

  it("AC-11 switching on: the former places of the two class boxes come back at every level", async () => {
    const grey = turn(await all(makeGrid(await openGrid(1))), false);
    const undone = undo(turn(grey, true), options);
    expect(layouts(undone)).toEqual(layouts(grey));
  });

  it("AC-11 unsaved levels", async () => {
    const s = await openGrid(2);
    expect(unsavedLevels(turn(makeGrid(s), false))).toEqual([2, 3, 4]);
  });

  it("a step never changes a less detailed level", async () => {
    // Level 3 puts C in F and takes it back; then level 1 makes C a heading; then level 3 redoes its step.
    const framed = setMember(convertToFrame(await openGrid(3, IN_F), F, options), { frame: F, member: C, inside: true }, options);
    const start = await visit(makeGrid(await visit(undo(framed, options), 1)), 3);
    const s = redo(start, options);
    expect(s.frames[1]).toEqual(start.frames[1]);
    expect(s.levels[1]).toBe(start.levels[1]);
    expect(visibleAt(s).frames.parent.get(C)).toBe(W);
    expect(s.banners).toContainEqual({ kind: "frame-conflict", level: 3, message: "Level 3 (detailed): C left the frame F, because level 1 (core) makes it a heading of the grid W" });
  });

  it("a step that would make a heading a frame leaves it out too", async () => {
    const framed = convertToFrame(await openGrid(3, IN_F), C, options);
    const start = await visit(makeGrid(await visit(undo(framed, options), 1)), 3);
    const s = redo(start, options);
    expect(s.frames).toEqual(start.frames);
    expect(s.banners).toContainEqual({ kind: "frame-conflict", level: 3, message: "Level 3 (detailed): C is no longer a frame, because level 1 (core) makes it a heading of the grid W" });
  });
});
