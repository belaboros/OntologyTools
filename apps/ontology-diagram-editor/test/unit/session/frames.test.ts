// Spec 0006 FR-9 (undo of frame edits, AC-9), FR-13 (a copy carries the frame tree).
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { frameContext, moveNodes, resizeFrame } from "../../../src/layout/index.ts";
import { applyEdit, currentLayout, partToCopy, redo, select, showLevel, undo, visibleGraph, type CopyPart } from "../../../src/session/index.ts";
import { NS, measure, opened } from "./helpers.ts";
import { ORTHOGONAL, RULES } from "../../support/guide.ts";

const v5 = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../../fixtures/acme-v5.owl.ttl"), "utf8");
const P = `${NS}Productionization`;

async function atLevel2() {
  const s = await showLevel(await opened(v5), 2, { guide: ORTHOGONAL, measure });
  const ctx = frameContext(visibleGraph(s.graph!, 2), measure, RULES);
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
    const moved = applyEdit(s, (l) => moveNodes(l, [P], 40, 24, { rules: RULES, frames: ctx }));
    expect(currentLayout(moved).nodes[`${NS}LAB_to_DEV`]!.x).toBe(before.nodes[`${NS}LAB_to_DEV`]!.x + 40);
    const undone = undo(moved);
    expect(currentLayout(undone)).toBe(before);
    expect(currentLayout(redo(undone))).toEqual(currentLayout(moved));
  });

  it("undo restores the size before a resize", async () => {
    const { s, ctx } = await atLevel2();
    const before = currentLayout(s);
    const resized = applyEdit(s, (l) => resizeFrame(l, ctx, { key: P, handle: "se", dx: 50, dy: 30 }));
    expect(currentLayout(resized).nodes[P]!.w).toBe(before.nodes[P]!.w + 50);
    expect(currentLayout(undo(resized))).toBe(before);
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
