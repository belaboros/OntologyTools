// Spec 0021 FR-1, FR-2, FR-9, FR-12, FR-14: the grid commands of the session.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { boxKinds, frameOf, type Box } from "../../../src/model/index.ts";
import { applyEdit, autoLayoutSession, convertGridToShape, convertToFrame, convertToGrid, convertToShape, currentLayout, moveBar, openSession, select, setGridClass, setMember, showLevel, visibleAt, type SessionState } from "../../../src/session/index.ts";
import { C, c1, c2, G, individual, R, r1, r2, r3, VIA, W } from "../../support/grids.ts";
import { budget } from "../../support/perf-budget.ts";
import { options } from "./frame-helpers.ts";
import { bars, box, makeGreyGrid, makeGrid, openGrid } from "./grid-helpers.ts";

const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const ALL = [c1, c2, r1, r2, r3];
const P = `${G}P`;
const IN_P = `${VIA}${individual("P")}:P :hosts :W , :c1 , :r1 .\n`;

/** Every arrow drawn at the shown level has a route. */
const routesMatch = (s: SessionState) => expect(Object.keys(currentLayout(s).edges).sort()).toEqual(visibleAt(s).edges.map((e) => e.key).sort());

describe("convert to a grid", () => {
  it("keeps the corner, hides the arrows and moves no other shape", async () => {
    const X = `${G}X`;
    const before = await openGrid(1, individual("X"));
    const s = makeGrid(before);
    expect(bars(s)).toEqual([["c1", "c2"], ["r1", "r2", "r3"]]);
    expect(box(s, W)).toMatchObject({ x: box(before, W).x, y: box(before, W).y });
    expect(box(s, X)).toEqual(box(before, X));
    expect(visibleAt(s).edges).toEqual([]);
    routesMatch(s);
  });

  it("refuses what the panel would not offer", async () => {
    const s = await openGrid(1, IN_P);
    const refused = (state: SessionState, owner: string, columns = C, rows = R) => expect(convertToGrid(state, { owner, columns, rows }, options)).toBe(state);
    refused(s, W, C, C);
    refused(s, W, C, P);
    refused(s, c1);
    refused(makeGrid(s), W);
    refused(convertToFrame(s, W, options), W);
  });

  it("an arrow that converting hides is no longer selected", async () => {
    const start = await openGrid(1);
    const edge = visibleAt(start).edges[0]!.key;
    expect(makeGrid(select(start, { kind: "edge", key: edge })).selection).toBeUndefined();
    expect(makeGrid(select(start, { kind: "nodes", keys: [W] })).selection).toEqual({ kind: "nodes", keys: [W] });
  });
});

describe("change a grid", () => {
  it("AC-2 swap", async () => {
    const s = setGridClass(makeGrid(await openGrid(1)), { owner: W, axis: "columns", class: R }, options);
    expect(bars(s)).toEqual([["r1", "r2", "r3"], ["c1", "c2"]]);
    expect(setGridClass(s, { owner: W, axis: "columns", class: R }, options)).toBe(s);
  });

  it("another class: the former bars become shapes", async () => {
    const s = makeGrid(await openGrid(1, `:D a owl:Class ; rdfs:label "D" ; :level 1 .\n${individual("d", "D")}:W :consistsOf :d .\n`));
    const next = setGridClass(s, { owner: W, axis: "rows", class: `${G}D` }, options);
    expect(bars(next)).toEqual([["c1", "c2"], ["d"]]);
    expect([r1, r2, r3].map((k) => boxKinds(currentLayout(next)).get(k))).toEqual(["shape", "shape", "shape"]);
    routesMatch(next);
    expect(setGridClass(s, { owner: W, axis: "rows", class: W }, options)).toBe(s);
  });

  it("moves a row earlier or later, and not past the ends", async () => {
    let s = makeGrid(await openGrid(1));
    s = moveBar(s, { owner: W, bar: r3, by: -1 }, options);
    expect(bars(s)![1]).toEqual(["r1", "r3", "r2"]);
    s = moveBar(s, { owner: W, bar: r1, by: 1 }, options);
    expect(bars(s)![1]).toEqual(["r3", "r1", "r2"]);
    expect(moveBar(s, { owner: W, bar: r3, by: -1 }, options)).toBe(s);
    expect(moveBar(s, { owner: W, bar: r2, by: 1 }, options)).toBe(s);
    expect(s.frames[1]!.grids![W]).toEqual({ classShapes: true, columns: { class: C }, rows: { class: R, order: [r3, r1, r2] } });
  });

  it("a part that is in a frame for now keeps its place in the order", async () => {
    let s = makeGrid(await openGrid(2, IN_P));
    s = moveBar(s, { owner: W, bar: r1, by: 1 }, options); // r2 r1 r3
    s = setMember(convertToFrame(await showLevel(s, 1, options), P, options), { frame: P, member: r1, inside: true }, options);
    s = moveBar(await showLevel(s, 2, options), { owner: W, bar: r3, by: -1 }, options);
    expect(bars(s)![1]).toEqual(["r3", "r2"]);
    expect(s.frames[2]!.grids![W]!.rows.order).toEqual([r3, r1, r2]);
  });
});

