// T14: the draw.io selection rules (drawio-reference S1 - S13, S27 - S32, S44; X-1).
import { describe, expect, it } from "vitest";
import { nextSelection, NO_MODS, type Mods } from "../../../src/ui/diagram/selection.ts";
import type { DiagramSelection } from "../../../src/ui/diagram/types.ts";

const nodes = (...keys: string[]): DiagramSelection => ({ kind: "nodes", keys });
const shift: Mods = { ...NO_MODS, shift: true };
const cmd: Mods = { ...NO_MODS, toggle: true };
const boxes = {
  A: { x: 0, y: 0, w: 100, h: 40 },
  B: { x: 200, y: 0, w: 100, h: 40 },
  C: { x: 400, y: 0, w: 100, h: 40 },
};

describe("selection reducer (spec 0002 FR-13 - FR-15)", () => {
  it("S1/S2: a rubberband without modifiers replaces the selection with the caught shapes only", () => {
    expect(nextSelection(undefined, { type: "rubberband", keys: ["A", "B"], mods: NO_MODS })).toEqual(nodes("A", "B"));
    expect(nextSelection(nodes("A"), { type: "rubberband", keys: ["B", "C"], mods: NO_MODS })).toEqual(nodes("B", "C"));
  });

  it("S3/S4: Shift or Cmd with a rubberband toggles each caught shape", () => {
    expect(nextSelection(nodes("A", "B"), { type: "rubberband", keys: ["B", "C"], mods: shift })).toEqual(nodes("A", "C"));
    expect(nextSelection(nodes("A"), { type: "rubberband", keys: ["B"], mods: cmd })).toEqual(nodes("A", "B"));
    expect(nextSelection(nodes("A"), { type: "rubberband", keys: ["A"], mods: shift })).toBeUndefined();
  });

  it("E1: a rubberband that catches no shape selects nothing (edges never)", () => {
    expect(nextSelection(nodes("A"), { type: "rubberband", keys: [], mods: NO_MODS })).toBeUndefined();
  });

  it("S8/S9: clicking empty canvas clears; with Shift it keeps the selection", () => {
    expect(nextSelection(nodes("A", "B"), { type: "clickEmpty", mods: NO_MODS })).toBeUndefined();
    expect(nextSelection(nodes("A", "B"), { type: "clickEmpty", mods: shift })).toEqual(nodes("A", "B"));
  });

  it("S10/S13: a plain click selects only that shape", () => {
    expect(nextSelection(nodes("A"), { type: "clickShape", key: "B", mods: NO_MODS })).toEqual(nodes("B"));
    expect(nextSelection(nodes("A", "B"), { type: "clickShape", key: "A", mods: NO_MODS })).toEqual(nodes("A"));
  });

  it("S11/S12: Shift+click and Cmd+click toggle a shape", () => {
    const added = nextSelection(nodes("A"), { type: "clickShape", key: "B", mods: shift });
    expect(added).toEqual(nodes("A", "B"));
    expect(nextSelection(added, { type: "clickShape", key: "B", mods: shift })).toEqual(nodes("A"));
    expect(nextSelection(nodes("A"), { type: "clickShape", key: "B", mods: cmd })).toEqual(nodes("A", "B"));
  });

  it("X-1: clicking an edge selects only that edge; Shift+click on a shape after an edge starts a shape selection", () => {
    expect(nextSelection(nodes("A", "B"), { type: "clickEdge", key: "e" })).toEqual({ kind: "edge", key: "e" });
    expect(nextSelection({ kind: "edge", key: "e" }, { type: "clickShape", key: "A", mods: shift })).toEqual(nodes("A"));
  });

  it("S29/S30/S31: Cmd+A selects every visible shape; Cmd+Shift+A and Escape clear", () => {
    expect(nextSelection(nodes("A"), { type: "selectAll", keys: ["A", "B", "C"] })).toEqual(nodes("A", "B", "C"));
    expect(nextSelection(nodes("A"), { type: "selectAll", keys: [] })).toBeUndefined();
    expect(nextSelection(nodes("A", "B"), { type: "clear" })).toBeUndefined();
  });

  it("S27: Alt+Arrow selects the nearest shape in that direction", () => {
    expect(nextSelection(nodes("A"), { type: "nearest", direction: "right", boxes })).toEqual(nodes("B"));
    expect(nextSelection(nodes("B"), { type: "nearest", direction: "left", boxes })).toEqual(nodes("A"));
    expect(nextSelection(nodes("A"), { type: "nearest", direction: "left", boxes })).toEqual(nodes("A"));
    expect(nextSelection(undefined, { type: "nearest", direction: "right", boxes })).toBeUndefined();
  });
});
