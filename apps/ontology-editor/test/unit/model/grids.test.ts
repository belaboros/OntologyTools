// Spec 0021 FR-5 - FR-9, FR-11, FR-13: what a grid holds at a level, and which arrows it hides.
import { describe, expect, it } from "vitest";
import { frameOf, gridClasses, linksAt, visibleGraph, withAxisClass, type FrameChoices, type Level } from "../../../src/model/index.ts";
import { C, c1, c2, G, gridOf, gridTtl, individual, R, r1, r2, r3, VIA, W, withGrid, choiceOf } from "../../support/grids.ts";
import { readText } from "../reader/helpers.ts";

const short = (key: string) => key.replace(G, "");
const gridAt = (text: string, choices: FrameChoices = gridOf(1), level: Level = 1) => frameOf(visibleGraph(readText(text), level, choices).frames, W)?.grid;
const barsAt = (text: string, choices?: FrameChoices, level?: Level) => {
  const grid = gridAt(text, choices, level);
  return grid && [grid.columns.map(short), grid.rows.map(short)];
};
const arrows = (text: string, choices: FrameChoices = gridOf(1), level: Level = 1) =>
  visibleGraph(readText(text), level, choices).edges.map((e) => [short(e.source), e.label, short(e.target)].join(" ")).sort();

describe("columns and rows", () => {
  it("every part of the two classes, as members of the grid", () => {
    const frame = frameOf(visibleGraph(readText(gridTtl()), 1, gridOf(1)).frames, W)!;
    expect(frame).toEqual({ key: W, members: [c1, c2, r1, r2, r3], depth: 0, grid: { columnClass: C, rowClass: R, columns: [c1, c2], rows: [r1, r2, r3], crossings: [] } });
  });

  it("a link of any kind in either direction makes a part; without one it stays outside", () => {
    const text = gridTtl(`${VIA}${individual("c3", "C")}:c3 :via :W .\n${individual("c4", "C")}`);
    expect(barsAt(text)).toEqual([["c1", "c2", "c3"], ["r1", "r2", "r3"]]);
  });

  it("only stated types count: an instance of a subclass is no bar", () => {
    const text = gridTtl(`:Sub a owl:Class ; rdfs:subClassOf :C ; :level 1 .\n${individual("s1", "Sub")}:W :consistsOf :s1 .\n`);
    expect(barsAt(text)?.[0]).toEqual(["c1", "c2"]);
  });

  it("AC-7 other parts and the classes stay outside", () => {
    const text = gridTtl(`:D a owl:Class ; rdfs:label "D" ; :level 1 .\n${individual("d", "D")}:W :consistsOf :d .\n`);
    const visible = visibleGraph(readText(text), 1, gridOf(1));
    for (const key of [`${G}d`, C, R]) {
      expect(visible.nodes.some((n) => n.key === key)).toBe(true);
      expect(visible.frames.parent.has(key)).toBe(false);
    }
    expect(arrows(text)).toEqual(["W consists of d", "d a D"]);
  });

  it("AC-13 in both classes: a column, and the arrow to the row class stays", () => {
    const text = gridTtl(`:x a owl:NamedIndividual , :C , :R ; rdfs:label "x" ; :level 1 .\n:W :consistsOf :x .\n`);
    expect(barsAt(text)).toEqual([["c1", "c2", "x"], ["r1", "r2", "r3"]]);
    expect(arrows(text)).toEqual(["x a R"]);
  });

  it("a direction without parts is empty", () => {
    expect(barsAt(gridTtl(`:E a owl:Class ; :level 1 .\n`), gridOf(1, W, C, `${G}E`))).toEqual([["c1", "c2"], []]);
  });

  it("a class of the grid that is itself a part is no bar", () => {
    const text = gridTtl(`${individual("T", "C")}${individual("t1", "T")}:W :consistsOf :T , :t1 .\n`);
    expect(barsAt(text, gridOf(1, W, C, `${G}T`))).toEqual([["c1", "c2"], ["t1"]]);
  });
});