describe("AC-2 convert to a shape", () => {
  it("in a crowded layout", async () => {
    // 24 more shapes in a ring close around the grid, where the former bars would go first.
    const names = Array.from({ length: 24 }, (_, i) => `n${i}`);
    const made = makeGreyGrid(await openGrid(1, names.map((n) => individual(n)).join("")));
    const w = box(made, W);
    const around = names.map((n, i) => {
      const [side, at] = [i % 4, Math.floor(i / 4)];
      const along = side < 2 ? w.x - 170 + at * 160 : w.y - 70 + at * 60;
      const spots: [number, number][] = [[along, w.y - 130], [along, w.y + w.h + 80], [w.x - 340, along], [w.x + w.w + 190, along]];
      const [x, y] = spots[side]!;
      return [G + n, { ...box(made, G + n), x, y }] as const;
    });
    const far = [C, R].map((k, i) => [k, { ...box(made, k), x: w.x + 4000, y: i * 100 }] as const);
    const grid = applyEdit(made, (l) => ({ ...l, nodes: { ...l.nodes, ...Object.fromEntries([...around, ...far]) } }));
    const s = convertGridToShape(grid, W, options);
    expect([...new Set(boxKinds(currentLayout(s)).values())]).toEqual(["shape"]);
    expect(box(s, W)).toMatchObject({ x: box(grid, W).x, y: box(grid, W).y });
    for (const key of [C, R, ...names.map((n) => G + n)]) expect(box(s, key), key).toEqual(box(grid, key));
    for (const bar of ALL) for (const [key, other] of Object.entries(currentLayout(s).nodes)) if (key !== bar) expect(overlaps(box(s, bar), other), `${bar} ${key}`).toBe(false);
    expect(visibleAt(s).edges).toHaveLength(10);
    routesMatch(s);
    expect(convertGridToShape(s, W, options)).toBe(s);
  });

  it("with the grid inside a frame", async () => {
    const framed = setMember(convertToFrame(await openGrid(1, IN_P), P, options), { frame: P, member: W, inside: true }, options);
    const grid = makeGrid(framed);
    expect(visibleAt(grid).frames.parent.get(W)).toBe(P);
    const s = convertGridToShape(grid, W, options);
    expect(visibleAt(s).frames.parent.get(W)).toBe(P);
    expect(box(s, P)).toEqual(box(grid, P));
    for (const bar of ALL) expect(overlaps(box(s, bar), box(s, P)), bar).toBe(false);
  });
});

describe("AC-12 bars, grids and frames", () => {
  it("a bar or a grid can't become a frame, and a bar can't be put in one; a grid can", async () => {
    const s = convertToFrame(makeGrid(await openGrid(1, IN_P)), P, options);
    expect(convertToFrame(s, c1, options)).toBe(s);
    expect(convertToFrame(s, W, options)).toBe(s);
    expect(setMember(s, { frame: P, member: c1, inside: true }, options)).toBe(s);
    const inside = setMember(s, { frame: P, member: W, inside: true }, options);
    expect(visibleAt(inside).frames.parent.get(W)).toBe(P);
  });

  it("other frame commands of the level leave its grids alone", async () => {
    const s = convertToFrame(makeGrid(await openGrid(1, IN_P)), P, options);
    expect(s.frames[1]!.grids![W]).toBeDefined();
    expect(convertToShape(s, P, options).frames[1]!.grids![W]).toBeDefined();
  });

  it("the second grid of a level gets a rank", async () => {
    const s = makeGrid(makeGrid(await openGrid(1, `${individual("V")}:V :consistsOf :c1 , :r1 , :c9 .\n${individual("c9", "C")}`)), `${G}V`);
    expect(s.frames[1]!.grids![`${G}V`]!.rank).toBe(2);
    expect([bars(s)?.[0], bars(s, 1, `${G}V`)]).toEqual([["c1", "c2"], [["c9"], []]]);
  });
});

describe("auto-layout and speed", () => {
  it("AC-10 auto-layout of the session keeps the size of the grid", async () => {
    const grid = makeGrid(await openGrid(1));
    const ls = grid.levels[1]!;
    const wide: SessionState = { ...grid, levels: { ...grid.levels, 1: { ...ls, layout: { ...ls.layout, nodes: { ...ls.layout.nodes, [W]: { ...box(grid, W), w: 1000 } } } } } };
    expect(box(await autoLayoutSession(wide, options), W).w).toBe(1000);
  });

  it("convert at level 1 of acme-v5 with four levels within budget(200)", async () => {
    const acme = readFileSync(new URL("../../fixtures/acme-v5.owl.ttl", import.meta.url), "utf8");
    const N = "http://analytical.platform.acme.org#";
    const bars = ["K1", "K2"].map((k) => `:${k} a owl:Class ; :level 1 .\n${[1, 2, 3, 4].map((n) => `:${k}_${n} a owl:NamedIndividual , :${k} ; :level 1 .\n:Whole :hasPart :${k}_${n} .\n`).join("")}`);
    const whole = `\n:Whole a owl:NamedIndividual ; :level 1 .\n:hasPart a owl:ObjectProperty ; :level 1 .\n${bars.join("")}`;
    let s = await openSession({ path: "x", text: acme + whole }, options);
    for (const level of [2, 3, 4, 1] as const) s = await showLevel(s, level, options);
    expect([s.level, Object.keys(s.levels)]).toEqual([1, ["1", "2", "3", "4"]]);
    const start = performance.now();
    const next = convertToGrid(s, { owner: `${N}Whole`, columns: `${N}K1`, rows: `${N}K2` }, options);
    expect(performance.now() - start).toBeLessThan(budget(200));
    for (const level of [1, 2, 3, 4] as const) expect(frameOf(visibleAt(next, level).frames, `${N}Whole`)?.grid?.columns.length, String(level)).toBe(4);
  });
});
