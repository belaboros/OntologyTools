// Spec 0003 T6: which shapes and edges a copy takes (FR-1 - FR-5, FR-8; AC-1, AC-3, AC-4, AC-5).
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { moveNode } from "../../../src/layout/index.ts";
import { applyEdit, currentLayout, partToCopy, select, showLevel, visibleGraph, type CopyPart, type SessionState } from "../../../src/session/index.ts";
import { NS, measure, opened } from "./helpers.ts";
import { ORTHOGONAL, RULES } from "../../support/guide.ts";

const fixture = (name: string) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../../fixtures", name), "utf8");
const keys = (items: readonly { key: string }[]) => items.map((i) => i.key);

function asPart(result: ReturnType<typeof partToCopy>): CopyPart {
  if ("refused" in result) throw new Error(`refused: ${result.refused}`);
  return result;
}

/** Shapes A, B with an edge A–B, and a third shape C with an edge A–C, all visible at the level. */
function abc(state: SessionState) {
  const visible = visibleGraph(state.graph!, state.level);
  for (const ab of visible.edges) {
    const [a, b] = [ab.source, ab.target];
    if (a === b) continue;
    const ac = visible.edges.find((e) => (e.source === a || e.target === a) && ![a, b].includes(e.source === a ? e.target : e.source));
    if (ac) return { a, b, ab, ac };
  }
  throw new Error("no A, B, C in the fixture");
}

describe("partToCopy (spec 0003 FR-1 - FR-5)", () => {
  it("AC-1: nothing selected takes every visible shape and edge of the level", async () => {
    const s = await opened();
    const part = asPart(partToCopy(s));
    const visible = visibleGraph(s.graph!, 1);
    expect(keys(part.nodes)).toEqual(keys(visible.nodes));
    expect(keys(part.edges)).toEqual(keys(visible.edges));
    expect(part.level).toBe(1);
    expect(part.layout).toBe(currentLayout(s));
    expect(keys(part.nodes)).not.toContain(`${NS}Status`);
    expect(part.edges.some((e) => e.source === `${NS}Status` || e.target === `${NS}Status`)).toBe(false);
  });

  it("FR-1: takes the current, unsaved layout of the shown level", async () => {
    const s = await opened();
    const key = s.graph!.nodes.find((n) => n.level === 1)!.key;
    const moved = applyEdit(s, (l) => moveNode(l, key, 40, 30, RULES));
    expect(asPart(partToCopy(moved)).layout).toBe(currentLayout(moved));
    expect(asPart(partToCopy(moved)).layout.nodes[key]).not.toEqual(currentLayout(s).nodes[key]);
  });

  it("AC-3: selected shapes and only the edges between them", async () => {
    const s = await opened();
    const { a, b, ab, ac } = abc(s);
    const part = asPart(partToCopy(select(s, { kind: "nodes", keys: [b, a] })));
    expect(new Set(keys(part.nodes))).toEqual(new Set([a, b]));
    expect(keys(part.edges)).toContain(ab.key);
    expect(keys(part.edges)).not.toContain(ac.key);
    expect(part.edges.every((e) => [a, b].includes(e.source) && [a, b].includes(e.target))).toBe(true);
  });

  it("only visible shapes are taken, in drawing order", async () => {
    const s = await opened();
    const visible = visibleGraph(s.graph!, 1);
    const picked = [visible.nodes[2]!.key, visible.nodes[0]!.key];
    const part = asPart(partToCopy({ ...s, selection: { kind: "nodes", keys: [...picked, `${NS}Status`] } }));
    expect(keys(part.nodes)).toEqual([visible.nodes[0]!.key, visible.nodes[2]!.key]);
  });

  it("an element or ontology selection selects no shape, so it counts as nothing selected", async () => {
    const s = await opened();
    const all = asPart(partToCopy(s));
    expect(keys(asPart(partToCopy(select(s, { kind: "element", key: `${NS}Status` }))).nodes)).toEqual(keys(all.nodes));
    expect(keys(asPart(partToCopy(select(s, { kind: "ontology" }))).nodes)).toEqual(keys(all.nodes));
  });

  it("AC-4: an edge selection is refused", async () => {
    const s = await opened();
    const edge = visibleGraph(s.graph!, 1).edges[0]!;
    expect(partToCopy(select(s, { kind: "edge", key: edge.key }))).toEqual({ refused: "edge" });
  });

  it("AC-5: an empty level is refused", async () => {
    const s = await opened(fixture("external.owl.ttl"));
    expect(partToCopy(s)).toEqual({ refused: "empty" });
  });

  it("a level shown later is copied from its own layout", async () => {
    const s = await showLevel(await opened(), 4, { guide: ORTHOGONAL, measure });
    const part = asPart(partToCopy(s));
    expect(part.level).toBe(4);
    expect(keys(part.nodes)).toEqual(keys(visibleGraph(s.graph!, 4).nodes));
    expect(part.layout).toBe(currentLayout(s));
  });

  it("FR-8: copying changes nothing in the state", async () => {
    const s = await opened();
    const snapshot = structuredClone({ levels: s.levels, selection: s.selection, banners: s.banners });
    partToCopy(s);
    expect({ levels: s.levels, selection: s.selection, banners: s.banners }).toEqual(snapshot);
  });
});
