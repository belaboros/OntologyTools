// The selection of the app and of DiagramEditor, and the nearest shape (spec 0002 FR-15; drawio-reference S27).
// The rules of clicks and the rubberband are the package's; the app only passes them on.
import { describe, expect, it } from "vitest";
import { fromEditor, nearest, shapesSelection, toEditor } from "../../../src/ui/diagram/selection.ts";
import type { DiagramSelection } from "../../../src/ui/diagram/types.ts";

const nodes = (...keys: string[]): DiagramSelection => ({ kind: "nodes", keys });
const boxes = {
  A: { x: 0, y: 0, w: 100, h: 40 },
  B: { x: 200, y: 0, w: 100, h: 40 },
  C: { x: 400, y: 0, w: 100, h: 40 },
};

describe("the selection and the editor's (spec 0025 FR-2)", () => {
  it("shapes, an arrow and nothing survive the way there and back", () => {
    for (const selection of [nodes("A", "B"), { kind: "edge", key: "e" } as const, undefined]) expect(fromEditor(toEditor(selection))).toEqual(selection);
  });

  it("no shapes is no selection", () => {
    expect(shapesSelection([])).toBeUndefined();
    expect(fromEditor({ kind: "shapes", ids: [] })).toBeUndefined();
  });

  it("a crossing, which the editor doesn't know, selects nothing in it", () => {
    expect(toEditor({ kind: "crossing", grid: "W", column: "c", row: "r" })).toBeUndefined();
  });
});

describe("nearest (S27)", () => {
  it("the nearest shape in the direction, or the selection if there is none", () => {
    expect(nearest(nodes("A"), "right", boxes)).toEqual(nodes("B"));
    expect(nearest(nodes("B"), "left", boxes)).toEqual(nodes("A"));
    expect(nearest(nodes("A"), "left", boxes)).toEqual(nodes("A"));
    expect(nearest(undefined, "right", boxes)).toBeUndefined();
  });

  it("starts from the last selected shape", () => {
    expect(nearest(nodes("A", "B"), "right", boxes)).toEqual(nodes("C"));
  });
});
