// @vitest-environment jsdom
// T17: the diagram's keyboard while it has focus (spec 0002 FR-15, FR-23, X-3, X-6; AC-15, AC-25, AC-26;
// drawio-reference S25 - S31, E3, E6). Spec 0003 FR-7 (T7): Cmd/Ctrl+C is Copy for draw.io.
import { cleanup, fireEvent, render } from "@testing-library/preact";
import { choicesOf } from "../../support/frames.ts";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type DiagramNode, type Layout } from "../../../src/model/index.ts";
import { moveNodes } from "../../../src/layout/index.ts";
import { DiagramView } from "../../../src/ui/diagram/index.ts";
import { keyCommand } from "../../../src/ui/diagram/keys.ts";
import { RULES, ORTHOGONAL, routesOf } from "../../support/guide.ts";

const keys = ["A", "B", "C"];
const nodes: DiagramNode[] = keys.map((k) => ({ key: k, kind: "class", label: k, iri: k, level: 1 }));
const layout: Layout = {
  nodes: { A: { x: 0, y: 0, w: 100, h: 40 }, B: { x: 200, y: 0, w: 100, h: 40 }, C: { x: 400, y: 0, w: 100, h: 40 } },
  edges: {},
};
const key = (k: string, extra: Partial<KeyboardEvent> = {}) => ({ key: k, shiftKey: false, altKey: false, metaKey: false, ctrlKey: false, ...extra });

afterEach(cleanup);

function setup(selection: Parameters<typeof DiagramView>[0]["selection"], mac = true) {
  const onEdit = vi.fn<(edit: (l: Layout) => Layout) => void>();
  const onSelect = vi.fn();
  const onCopy = vi.fn();
  const utils = render(<DiagramView guide={ORTHOGONAL} graph={{ nodes, edges: [] }} layout={layout} selection={selection} onEdit={onEdit} onSelect={onSelect} onCopy={onCopy} mac={mac} />);
  return { ...utils, svg: utils.container.querySelector("svg")!, onEdit, onSelect, onCopy };
}

describe("keyCommand (pure)", () => {
  it("S25/S26: arrows nudge by 1 px, Shift+arrows by the grid size", () => {
    expect(keyCommand(key("ArrowRight"), true, 10)).toEqual({ type: "nudge", dx: 1, dy: 0 });
    expect(keyCommand(key("ArrowUp", { shiftKey: true }), true, 10)).toEqual({ type: "nudge", dx: 0, dy: -10 });
  });
  it("S27: Alt+arrow selects the nearest shape; E3/E6: Cmd+arrow and Alt+Shift+arrow do nothing", () => {
    expect(keyCommand(key("ArrowLeft", { altKey: true }), true, 10)).toEqual({ type: "nearest", direction: "left" });
    expect(keyCommand(key("ArrowLeft", { metaKey: true }), true, 10)).toEqual({ type: "swallow" });
    expect(keyCommand(key("ArrowLeft", { altKey: true, shiftKey: true }), true, 10)).toEqual({ type: "swallow" });
  });
  it("S29 - S31: Cmd+A, Cmd+Shift+A, Escape; Ctrl+A off macOS", () => {
    expect(keyCommand(key("a", { metaKey: true }), true, 10)).toEqual({ type: "selectAll" });
    expect(keyCommand(key("A", { metaKey: true, shiftKey: true }), true, 10)).toEqual({ type: "clear" });
    expect(keyCommand(key("a", { ctrlKey: true }), false, 10)).toEqual({ type: "selectAll" });
    expect(keyCommand(key("Escape"), true, 10)).toEqual({ type: "clear" });
  });
  it("E6: Delete, Backspace, Cmd+V/X/D are swallowed; Cmd+S and Cmd+Z are left to the app", () => {
    for (const k of [key("Delete"), key("Backspace"), key("v", { metaKey: true }), key("x", { metaKey: true }), key("d", { metaKey: true })]) {
      expect(keyCommand(k, true, 10)).toEqual({ type: "swallow" });
    }
    expect(keyCommand(key("s", { metaKey: true }), true, 10)).toBeUndefined();
    expect(keyCommand(key("z", { metaKey: true }), true, 10)).toBeUndefined();
  });
  it("spec 0003 FR-7: Cmd+C (macOS) / Ctrl+C (others) gives copy", () => {
    expect(keyCommand(key("c", { metaKey: true }), true, 10)).toEqual({ type: "copy" });
    expect(keyCommand(key("C", { metaKey: true, shiftKey: true }), true, 10)).toEqual({ type: "copy" });
    expect(keyCommand(key("c", { ctrlKey: true }), false, 10)).toEqual({ type: "copy" });
    expect(keyCommand(key("c", { ctrlKey: true }), true, 10)).toBeUndefined();
    expect(keyCommand(key("c"), true, 10)).toBeUndefined();
  });
});

