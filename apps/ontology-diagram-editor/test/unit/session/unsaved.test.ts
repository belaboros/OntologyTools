import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { serializeLayout } from "../../../src/codec/index.ts";
import { applyEdit, isUnsaved, layoutText, markSaved, openSession, saveFailed, select, showLevel, undo, currentLayout } from "../../../src/session/index.ts";
import { NS, acme, measure, opened, openedSaved } from "./helpers.ts";
import { VARIANT_B, RULES } from "../../support/guide.ts";
import { moveNode, plainContext } from "../../support/edits.ts";

const v5 = readFileSync(new URL("../../fixtures/acme-v5.owl.ttl", import.meta.url), "utf8");
const options = { guide: VARIANT_B, measure };

describe("unsaved flag (FR-17; spec 0002 FR-10)", () => {
  it("a document opened from its unchanged level file has no unsaved changes; without any file it is unsaved (spec 0002 FR-9)", async () => {
    const fresh = await opened();
    expect(isUnsaved(fresh)).toBe(true);
    expect(isUnsaved(await opened(acme, layoutText(fresh)))).toBe(false);
  });

  it("edit sets unsaved, markSaved clears", async () => {
    let s = await openedSaved();
    s = applyEdit(s, (l) => moveNode(l, `${NS}Dashboard`, 40, 30, plainContext(RULES)));
    expect(isUnsaved(s)).toBe(true);
    const text = layoutText(s);
    expect(text).toBe(serializeLayout(currentLayout(s)));
    s = markSaved(s, 1, text);
    expect(isUnsaved(s)).toBe(false);
  });

  it("undoing back to the saved layout clears the flag", async () => {
    let s = await openedSaved();
    s = applyEdit(s, (l) => moveNode(l, `${NS}Dashboard`, 40, 30, plainContext(RULES)));
    s = undo(s, options);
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
    s = applyEdit(s, (l) => moveNode(l, `${NS}Dashboard`, 40, 30, plainContext(RULES)));
    s = saveFailed(s, 1, "permission denied");
    expect(isUnsaved(s)).toBe(true);
    expect(s.banners.at(-1)).toEqual({ kind: "save-failed", level: 1, message: "Save of level 1 (core) failed: permission denied" });
  });

  it("selection is not a layout change", async () => {
    const s = select(await openedSaved(), { kind: "nodes", keys: [`${NS}Dashboard`] });
    expect(s.selection).toEqual({ kind: "nodes", keys: [`${NS}Dashboard`] });
    expect(isUnsaved(s)).toBe(false);
  });

  it("the frame choices of all files are read, and written back on save (spec 0019 FR-11)", async () => {
    const P = `${NS}Productionization`;
    const step = `${NS}LAB_to_DEV`;
    const first = layoutText(await showLevel(await openSession({ path: "v5", text: v5 }, options), 2, options), 2);
    const file = JSON.parse(first);
    const box = file.frames[P] ?? file.nodes[P];
    delete file.nodes[P];
    file.frames[P] = { ...box, made: true, members: [step] };
    const s = await openSession({ path: "v5", text: v5, files: { 2: JSON.stringify(file) } }, options);
    expect(s.frames).toEqual({ 2: { made: [P], members: { [P]: [step] } } });
    const shown = await showLevel(s, 2, options);
    expect(JSON.parse(layoutText(shown, 2)).frames[P]).toMatchObject({ made: true, members: [step] });
  });
});
