// Spec 0022 FR-5 - FR-7, FR-13 (ADR-1017): the two classes as headings of their grid, and what happens when a
// class is in use elsewhere.
import { describe, expect, it } from "vitest";
import { frameOf, headingsOf, settleFrames, takenAt, treeKinds, usedAs, visibleGraph, withoutHeadingUses, type FrameChoices, type Level } from "../../../src/model/index.ts";
import { C, c1, c2, choiceOf, G, gridOf, gridTtl, individual, R, r1, r2, r3, rule, VIA, W, withGrid, withShapes } from "../../support/grids.ts";
import { choicesOf } from "../../support/frames.ts";
import { readText } from "../reader/helpers.ts";

const [F, V, D, X] = ["F", "V", "D", "X"].map((k) => G + k) as [string, string, string, string];
const LEVELS: readonly Level[] = [1, 2, 3, 4];
// F has links to both classes, V is a second whole with parts of C, R and D. C itself is linked to c1, so it can be a frame.
const graph = readText(
  gridTtl(`${VIA}${individual("F")}:F :hosts :C , :R , :W , :V .\n${individual("V")}${individual("d1", "D")}:D a owl:Class ; rdfs:label "D" ; :level 1 .
:V :hosts :d1 , :c1 , :r1 .\n`),
);
const settle = (choices: FrameChoices) => settleFrames(graph, choices);
const shapesAt = (choices: FrameChoices, owner = W) => LEVELS.map((level) => frameOf(visibleGraph(graph, level, settle(choices).choices).frames, owner)?.grid?.classShapes === true);
const dropped = (choices: FrameChoices) => settle(choices).dropped.map(({ level, owner, member, grid, reason, classUse }) => ({ level, owner, member, grid, reason, ...classUse }));
const lost = (level: Level, owner: string, cls: string, use: object) => ({ level, owner, member: undefined, grid: undefined, reason: "conflict", class: cls, use });

describe("headings", () => {
  it("the two classes are members of the grid and drawn as arranged shapes, from its level on", () => {
    const settled = settle(withShapes(gridOf(2)));
    expect(settled).toEqual({ choices: withShapes(gridOf(2)), dropped: [] });
    const { frames } = visibleGraph(graph, 3, settled.choices);
    const grid = frameOf(frames, W)!;
    expect(grid.members).toEqual([C, R, c1, c2, r1, r2, r3]);
    expect(headingsOf(grid.grid!)).toEqual([C, R]);
    expect([frames.parent.get(C), frames.parent.get(R), treeKinds(frames).get(C)]).toEqual([W, W, "bar"]);
    expect([grid.grid!.columns, grid.grid!.rows]).toEqual([[c1, c2], [r1, r2, r3]]);
    expect(visibleGraph(graph, 1, settled.choices).frames.parent.size).toBe(0);
  });

  it("a grid with grey text has none", () => {
    const grid = frameOf(visibleGraph(graph, 1, gridOf(1)).frames, W)!;
    expect([headingsOf(grid.grid!), "classShapes" in grid.grid!]).toEqual([[], false]);
  });

  it("AC-7 hidden and drawn arrows", () => {
    const linked = readText(gridTtl(`${VIA}:X a owl:Class ; rdfs:label "X" ; :level 1 .\n${rule("C", "hosts", "W", "value")}${rule("R", "via", "X")}${rule("R", "via", "c1", "value")}${rule("R", "via", "C")}:W :via :X .\n`));
    const arrows = (choices: FrameChoices) => visibleGraph(linked, 1, choices).edges.map((e) => [e.source, e.label, e.target].map((t) => t.replace(G, "")).join(" ")).sort();
    expect(arrows(withShapes(gridOf(1)))).toEqual(["R via some C", "R via some X", "R via value c1", "W via X"]);
    expect(arrows(gridOf(1))).toEqual(["C hosts value W", "R via some C", "R via some X", "R via value c1", "W via X"]);
  });

  it("a part of both classes is a column, and its arrow to the row class stays", () => {
    const both = readText(gridTtl(`:x a owl:NamedIndividual , :C , :R ; :level 1 .\n:W :consistsOf :x .\n`));
    expect(visibleGraph(both, 1, withShapes(gridOf(1))).edges.map((e) => [e.source, e.target])).toEqual([[`${G}x`, R]]);
  });
});