describe("crossings and arrows", () => {
  it("AC-5 crossings: one per linked pair, with all its links", () => {
    expect(gridAt(gridTtl())?.crossings).toEqual([]);
    const crossings = gridAt(gridTtl(`${VIA}:r1 :via :c1 . :c1 :hosts :r1 .\n`))!.crossings;
    expect(crossings.map((c) => [short(c.column), short(c.row), c.links.map((l) => l.label).sort()])).toEqual([["c1", "r1", ["hosts", "via"]]]);
  });

  it("AC-6 hidden and drawn arrows", () => {
    const text = gridTtl(`${VIA}:r1 :via :c1 . :c1 :hosts :r1 .\n${individual("X")}:next a owl:ObjectProperty ; rdfs:label "next" ; :level 1 .
:uses a owl:ObjectProperty ; rdfs:label "uses" ; :level 1 .\n:ownedBy a owl:ObjectProperty ; rdfs:label "ownedBy" ; :level 1 .
:c1 :next :c2 . :r1 :uses :X . :W :ownedBy :X .\n`);
    expect(arrows(text)).toEqual(["W ownedBy X", "c1 next c2", "r1 uses X"]);
    expect(arrows(text, {})).toHaveLength(15);
  });

  it("a link that is drawn only from a later level gives its dot there", () => {
    const text = gridTtl(`:late a owl:ObjectProperty ; rdfs:label "late" ; :level 3 .\n:r1 :late :c1 .\n`);
    expect([1, 2, 3, 4].map((level) => gridAt(text, gridOf(1), level as Level)!.crossings.length)).toEqual([0, 0, 1, 1]);
  });
});

describe("order", () => {
  const listed = (list: string) => gridTtl(`:C owl:oneOf ( ${list} ) .\n`);

  it("AC-9 start order: the closed list, else the file", () => {
    expect(barsAt(listed(":c2 :c1"))?.[0]).toEqual(["c2", "c1"]);
    expect(barsAt(gridTtl(`${individual("a0", "C")}:W :consistsOf :a0 .\n`))?.[0]).toEqual(["c1", "c2", "a0"]);
  });

  it("parts that the closed list does not name follow it, in the order of the file", () => {
    expect(barsAt(listed(":c2"))?.[0]).toEqual(["c2", "c1"]);
  });

  it("a changed order comes first; new parts are last", () => {
    const choice = { columns: { class: C }, rows: { class: R, order: [r3, r1] } };
    expect(barsAt(gridTtl(), withGrid({}, 1, W, choice))?.[1]).toEqual(["r3", "r1", "r2"]);
  });

  it("AC-11 a part visible only from level 3 on is last there and missing at level 2", () => {
    const text = `${listed(":c3 :c2 :c1")}${individual("c3", "C", 3)}:W :consistsOf :c3 .\n`;
    expect(([1, 2, 3, 4] as Level[]).map((level) => barsAt(text, gridOf(2), level)?.[0])).toEqual([undefined, ["c2", "c1"], ["c2", "c1", "c3"], ["c2", "c1", "c3"]]);
  });
});

describe("the two classes", () => {
  it("offers every visible class with a part, the most parts first, ties by name; never the owner", () => {
    const graph = readText(gridTtl(`:B a owl:Class ; rdfs:label "B" ; :level 1 .\n:b1 a :B ; :level 1 . :b2 a :B ; :level 1 .\n:Late a owl:Class ; :level 3 .\n:l a :Late ; :level 1 .
:W :consistsOf :b1 , :b2 , :l .\n:own a :W ; :level 1 .\n`));
    expect(gridClasses(linksAt(graph, 1), W)).toEqual([{ key: R, label: "R", parts: 3 }, { key: `${G}B`, label: "B", parts: 2 }, { key: C, label: "C", parts: 2 }]);
    expect(gridClasses(linksAt(graph, 3), W).map((c) => c.parts)).toEqual([3, 2, 2, 1]);
  });

  it("AC-2 choosing the other direction's class swaps the two with their orders; another class drops the order", () => {
    const choice = { columns: { class: C, order: [c2, c1] }, rows: { class: R }, rank: 2 };
    expect(withAxisClass(choice, "columns", R)).toEqual({ columns: { class: R }, rows: { class: C, order: [c2, c1] }, rank: 2 });
    expect(withAxisClass(choice, "columns", `${G}B`)).toEqual({ ...choiceOf(`${G}B`, R), rank: 2 });
    expect(withAxisClass(choice, "columns", C)).toBe(choice);
  });
});