describe("diagram keyboard (AC-15, AC-25, AC-26)", () => {
  it("AC-26: arrow then Shift+arrow move both selected shapes, one edit each", () => {
    const { svg, onEdit } = setup({ kind: "nodes", keys: ["A", "B"] });
    fireEvent.keyDown(svg, { key: "ArrowRight" });
    fireEvent.keyDown(svg, { key: "ArrowRight", shiftKey: true });
    expect(onEdit).toHaveBeenCalledTimes(2);
    expect(onEdit.mock.calls[0]![0](layout)).toEqual(moveNodes(layout, ["A", "B"], 1, 0, routesOf(RULES)));
    expect(onEdit.mock.calls[1]![0](layout)).toEqual(moveNodes(layout, ["A", "B"], 10, 0, routesOf(RULES)));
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

  it("AC-25: Delete, cut, paste and duplicate change nothing; Cmd+C only asks for a copy (spec 0003 FR-7, FR-8)", () => {
    const { svg, onEdit, onSelect, onCopy } = setup({ kind: "nodes", keys: ["A"] });
    for (const k of ["Delete", "Backspace"]) fireEvent.keyDown(svg, { key: k });
    for (const k of ["c", "v", "x", "d"]) fireEvent.keyDown(svg, { key: k, metaKey: true });
    expect(onEdit).not.toHaveBeenCalled();
    expect(onSelect).not.toHaveBeenCalled();
    expect(onCopy).toHaveBeenCalledTimes(1);
  });

  it("spec 0003 AC-6: Ctrl+C off macOS calls onCopy and its default is prevented", () => {
    const { svg, onCopy } = setup(undefined, false);
    const notCancelled = fireEvent.keyDown(svg, { key: "c", ctrlKey: true });
    expect(onCopy).toHaveBeenCalledTimes(1);
    expect(notCancelled).toBe(false);
  });

  it("spec 0003 edge case: Cmd+C while a drag is in progress does nothing", () => {
    const { svg, container, onCopy } = setup(undefined);
    fireEvent.pointerDown(container.querySelector('g.node[data-key="A"]')!, { button: 0, clientX: 10, clientY: 10, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 40, clientY: 30, pointerId: 1 });
    fireEvent.keyDown(svg, { key: "c", metaKey: true });
    expect(onCopy).not.toHaveBeenCalled();
    fireEvent.pointerUp(window, { clientX: 40, clientY: 30, pointerId: 1 });
    fireEvent.keyDown(svg, { key: "c", metaKey: true });
    expect(onCopy).toHaveBeenCalledTimes(1);
  });

  it("keys pressed outside the diagram (e.g. in the source pane) are ignored", () => {
    const { onSelect, onCopy } = setup({ kind: "nodes", keys: ["A"] });
    fireEvent.keyDown(document.body, { key: "a", metaKey: true });
    fireEvent.keyDown(document.body, { key: "c", metaKey: true });
    expect(onSelect).not.toHaveBeenCalled();
    expect(onCopy).not.toHaveBeenCalled();
  });
});

describe("frames and the keyboard (spec 0006 FR-9)", () => {
  it("nudging a frame moves its members", async () => {
    const { visibleGraph } = await import("../../../src/model/index.ts");
    const fnodes: DiagramNode[] = ["F", "M"].map((k) => ({ key: k, kind: "individual", label: k, iri: k, level: 1 }));
    const graph = visibleGraph({ nodes: fnodes, edges: [{ key: "assertion F has M", kind: "assertion", source: "F", target: "M", predicate: "has", label: "has", definedBy: "F" }] }, 4, choicesOf(1, { F: ["M"] }));
    const flayout: Layout = { nodes: { F: { x: 0, y: 0, w: 300, h: 200 }, M: { x: 40, y: 40, w: 80, h: 32 } }, edges: {}, frames: ["F"] };
    const onEdit = vi.fn<(edit: (l: Layout) => Layout) => void>();
    const { container } = render(<DiagramView guide={ORTHOGONAL} graph={graph} layout={flayout} selection={{ kind: "nodes", keys: ["F"] }} onEdit={onEdit} onSelect={() => undefined} mac />);
    fireEvent.keyDown(container.querySelector("svg")!, { key: "ArrowDown", shiftKey: true });
    const result = onEdit.mock.calls[0]![0](flayout);
    expect(result.nodes.F).toMatchObject({ x: 0, y: 10 });
    expect(result.nodes.M).toMatchObject({ x: 40, y: 50 });
  });
});


describe("grid from the design guide (spec 0007 FR-7)", () => {
  it("Shift+arrow nudges by the guide's grid step", () => {
    expect(keyCommand({ key: "ArrowRight", shiftKey: true, altKey: false, metaKey: false, ctrlKey: false }, true, 25)).toEqual({ type: "nudge", dx: 25, dy: 0 });
  });
});
