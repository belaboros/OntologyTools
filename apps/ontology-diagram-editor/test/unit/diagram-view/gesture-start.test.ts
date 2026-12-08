// T15: which gesture a press starts (drawio-reference S7, S13 - S16, S33 - S37, E6, E7), as a table.
import { describe, expect, it } from "vitest";
import { autoScrollStep, startGesture, type Press } from "../../../src/ui/diagram/gesture-start.ts";
import { NO_MODS } from "../../../src/ui/diagram/selection.ts";

const node = (key: string) => ({ kind: "node", key }) as const;
const bg = { kind: "background" } as const;
const base: Press = { target: bg, button: 0, mods: NO_MODS, ctrl: false, space: false, mac: true, selected: ["A", "B"] };
const press = (p: Partial<Press>): Press => ({ ...base, ...p });
const shift = { ...NO_MODS, shift: true };
const cmd = { ...NO_MODS, toggle: true };
const alt = { ...NO_MODS, alt: true };

const table: [string, Partial<Press>, unknown][] = [
  ["S1 left on empty canvas: rubberband (full containment), click clears", {}, { kind: "rubberband", rule: "contain", click: { type: "clickEmpty", mods: NO_MODS } }],
  ["S6 Alt on empty canvas: intersect rubberband", { mods: alt }, { kind: "rubberband", rule: "intersect", click: { type: "clickEmpty", mods: alt } }],
  ["S7 Alt on a shape: rubberband instead of a move; a click selects the shape behind", { target: node("A"), mods: alt }, { kind: "rubberband", rule: "intersect", click: "behind" }],
  ["S13/S14 on a selected shape: moves the selection; a click selects it alone", { target: node("A") }, { kind: "move", keys: ["A", "B"], click: { type: "clickShape", key: "A", mods: NO_MODS } }],
  ["S15 on an unselected shape: selects it alone on press and moves it", { target: node("C") }, { kind: "move", keys: ["C"], onPress: { type: "clickShape", key: "C", mods: NO_MODS } }],
  ["S16 Shift on an unselected shape: adds it on press, moves all", { target: node("C"), mods: shift }, { kind: "move", keys: ["A", "B", "C"], onPress: { type: "clickShape", key: "C", mods: shift } }],
  ["S11 Shift on a selected shape: moves; a click toggles it out", { target: node("B"), mods: shift }, { kind: "move", keys: ["A", "B"], click: { type: "clickShape", key: "B", mods: shift } }],
  ["E6 Cmd on a shape: no move, acts as Cmd+click", { target: node("C"), mods: cmd }, { kind: "click", click: { type: "clickShape", key: "C", mods: cmd } }],
  ["S33 Space+drag on a shape pans", { target: node("A"), space: true }, { kind: "pan" }],
  ["S34 right button pans", { button: 2 }, { kind: "pan" }],
  ["S35 middle button pans", { target: node("A"), button: 1 }, { kind: "pan" }],
  ["S36 Ctrl+left on macOS pans", { ctrl: true }, { kind: "pan" }],
  ["S37 Alt+Shift from empty canvas moves the selection", { mods: { ...NO_MODS, alt: true, shift: true } }, { kind: "move", keys: ["A", "B"] }],
  ["S37 with nothing selected does nothing", { mods: { ...NO_MODS, alt: true, shift: true }, selected: [] }, { kind: "none" }],
  ["E7 Cmd+Shift+Alt drag does nothing", { mods: { shift: true, toggle: true, alt: true } }, { kind: "none" }],
  ["segment handle drags the segment", { target: { kind: "segment", key: "e", index: 1, horizontal: true } }, { kind: "segment", key: "e", index: 1, horizontal: true, click: { type: "clickEdge", key: "e" } }],
  ["label drags the label", { target: { kind: "label", key: "e" } }, { kind: "label", key: "e", click: { type: "clickEdge", key: "e" } }],
  ["X-2 an edge is only clicked, never dragged", { target: { kind: "edge", key: "e" } }, { kind: "click", click: { type: "clickEdge", key: "e" } }],
  ["spec 0023 FR-1 an end handle drags the end", { target: { kind: "end", key: "e", end: "source" } }, { kind: "end", key: "e", end: "source", click: { type: "clickEdge", key: "e" } }],
  ["spec 0023 an end handle drags the end with straight lines and with Alt too", { target: { kind: "end", key: "e", end: "target" }, straight: true, mods: alt }, { kind: "end", key: "e", end: "target", click: { type: "clickEdge", key: "e" } }],
  ["spec 0023 a right-button press on an end handle pans", { target: { kind: "end", key: "e", end: "target" }, button: 2 }, { kind: "pan" }],
  ["spec 0006 FR-10 a resize handle resizes the frame; a click keeps it selected", { target: { kind: "resize", key: "A", handle: "se" } }, { kind: "resize", key: "A", handle: "se", click: { type: "clickShape", key: "A", mods: NO_MODS } }],
  ["spec 0006 FR-10 Shift on a resize handle still resizes", { target: { kind: "resize", key: "A", handle: "n" }, mods: shift }, { kind: "resize", key: "A", handle: "n", click: { type: "clickShape", key: "A", mods: NO_MODS } }],
  ["spec 0006 a right-button press on a resize handle pans", { target: { kind: "resize", key: "A", handle: "w" }, button: 2 }, { kind: "pan" }],
];

