import { describe, expect, it } from "vitest";
import { applyEdit, autoLayoutSession, canRedo, canUndo, redo, undo, currentLayout } from "../../../src/session/index.ts";
import { NS, measure, opened } from "./helpers.ts";
import { VARIANT_B, RULES } from "../../support/guide.ts";
import { moveLabel, moveNode, plainContext } from "../../support/edits.ts";

describe("undo / redo (FR-14)", () => {
  it("4 undos return to start, 4 redos to the end", async () => {
    let s = await opened();
    const start = currentLayout(s);
    const edge = Object.keys(currentLayout(s).edges).find((k) => currentLayout(s).edges[k]!.label)!;
    s = applyEdit(s, (l) => moveNode(l, `${NS}Dashboard`, 40, 30, plainContext(RULES)));
    s = applyEdit(s, (l) => moveNode(l, `${NS}TDS`, 0, 25, plainContext(RULES)));
    s = applyEdit(s, (l) => moveLabel(l, edge, 10, 10));
    s = await autoLayoutSession(s, { guide: VARIANT_B, measure: (t) => t.length * 9 });
    const end = currentLayout(s);
    expect(end).not.toEqual(start);
    for (let i = 0; i < 4; i++) s = undo(s, { guide: VARIANT_B, measure });
    expect(currentLayout(s)).toEqual(start);
    expect(canUndo(s)).toBe(false);
    for (let i = 0; i < 4; i++) s = redo(s, { guide: VARIANT_B, measure });
    expect(currentLayout(s)).toEqual(end);
    expect(canRedo(s)).toBe(false);
  });

  it("an edit after undo clears the redo stack", async () => {
    let s = await opened();
    s = applyEdit(s, (l) => moveNode(l, `${NS}Dashboard`, 40, 30, plainContext(RULES)));
    s = undo(s, { guide: VARIANT_B, measure });
    expect(canRedo(s)).toBe(true);
    s = applyEdit(s, (l) => moveNode(l, `${NS}TDS`, 10, 10, plainContext(RULES)));
    expect(canRedo(s)).toBe(false);
  });

  it("an edit that changes nothing is not an undo step", async () => {
    let s = await opened();
    s = applyEdit(s, (l) => l);
    expect(canUndo(s)).toBe(false);
  });

  it("undo and redo at the ends do nothing", async () => {
    const s = await opened();
    expect(undo(s, { guide: VARIANT_B, measure })).toBe(s);
    expect(redo(s, { guide: VARIANT_B, measure })).toBe(s);
  });

  it("auto-layout replaces every position and is one undo step", async () => {
    let s = await opened();
    s = applyEdit(s, (l) => moveNode(l, `${NS}Dashboard`, 400, 300, plainContext(RULES)));
    const moved = currentLayout(s);
    s = await autoLayoutSession(s, { guide: VARIANT_B, measure });
    expect(currentLayout(s).nodes[`${NS}Dashboard`]).not.toEqual(moved.nodes[`${NS}Dashboard`]);
    expect(currentLayout(undo(s, { guide: VARIANT_B, measure }))).toEqual(moved);
  });
});
