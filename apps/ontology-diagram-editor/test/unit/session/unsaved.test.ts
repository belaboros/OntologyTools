import { describe, expect, it } from "vitest";
import { serializeLayout } from "../../../src/codec/index.ts";
import { applyEdit, isUnsaved, layoutText, markSaved, saveFailed, select, undo, currentLayout } from "../../../src/session/index.ts";
import { moveNode } from "../../../src/layout/index.ts";
import { NS, acme, opened, openedSaved } from "./helpers.ts";
import { RULES } from "../../support/guide.ts";

describe("unsaved flag (FR-17; spec 0002 FR-10)", () => {
  it("a document opened from its unchanged level file has no unsaved changes; without any file it is unsaved (spec 0002 FR-9)", async () => {
    const fresh = await opened();
    expect(isUnsaved(fresh)).toBe(true);
    expect(isUnsaved(await opened(acme, layoutText(fresh)))).toBe(false);
  });

  it("edit sets unsaved, markSaved clears", async () => {
    let s = await openedSaved();
    s = applyEdit(s, (l) => moveNode(l, `${NS}Dashboard`, 40, 30, RULES));
    expect(isUnsaved(s)).toBe(true);
    const text = layoutText(s);
    expect(text).toBe(serializeLayout(currentLayout(s)));
    s = markSaved(s, 1, text);
    expect(isUnsaved(s)).toBe(false);
  });

  it("undoing back to the saved layout clears the flag", async () => {
    let s = await openedSaved();
    s = applyEdit(s, (l) => moveNode(l, `${NS}Dashboard`, 40, 30, RULES));
    s = undo(s);
    expect(isUnsaved(s)).toBe(false);
  });

  it("a merge that added or removed elements is unsaved until saved", async () => {
    const saved = layoutText(await opened());
    const s = await opened(acme + "\n:Brand a owl:Class ; :level 1 .\n", saved);
    expect(isUnsaved(s)).toBe(true);
    expect(s.banners).toEqual([{ kind: "merge", level: 1, message: "Level 1 (core): 1 new, 0 removed" }]);
  });

  it("an ignored layout file is reported and not treated as saved", async () => {
    const s = await opened(acme, "{ broken");
    expect(s.banners).toEqual([{ kind: "layout-ignored", level: 1, message: expect.stringMatching(/ignored/) }]);
    expect(isUnsaved(s)).toBe(true);
  });

  it("a failed save keeps the unsaved flag and shows a banner", async () => {
    let s = await openedSaved();
    s = applyEdit(s, (l) => moveNode(l, `${NS}Dashboard`, 40, 30, RULES));
    s = saveFailed(s, 1, "permission denied");
    expect(isUnsaved(s)).toBe(true);
    expect(s.banners.at(-1)).toEqual({ kind: "save-failed", level: 1, message: "Save of level 1 (core) failed: permission denied" });
  });

  it("selection is not a layout change", async () => {
    const s = select(await openedSaved(), { kind: "nodes", keys: [`${NS}Dashboard`] });
    expect(s.selection).toEqual({ kind: "nodes", keys: [`${NS}Dashboard`] });
    expect(isUnsaved(s)).toBe(false);
  });
});