describe("AC-5 every use, at the same, a less and a more detailed level", () => {
  const uses: [string, (level: Level) => FrameChoices, (level: Level) => object][] = [
    ["a frame", (l) => choicesOf(l, { [C]: [] }), (level) => ({ kind: "frame", level })],
    ["a member of a frame", (l) => choicesOf(l, { [F]: [C] }), (level) => ({ kind: "member", owner: F, level })],
  ];
  for (const [name, use, expected] of uses) {
    it(`${name} wins, and the grid has grey text at every level`, () => {
      for (const level of LEVELS) {
        const other = use(level);
        const choices = withShapes(withGrid(other, 2));
        expect(shapesAt(choices)).toEqual([false, false, false, false]);
        expect(settle(choices).choices).toEqual(withGrid(other, 2));
        expect(dropped(choices)).toEqual([lost(2, W, C, expected(level))]);
      }
    });
  }

  it("the owner of a grid wins, also of a more detailed one", () => {
    const own = readText(gridTtl(`${VIA}${individual("c5", "C")}:R :hosts :c5 , :r1 .\n:D a owl:Class ; :level 1 .\n${individual("d1", "D")}:R :hosts :d1 .\n`));
    for (const level of LEVELS) {
      const settled = settleFrames(own, withShapes(withGrid(withGrid({}, 2), level, R, { ...choiceOf(C, D), rank: 2 }), [W]));
      expect(settled.dropped.map((d) => d.classUse)).toEqual([{ class: R, use: { kind: "grid", level } }]);
    }
  });

  it("a bar of a grid settled before wins; a grid settled later can't claim a heading", () => {
    // T is the type of t1, and itself a D and a part of V.
    const T = `${G}T`;
    const own = readText(gridTtl(`${VIA}:D a owl:Class ; :level 1 .\n:X a owl:Class ; :level 1 .\n${individual("T", "D")}${individual("t1", "T")}:W :consistsOf :t1 .\n${individual("V")}:V :hosts :T .\n`));
    const settled = (level: Level) => settleFrames(own, withShapes(withGrid(withGrid({}, level, V, choiceOf(D, X)), 2, W, { ...choiceOf(C, T), rank: 2 }), [W]));
    for (const level of [1, 2] as Level[]) expect(settled(level).dropped.map((d) => d.classUse)).toEqual([{ class: T, use: { kind: "bar", owner: V, level } }]);
    const later = settled(3);
    expect(later.dropped).toEqual([]);
    expect(visibleGraph(own, 4, later.choices).frames.parent.get(T)).toBe(W);
  });

  it("says what uses a shape, apart from one grid", () => {
    const taken = takenAt(graph, settle(withShapes(withGrid(choicesOf(1, { [F]: [V] }), 2))).choices, 4);
    expect([F, V, W, C, c1, r1].map((key) => usedAs(taken, key, V))).toEqual([
      { kind: "frame", level: 1 },
      { kind: "member", owner: F, level: 1 },
      { kind: "grid", level: 2 },
      { kind: "heading", owner: W, level: 2 },
      { kind: "bar", owner: W, level: 2 },
      { kind: "bar", owner: W, level: 2 },
    ]);
    expect([C, c1, D].map((key) => usedAs(taken, key, W))).toEqual([undefined, undefined, undefined]);
  });
});

describe("AC-13 two grids, one class", () => {
  const both = (levelW: Level, levelV: Level, rankW: number, rankV: number) =>
    withShapes(withGrid(withGrid({}, levelW, W, { ...choiceOf(C, R), rank: rankW }), levelV, V, { ...choiceOf(C, D), rank: rankV }));

  it("the less detailed one keeps its headings", () => {
    expect([shapesAt(both(1, 3, 1, 1)), shapesAt(both(1, 3, 1, 1), V)]).toEqual([[true, true, true, true], [false, false, false, false]]);
    expect(shapesAt(both(3, 2, 1, 1))).toEqual([false, false, false, false]);
    expect(dropped(both(3, 2, 1, 1))).toEqual([lost(3, W, C, { kind: "heading", owner: V, level: 2 })]);
  });

  it("at the same level the one made first", () => {
    expect([shapesAt(both(1, 1, 1, 2))[0], shapesAt(both(1, 1, 1, 2), V)[0]]).toEqual([true, false]);
    expect([shapesAt(both(1, 1, 2, 1))[0], shapesAt(both(1, 1, 2, 1), V)[0]]).toEqual([false, true]);
  });

  it("a grid that loses its headings frees its other class for the next one", () => {
    // W can't have class shapes, because R is in a frame; so V gets C.
    const choices = withShapes(withGrid(withGrid(choicesOf(3, { [F]: [R] }), 1), 2, V, choiceOf(C, D)));
    expect(dropped(choices)).toEqual([lost(1, W, R, { kind: "member", owner: F, level: 3 })]);
    expect(shapesAt(choices, V)).toEqual([false, true, true, true]);
  });

  it("settling twice changes nothing more", () => {
    const once = settle(both(1, 1, 1, 2));
    expect(settle(once.choices)).toEqual({ choices: once.choices, dropped: [] });
  });
});

describe("choices that would use a heading of a less detailed level (undo and redo)", () => {
  const winner = (direction: string) => ({ owner: W, level: 1, direction, heading: true });

  it("are left out and reported", () => {
    const choices = { ...withShapes(gridOf(1)), ...choicesOf(3, { [F]: [C, V], [R]: [c1] }) };
    const { choices: left, dropped: out } = withoutHeadingUses(graph, choices, 3);
    expect(left).toEqual({ ...withShapes(gridOf(1)), ...choicesOf(3, { [F]: [V] }) });
    expect(out).toEqual([
      { level: 3, owner: R, reason: "conflict", winner: winner("rows") },
      { level: 3, owner: F, member: C, reason: "conflict", winner: winner("columns") },
      { level: 3, owner: R, member: c1, reason: "conflict", winner: winner("rows") },
    ]);
  });

  it("also a grid of a heading; what the level itself or a more detailed one defines does not count", () => {
    const grid = withGrid(withShapes(gridOf(1)), 3, C, choiceOf(R, D));
    expect(withoutHeadingUses(graph, grid, 3).dropped).toEqual([{ level: 3, owner: C, grid: choiceOf(R, D), reason: "conflict", winner: winner("columns") }]);
    const same = { ...withShapes(gridOf(3)), ...choicesOf(4, { [F]: [C] }) };
    expect(withoutHeadingUses(graph, same, 3)).toEqual({ choices: same, dropped: [] });
  });
});
