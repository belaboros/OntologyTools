// Spec 0002 FR-2, FR-9 - FR-11 and NFR reliability (AC-9, AC-10, AC-11 and AC-22 logic): state per
// visibility level.
import { describe, expect, it } from "vitest";
import { serializeLayout } from "../../../src/codec/index.ts";
import {
  applyEdit,
  currentLayout,
  isUnsaved,
  layoutText,
  levelState,
  markSaved,
  autoLayoutSession,
  openSession,
  rebaseAutoLayout,
  rebaseShowLevel,
  reloadSession,
  saveFailed,
  select,
  showLevel,
  undo,
  unsavedLevels,
} from "../../../src/session/index.ts";
import { NS, acme, measure } from "./helpers.ts";
import { VARIANT_B, RULES } from "../../support/guide.ts";
import { moveNode, plainContext } from "../../support/edits.ts";

const options = { guide: VARIANT_B, measure };
const open = (files = {}) => openSession({ path: "acme-v2.owl.ttl", text: acme, files }, options);

describe("levels in the session (FR-2, FR-9 - FR-11)", () => {
  it("opens at level 1; only level 1 is built", async () => {
    const s = await open();
    expect(s.level).toBe(1);
    expect(Object.keys(s.levels)).toEqual(["1"]);
    expect(currentLayout(s).nodes[`${NS}Status`]).toBeUndefined();
    expect(currentLayout(s).nodes[`${NS}PlatformService`]).toBeDefined();
  });

  it("derived level is unsaved", async () => {
    const l4 = layoutText(await showLevel(await open(), 4, options), 4);
    let s = await open({ 4: l4 });
    expect(levelState(s)!.origin).toBe("derived");
    expect(isUnsaved(s, 1)).toBe(true);
    s = await showLevel(s, 4, options);
    expect(levelState(s)!.origin).toBe("file");
    expect(isUnsaved(s, 4)).toBe(false);
    expect(unsavedLevels(s)).toEqual([1]);
  });

  it("a level shown from its own unchanged file is saved", async () => {
    const l1 = layoutText(await open(), 1);
    const s = await open({ 1: l1 });
    expect(isUnsaved(s)).toBe(false);
    expect(s.banners).toEqual([]);
  });

  it("undo per level; edits kept across switches; both unsaved", async () => {
    const files = { 1: layoutText(await open(), 1), 2: layoutText(await showLevel(await open(), 2, options), 2) };
    let s = await open(files);
    const start1 = currentLayout(s);
    s = applyEdit(s, (l) => moveNode(l, `${NS}PlatformService`, 40, 30, plainContext(RULES)));
    s = await showLevel(s, 2, options);
    const start2 = currentLayout(s);
    s = applyEdit(s, (l) => moveNode(l, `${NS}Dashboard`, -50, 20, plainContext(RULES)));
    const moved2 = currentLayout(s);
    expect(moved2).not.toEqual(start2);
    s = await showLevel(s, 1, options);
    expect(unsavedLevels(s)).toEqual([1, 2]);
    s = undo(s, options);
    expect(currentLayout(s)).toEqual(start1);
    s = await showLevel(s, 2, options);
    expect(currentLayout(s)).toEqual(moved2);
    expect(unsavedLevels(s)).toEqual([2]);
  });

  it("switching back keeps a level's state (no rebuild)", async () => {
    let s = await open();
    const first = levelState(s, 1);
    s = await showLevel(await showLevel(s, 3, options), 1, options);
    expect(levelState(s, 1)).toBe(first);
  });

  it("markSaved per level: L1 and L2 saved, no unsaved marker remains; the saved text becomes that level's file", async () => {
    let s = await open();
    s = await showLevel(s, 2, options);
    expect(unsavedLevels(s)).toEqual([1, 2]);
    for (const level of unsavedLevels(s)) s = markSaved(s, level, layoutText(s, level));
    expect(isUnsaved(s)).toBe(false);
    expect(s.files[2]).toBe(layoutText(s, 2));
  });

  it("L2 fails, L1 succeeds: error names level 2, L2 stays unsaved, L1 not", async () => {
    let s = await showLevel(await open(), 2, options);
    s = markSaved(s, 1, layoutText(s, 1));
    s = saveFailed(s, 2, "permission denied");
    expect(unsavedLevels(s)).toEqual([2]);
    expect(s.banners).toEqual([{ kind: "save-failed", level: 2, message: "Save of level 2 (basic) failed: permission denied" }]);
    s = markSaved(s, 2, layoutText(s, 2));
    expect(s.banners).toEqual([]);
  });

  it("a corrupt level file is reported for that level only", async () => {
    let s = await open({ 2: "{ broken" });
    expect(s.banners).toEqual([]);
    s = await showLevel(s, 2, options);
    expect(s.banners).toEqual([{ kind: "layout-ignored", level: 2, message: expect.stringMatching(/level 2 \(basic\) layout file was ignored.*not valid JSON/) }]);
  });

  it("a selected shape that becomes hidden leaves the selection", async () => {
    let s = await showLevel(await open(), 4, options);
    s = select(s, { kind: "nodes", keys: [`${NS}Status`] });
    s = await showLevel(s, 1, options);
    expect(s.selection).toBeUndefined();
    s = select(s, { kind: "nodes", keys: [`${NS}PlatformService`] });
    s = await showLevel(s, 4, options);
    expect(s.selection).toEqual({ kind: "nodes", keys: [`${NS}PlatformService`] });
  });

  it("reload re-merges every loaded level; an element whose level changed disappears from level 1", async () => {
    let s = await showLevel(await open(), 4, options);
    s = await showLevel(s, 1, options);
    const changed = acme.replace(/(:Dashboard a owl:Class ;[\s\S]*?):level 1/, "$1:level 3");
    s = await reloadSession(s, changed, options);
    expect(currentLayout(s).nodes[`${NS}Dashboard`]).toBeUndefined();
    expect(levelState(s, 4)!.layout.nodes[`${NS}Dashboard`]).toBeDefined();
    expect(s.banners).toEqual([{ kind: "merge", level: 1, message: expect.stringMatching(/^Level 1 \(core\): 0 new, \d+ removed$/) }]);
    expect(serializeLayout(currentLayout(s))).not.toBe("");
  });
});

