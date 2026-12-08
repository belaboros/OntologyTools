// Spec 0021 FR-11, FR-12, FR-16 (ADR-1015): settling grids together with frames, across levels.
import { describe, expect, it } from "vitest";
import { gridDefinedAt, settleFrames, takenAt, usedAs, visibleGraph, type DroppedFrame, type FrameChoices, type Level } from "../../../src/model/index.ts";
import { C, c1, c2, choiceOf, G, gridOf, gridTtl, individual, R, r1, r2, r3, VIA, W, withGrid } from "../../support/grids.ts";
import { choicesOf } from "../../support/frames.ts";
import { readText } from "../reader/helpers.ts";

// A frame P linked to W and to c1; V is a second whole that shares c1 and r1.
const P = `${G}P`;
const V = `${G}V`;
const graph = readText(gridTtl(`${VIA}${individual("P")}:P :hosts :W , :c1 , :c2 .\n${individual("V")}:V :hosts :c1 , :r1 , :W .\n:c1 :via :c2 .\n`));
const settle = (choices: FrameChoices) => settleFrames(graph, choices);
const join = (a: FrameChoices, level: Level, owner = W, choice = choiceOf(C, R)) => withGrid(a, level, owner, choice);
const reasons = (dropped: DroppedFrame[]) => dropped.map((d) => [d.level, d.owner, d.member, d.reason, d.winner]);
const bars = (choices: FrameChoices, level: Level, owner = W) => visibleGraph(graph, level, settle(choices).choices).frames.frames.find((f) => f.key === owner)?.members;

describe("one grid", () => {
  it("is kept, and applies from its level on", () => {
    expect(settle(gridOf(2))).toEqual({ choices: gridOf(2), dropped: [] });
    expect(gridDefinedAt(gridOf(2), W)).toBe(2);
    expect(gridDefinedAt(gridOf(2), V)).toBeUndefined();
    expect(([1, 2, 3, 4] as Level[]).map((l) => bars(gridOf(2), l)?.length)).toEqual([undefined, 5, 5, 5]);
  });

  it("stale: the owner or a class is gone, both classes are the same, or the owner is its own class", () => {
    for (const choices of [gridOf(1, `${G}gone`), gridOf(1, W, `${G}gone`, R), gridOf(1, W, C, `${G}gone`), gridOf(1, W, C, C), gridOf(1, W, W, R)]) {
      const settled = settle(choices);
      expect(settled.choices).toEqual({});
      expect(settled.dropped.map((d) => d.reason)).toEqual(["stale"]);
      expect(settled.dropped[0]!.grid).toEqual(Object.values(choices[1]!.grids!)[0]);
    }
  });

  it("a class that is visible only at a more detailed level is stale at the grid's level", () => {
    const late = readText(gridTtl(`:L a owl:Class ; :level 3 .\n${individual("l", "L")}:W :consistsOf :l .\n`));
    expect(settleFrames(late, gridOf(2, W, C, `${G}L`)).dropped[0]?.reason).toBe("stale");
    expect(settleFrames(late, gridOf(3, W, C, `${G}L`)).dropped).toEqual([]);
  });

  it("a stored order loses what is no longer in the ontology; an empty one goes", () => {
    const order = (list: string[]) => withGrid({}, 1, W, { columns: { class: C }, rows: { class: R, order: list } });
    expect(settle(order([r3, `${G}gone`, r1, r3])).choices).toEqual(order([r3, r1]));
    expect(settle(order([`${G}gone`])).choices).toEqual(gridOf(1));
  });

  it("the same grid again is redundant, other classes are a conflict", () => {
    expect(reasons(settle({ ...gridOf(2), ...gridOf(3) }).dropped)).toEqual([[3, W, undefined, "redundant", undefined]]);
    expect(reasons(settle({ ...gridOf(2), ...gridOf(3, W, R, C) }).dropped)).toEqual([[3, W, undefined, "conflict", { owner: W, level: 2 }]]);
  });
});

describe("AC-12 a shape that is a frame and a grid", () => {
  it("same level: the frame is kept", () => {
    const settled = settle(join(choicesOf(2, { [W]: [c1] }), 2));
    expect(settled.choices).toEqual(choicesOf(2, { [W]: [c1] }));
    expect(reasons(settled.dropped)).toEqual([[2, W, undefined, "conflict", { owner: W, level: 2 }]]);
  });

  it("the less detailed level wins, whichever it makes", () => {
    const frameFirst = settle({ ...choicesOf(2, { [W]: [c1] }), ...gridOf(3) });
    expect(frameFirst.choices).toEqual(choicesOf(2, { [W]: [c1] }));
    expect(reasons(frameFirst.dropped)).toEqual([[3, W, undefined, "conflict", { owner: W, level: 2 }]]);
    const gridFirst = settle({ ...gridOf(2), ...choicesOf(3, { [W]: [P] }) });
    expect(gridFirst.choices).toEqual(gridOf(2));
    expect(reasons(gridFirst.dropped)).toEqual([
      [3, W, undefined, "conflict", { owner: W, level: 2 }],
      [3, W, P, "conflict", { owner: W, level: 2 }],
    ]);
  });
});

