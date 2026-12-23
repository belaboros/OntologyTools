// Spec 0006 FR-9 (undo of frame edits, AC-9), FR-13 (a copy carries the frame tree).
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { frameContext, moveNodes } from "../../../src/layout/index.ts";
import { applyEdit, autoLayoutSession, currentLayout, openSession, partToCopy, redo, select, showLevel, undo, visibleAt, type CopyPart } from "../../../src/session/index.ts";
import { v5Level2File } from "../../support/frames.ts";
import { NS, measure } from "./helpers.ts";
import { editorOf } from "../../support/editor.ts";
import { VARIANT_B, RULES } from "../../support/guide.ts";

const v5 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../../fixtures/acme-v5.owl.ttl"), "utf8");
const options = { guide: VARIANT_B, measure };
const P = `${NS}Productionization`;

async function atLevel2() {
  const s = await autoLayoutSession(await showLevel(await openSession({ path: "v5", text: v5, files: { 2: v5Level2File() } }, options), 2, options), options);
  const ctx = frameContext(visibleAt(s), measure, RULES);
  return { s, ctx };
}

function asPart(result: ReturnType<typeof partToCopy>): CopyPart {
  if ("refused" in result) throw new Error(`refused: ${result.refused}`);
  return result;
}

describe("frame edits in the session (FR-9, FR-10)", () => {
  it("undo restores the layout before a frame move", async () => {
    const { s, ctx } = await atLevel2();
    const before = currentLayout(s);
    expect(before.frames).toContain(P);
    const moved = applyEdit(s, (l) => moveNodes(l, [P], 40, 24, ctx));
    expect(currentLayout(moved).nodes[`${NS}LAB_to_DEV`]!.x).toBe(before.nodes[`${NS}LAB_to_DEV`]!.x + 40);
    const undone = undo(moved, options);
    expect(currentLayout(undone)).toBe(before);
    expect(currentLayout(redo(undone, options))).toEqual(currentLayout(moved));
  });

  it("undo restores the size before a resize", async () => {
    const { s } = await atLevel2();
    const before = currentLayout(s);
    const resized = applyEdit(s, (l) => editorOf(visibleAt(s), VARIANT_B, measure).resize(l, { id: P, handle: "se", dx: 50, dy: 30 }));
    expect(currentLayout(resized).nodes[P]!.w).toBe(before.nodes[P]!.w + 50);
    expect(currentLayout(undo(resized, options))).toBe(before);
  });
});

describe("partToCopy with frames (FR-13)", () => {
  it("carries the visible frame tree, for whole and partial copies", async () => {
    const { s } = await atLevel2();
    const whole = asPart(partToCopy(s));
    expect(whole.frames.frames.map((f) => f.key)).toEqual([`${NS}Environment`, P]);
    const one = asPart(partToCopy(select(s, { kind: "nodes", keys: [`${NS}LAB_to_DEV`] })));
    expect(one.nodes.map((n) => n.key)).toEqual([`${NS}LAB_to_DEV`]);
    expect(one.frames.parent.get(`${NS}LAB_to_DEV`)).toBe(P);
  });
});