describe("async commands keep edits made meanwhile (review T25)", () => {
  it("an edit during an auto-layout or level switch is kept", async () => {
    const start = await open();
    const key = `${NS}PlatformService`;
    // Auto-layout starts, an edit arrives before it finishes: the edit stays one undo step behind the auto-layout.
    const pending = autoLayoutSession(start, options);
    const edited = applyEdit(start, (l) => moveNode(l, key, 40, 0, plainContext(RULES)));
    const laidOut = rebaseAutoLayout(edited, start, await pending);
    expect(levelState(laidOut)!.history.past.at(-1)!.layout).toEqual(currentLayout(edited));
    expect(currentLayout(undo(laidOut, options)).nodes[key]).toEqual(currentLayout(edited).nodes[key]);
    // A level switch starts, an edit at level 1 arrives before it finishes: level 1 keeps it, level 2 is shown.
    const switching = showLevel(start, 2, options);
    const shown = rebaseShowLevel(edited, await switching, options);
    expect(shown.level).toBe(2);
    expect(shown.levels[1]!.layout.nodes[key]).toEqual(currentLayout(edited).nodes[key]);
    expect(isUnsaved(shown, 1)).toBe(true);
  });

  it("a result for another file is dropped", async () => {
    const start = await open();
    const other = { ...(await open()), path: "other.owl.ttl" };
    expect(rebaseShowLevel(other, await showLevel(start, 2, options), options)).toBe(other);
    expect(rebaseAutoLayout(other, start, await autoLayoutSession(start, options))).toBe(other);
  });
});
