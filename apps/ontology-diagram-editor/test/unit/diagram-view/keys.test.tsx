// @vitest-environment jsdom
// T17: the diagram's keyboard while it has focus (spec 0002 FR-15, FR-23, X-3, X-6; AC-15, AC-25, AC-26;
// drawio-reference S25 - S31, E3, E6).
import { cleanup, fireEvent, render } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type DiagramNode, type Layout } from "../../../src/model/index.ts";
import { moveNodes } from "../../../src/layout/index.ts";
import { DiagramView } from "../../../src/ui/diagram/index.ts";
import { keyCommand } from "../../../src/ui/diagram/keys.ts";

const keys = ["A", "B", "C"];
const nodes: DiagramNode[] = keys.map((k) => ({ key: k, kind: "class", label: k, iri: k, level: 1 }));
const layout: Layout = {
  nodes: { A: { x: 0, y: 0, w: 100, h: 40 }, B: { x: 200, y: 0, w: 100, h: 40 }, C: { x: 400, y: 0, w: 100, h: 40 } },
  edges: {},
};
const key = (k: string, extra: Partial<KeyboardEvent> = {}) => ({ key: k, shiftKey: false, altKey: false, metaKey: false, ctrlKey: false, ...extra });

afterEach(cleanup);

function setup(selection: Parameters<typeof DiagramView>[0]["selection"]) {
  const onEdit = vi.fn<(edit: (l: Layout) => Layout) => void>();
  const onSelect = vi.fn();
  const utils = render(<DiagramView graph={{ nodes, edges: [] }} layout={layout} selection={selection} onEdit={onEdit} onSelect={onSelect} mac />);
  return { ...utils, svg: utils.container.querySelector("svg")!, onEdit, onSelect };
}

describe("keyCommand (pure)", () => {
  it("S25/S26: arrows nudge by 1 px, Shift+arrows by the grid size", () => {
    expect(keyCommand(key("ArrowRight"), true)).toEqual({ type: "nudge", dx: 1, dy: 0 });
    expect(keyCommand(key("ArrowUp", { shiftKey: true }), true)).toEqual({ type: "nudge", dx: 0, dy: -10 });
  });
  it("S27: Alt+arrow selects the nearest shape; E3/E6: Cmd+arrow and Alt+Shift+arrow do nothing", () => {
    expect(keyCommand(key("ArrowLeft", { altKey: true }), true)).toEqual({ type: "nearest", direction: "left" });
    expect(keyCommand(key("ArrowLeft", { metaKey: true }), true)).toEqual({ type: "swallow" });
    expect(keyCommand(key("ArrowLeft", { altKey: true, shiftKey: true }), true)).toEqual({ type: "swallow" });
  });
  it("S29 - S31: Cmd+A, Cmd+Shift+A, Escape; Ctrl+A off macOS", () => {
    expect(keyCommand(key("a", { metaKey: true }), true)).toEqual({ type: "selectAll" });
    expect(keyCommand(key("A", { metaKey: true, shiftKey: true }), true)).toEqual({ type: "clear" });
    expect(keyCommand(key("a", { ctrlKey: true }), false)).toEqual({ type: "selectAll" });
    expect(keyCommand(key("Escape"), true)).toEqual({ type: "clear" });
  });
  it("E6: Delete, Backspace, Cmd+C/V/X/D are swallowed; Cmd+S and Cmd+Z are left to the app", () => {
    for (const k of [key("Delete"), key("Backspace"), key("c", { metaKey: true }), key("v", { metaKey: true }), key("x", { metaKey: true }), key("d", { metaKey: true })]) {
      expect(keyCommand(k, true)).toEqual({ type: "swallow" });
    }
    expect(keyCommand(key("s", { metaKey: true }), true)).toBeUndefined();
    expect(keyCommand(key("z", { metaKey: true }), true)).toBeUndefined();
  });
});

describe("diagram keyboard (AC-15, AC-25, AC-26)", () => {
  it("AC-26: arrow then Shift+arrow move both selected shapes, one edit each", () => {
    const { svg, onEdit } = setup({ kind: "nodes", keys: ["A", "B"] });
    fireEvent.keyDown(svg, { key: "ArrowRight" });
    fireEvent.keyDown(svg, { key: "ArrowRight", shiftKey: true });
    expect(onEdit).toHaveBeenCalledTimes(2);
    expect(onEdit.mock.calls[0]![0](layout)).toEqual(moveNodes(layout, ["A", "B"], 1, 0));
    expect(onEdit.mock.calls[1]![0](layout)).toEqual(moveNodes(layout, ["A", "B"], 10, 0));
  });

  it("S28: arrows without selected shapes move nothing", () => {
    const { svg, onEdit } = setup(undefined);
    fireEvent.keyDown(svg, { key: "ArrowRight", shiftKey: true });
    expect(onEdit).not.toHaveBeenCalled();
  });

  it("AC-15: Cmd+A selects every drawn shape; Escape clears; Alt+arrow moves to the nearest", () => {
    const { svg, onSelect } = setup({ kind: "nodes", keys: ["A"] });
    fireEvent.keyDown(svg, { key: "a", metaKey: true });
    expect(onSelect).toHaveBeenLastCalledWith({ kind: "nodes", keys: ["A", "B", "C"] });
    fireEvent.keyDown(svg, { key: "Escape" });
    expect(onSelect).toHaveBeenLastCalledWith(undefined);
    fireEvent.keyDown(svg, { key: "ArrowRight", altKey: true });
    expect(onSelect).toHaveBeenLastCalledWith({ kind: "nodes", keys: ["B"] });
  });

  it("AC-25: Delete, copy, paste and duplicate change nothing", () => {
    const { svg, onEdit, onSelect } = setup({ kind: "nodes", keys: ["A"] });
    for (const k of ["Delete", "Backspace"]) fireEvent.keyDown(svg, { key: k });
    for (const k of ["c", "v", "d"]) fireEvent.keyDown(svg, { key: k, metaKey: true });
    expect(onEdit).not.toHaveBeenCalled();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("keys pressed outside the diagram (e.g. in the source pane) are ignored", () => {
    const { onSelect } = setup({ kind: "nodes", keys: ["A"] });
    fireEvent.keyDown(document.body, { key: "a", metaKey: true });
    expect(onSelect).not.toHaveBeenCalled();
  });
});
