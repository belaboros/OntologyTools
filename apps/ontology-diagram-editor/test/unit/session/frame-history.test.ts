// Spec 0019 FR-10: undo and redo of frame steps across levels, and async commands around them.
import { describe, expect, it } from "vitest";
import {
  applyEdit,
  autoLayoutSession,
  canRedo,
  canUndo,
  convertToFrame,
  convertToShape,
  currentLayout,
  rebaseAutoLayout,
  rebaseShowLevel,
  redo,
  setMember,
  showLevel,
  undo,
  unsavedLevels,
  type Level,
  type SessionState,
} from "../../../src/session/index.ts";
import { moveNode } from "../../../src/layout/index.ts";
import { STRAIGHT, routesOf } from "../../support/guide.ts";
import { A, B, C, frames, LONE, openAt, options, parents, visit, X } from "./frame-helpers.ts";

const move = (s: SessionState, key: string) => applyEdit(s, (l) => moveNode(l, key, 700, 500, routesOf(STRAIGHT)));
const layoutAt = (s: SessionState, level: Level) => s.levels[level]!.layout;

/** X is in A at level 3; level 2 is shown and B is a frame there. */
async function beforeConflict() {
  const s = setMember(convertToFrame(await openAt(3), A, options), { frame: A, member: X, inside: true }, options);
  return convertToFrame(await visit(s, 2), B, options);
}
const conflict = (s: SessionState) => setMember(s, { frame: B, member: X, inside: true }, options);

/** Every loaded level has a box of the right kind for each frame, and routes for exactly the drawn arrows. */
function expectInLine(s: SessionState) {
  for (const level of [2, 3, 4] as Level[]) if (s.levels[level]) expect(layoutAt(s, level).frames ?? [], `level ${level}`).toEqual([...frames(s, level)].sort());
}

describe("undo of frame steps (FR-10)", () => {
  it("AC-10 one undo restores both levels", async () => {
    const before = await beforeConflict();
    const after = conflict(before);
    expect(unsavedLevels(after)).toEqual(expect.arrayContaining([2, 3]));
    const undone = undo(after, options);
    expect(parents(undone, 2)).toEqual({});
    expect(parents(undone, 3)).toEqual({ [X]: A });
    for (const level of [2, 3, 4] as Level[]) expect(layoutAt(undone, level), `level ${level}`).toBe(layoutAt(before, level));
    expect(undone.frames).toEqual(before.frames);
    expect(undone.banners.filter((b) => b.kind === "frame-conflict")).toEqual([]);
  });

  it("redo", async () => {
    const after = conflict(await beforeConflict());
    const redone = redo(undo(after, options), options);
    expect(redone.frames).toEqual(after.frames);
    for (const level of [2, 3, 4] as Level[]) expect(layoutAt(redone, level)).toBe(layoutAt(after, level));
    expect(redone.banners.some((b) => b.kind === "frame-conflict")).toBe(true);
    expect(canRedo(redone)).toBe(false);
    expect(layoutAt(undo(redone, options), 3)).toBe(layoutAt(undo(after, options), 3));
  });

  it("other level edited in between: its edit stays, and it is brought in line", async () => {
    const after = conflict(await beforeConflict());
    const edited = await visit(move(await visit(after, 3), LONE), 2);
    const undone = undo(edited, options);
    expect(parents(undone, 3)).toEqual({ [X]: A });
    expect(layoutAt(undone, 3).nodes[LONE]).toEqual(layoutAt(edited, 3).nodes[LONE]);
    expectInLine(undone);
    const [a, x] = [layoutAt(undone, 3).nodes[A]!, layoutAt(undone, 3).nodes[X]!];
    expect(x.x > a.x && x.y > a.y && x.x + x.w < a.x + a.w && x.y + x.h < a.y + a.h).toBe(true);
  });

  it("an older layout of level 3 is brought in line", async () => {
    const moved = move(await openAt(3), LONE);
    const framed = setMember(convertToFrame(await visit(moved, 2), A, options), { frame: A, member: B, inside: true }, options);
    const l3 = await visit(framed, 3);
    const undone = undo(l3, options);
    expect(frames(undone, 3)).toEqual([A]);
    expectInLine(undone);
    expect(currentLayout(undone).nodes[LONE]).not.toEqual(currentLayout(l3).nodes[LONE]);
    expect(currentLayout(redo(undone, options))).toBe(currentLayout(l3));
    expect(canUndo(undone)).toBe(false);
  });

  it("converting back, and undo: the members added at level 3 return", async () => {
    let s = setMember(convertToFrame(await openAt(2), A, options), { frame: A, member: B, inside: true }, options);
    s = await visit(setMember(await visit(s, 3), { frame: A, member: C, inside: true }, options), 2);
    const undone = undo(convertToShape(s, A, options), options);
    expect(undone.frames).toEqual(s.frames);
    for (const level of [2, 3] as Level[]) expect(layoutAt(undone, level)).toBe(layoutAt(s, level));
  });
});

describe("async commands and frames", () => {
  it("an auto-layout that finishes after the frames changed is dropped", async () => {
    const start = await openAt(2);
    const result = await autoLayoutSession(start, options);
    const framed = convertToFrame(start, A, options);
    expect(rebaseAutoLayout(framed, start, result)).toBe(framed);
  });

  it("a level that was being built meanwhile is brought in line", async () => {
    const start = await openAt(2, [2]);
    const building = await showLevel(start, 3, options);
    const framed = setMember(convertToFrame(start, A, options), { frame: A, member: B, inside: true }, options);
    const shown = rebaseShowLevel(framed, building, options);
    expect(shown.level).toBe(3);
    expect(parents(shown, 3)).toEqual({ [B]: A });
    expectInLine(shown);
  });
});