const dot = { kind: "crossing", grid: "W", column: "c", row: "r" } as const;
const clickDot = { type: "clickCrossing", grid: "W", column: "c", row: "r" };
const gridTable: [string, Partial<Press>, unknown][] = [
  ["a bar starts like any shape: it is selected on press, and moving it moves its grid", { target: node("c") }, { kind: "move", keys: ["c"], onPress: { type: "clickShape", key: "c", mods: NO_MODS } }],
  ["a dot: dragging moves the grid, a click selects the crossing", { target: dot }, { kind: "move", keys: ["W"], click: clickDot }],
  ["a dot of a selected grid moves the whole selection", { target: dot, selected: ["W", "A"] }, { kind: "move", keys: ["W", "A"], click: clickDot }],
  ["Shift or Cmd on a dot only clicks it: a dot is selected alone, as an edge", { target: dot, mods: shift }, { kind: "click", click: clickDot }],
  ["Cmd on a dot", { target: dot, mods: cmd }, { kind: "click", click: clickDot }],
  ["Alt+click on a dot selects the shape behind the row: the column", { target: dot, mods: alt }, { kind: "rubberband", rule: "intersect", click: "behind" }],
  ["the right button on a dot pans", { target: dot, button: 2 }, { kind: "pan" }],
];

describe("AC-10 bar and dot (spec 0021 FR-5, FR-10)", () => {
  it.each(gridTable)("%s", (_name, p, expected) => {
    expect(startGesture(press(p))).toEqual(expected);
  });
});

describe("gesture start conditions (spec 0002 FR-13, FR-16, FR-18, FR-22)", () => {
  it.each(table)("%s", (_name, p, expected) => {
    expect(startGesture(press(p))).toEqual(expected);
  });

  it("Ctrl+left is not a pan trigger off macOS, where Ctrl is the toggle key", () => {
    expect(startGesture(press({ ctrl: true, mac: false, mods: cmd }))).toMatchObject({ kind: "rubberband" });
  });
});

describe("auto-scroll near the edge (S24, Q32)", () => {
  const rect = { left: 100, top: 100, width: 400, height: 300 };
  it("scrolls toward the edge the pointer is near, nothing in the middle", () => {
    expect(autoScrollStep(rect, [300, 250])).toEqual([0, 0]);
    expect(autoScrollStep(rect, [495, 250])[0]).toBeLessThan(0);
    expect(autoScrollStep(rect, [300, 102])[1]).toBeGreaterThan(0);
    expect(autoScrollStep(rect, [600, 250])[0]).toBeLessThan(0);
  });
  it("does nothing for a pane without size", () => {
    expect(autoScrollStep({ left: 0, top: 0, width: 0, height: 0 }, [5, 5])).toEqual([0, 0]);
  });
});