describe("AC-12 a part that is a frame, a grid or a member", () => {
  const claimed = (level: Level) => ({ owner: W, level, direction: "columns" });

  it("is no bar when the same or a less detailed level says so", () => {
    for (const level of [1, 2] as Level[]) {
      expect(bars(join(choicesOf(level, { [c1]: [] }), 2), 4)).toEqual([c2, r1, r2, r3]);
      expect(bars(join(choicesOf(level, { [P]: [c1] }), 2), 4)).toEqual([c2, r1, r2, r3]);
    }
    expect(settle(join(choicesOf(2, { [P]: [c1] }), 2)).dropped).toEqual([]);
  });

  it("is a bar when only a more detailed level says otherwise, and that choice is dropped", () => {
    const member = { ...gridOf(2), ...choicesOf(3, { [P]: [c1, W] }) };
    expect(([2, 3, 4] as Level[]).map((l) => bars(member, l)?.includes(c1))).toEqual([true, true, true]);
    expect(reasons(settle(member).dropped)).toEqual([[3, P, c1, "conflict", claimed(2)]]);
    const frame = { ...gridOf(2), ...choicesOf(3, { [c1]: [c2] }) };
    expect(reasons(settle(frame).dropped)).toEqual([
      [3, c1, undefined, "conflict", claimed(2)],
      [3, c1, c2, "conflict", claimed(2)],
    ]);
  });

  it("the owner of a grid is no bar of a grid of the same level; a more detailed grid of a bar is dropped", () => {
    const text = gridTtl(`${VIA}:c1 :hosts :r1 , :c2 , :W .\n`);
    const own = readText(text);
    const both = withGrid(gridOf(2), 2, c1);
    const tree = visibleGraph(own, 2, settleFrames(own, both).choices).frames;
    expect(tree.parent.get(c1)).toBeUndefined();
    expect(tree.frames.map((f) => f.key)).toEqual([W, c1]);
    expect(reasons(settleFrames(own, withGrid(gridOf(2), 3, c1)).dropped)).toEqual([[3, c1, undefined, "conflict", claimed(2)]]);
  });

  it("a dropped grid of the same level does not keep its owner out", () => {
    const stale = withGrid(gridOf(2), 2, c1, choiceOf(`${G}gone`, R));
    expect(bars(stale, 2)).toEqual([c1, c2, r1, r2, r3]);
  });
});

describe("AC-12 a grid in a frame, and two grids", () => {
  it("a grid can be a member of a frame, also from a more detailed level on", () => {
    for (const level of [1, 2, 3] as Level[]) {
      const settled = settle(level === 2 ? join(choicesOf(2, { [P]: [W] }), 2) : { ...gridOf(2), ...choicesOf(level, { [P]: [W] }) });
      expect(settled.dropped).toEqual([]);
      const tree = visibleGraph(graph, 3, settled.choices).frames;
      expect([tree.parent.get(W), tree.parent.get(c1)]).toEqual([P, W]);
    }
  });

  it("of two grids of one level the one made first keeps a shared part", () => {
    const choices = (rankW: number, rankV: number) => withGrid(withGrid({}, 1, W, { ...choiceOf(C, R), rank: rankW }), 1, V, { ...choiceOf(C, R), rank: rankV });
    expect([bars(choices(1, 2), 1), bars(choices(1, 2), 1, V)]).toEqual([[c1, c2, r1, r2, r3], []]);
    expect([bars(choices(2, 1), 1), bars(choices(2, 1), 1, V)]).toEqual([[c2, r2, r3], [c1, r1]]);
  });

  it("says why a part is no bar", () => {
    const taken = takenAt(graph, settle(withGrid(join(choicesOf(1, { [P]: [c2], [r2]: [] }), 2), 2, V)).choices, 2);
    expect([c1, c2, r1, r2, r3].map((k) => usedAs(taken, k, W))).toEqual([{ kind: "bar", owner: V, level: 2 }, { kind: "member", owner: P, level: 1 }, { kind: "bar", owner: V, level: 2 }, { kind: "frame", level: 1 }, undefined]);
    expect(usedAs(taken, V, W)).toEqual({ kind: "grid", level: 2 });
  });

  it("settling twice changes nothing more", () => {
    const once = settle({ ...join(choicesOf(2, { [P]: [c1] }), 2), ...join(choicesOf(3, { [P]: [c2], [r1]: [] }), 3, V) });
    expect(settle(once.choices)).toEqual({ choices: once.choices, dropped: [] });
  });
});
