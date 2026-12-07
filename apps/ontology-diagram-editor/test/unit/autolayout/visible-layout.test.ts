// Spec 0002 FR-12 (AC-12): auto-layout lays out only the elements visible at the current level,
// is one undo step of that level and leaves other levels alone.
import { describe, expect, it } from "vitest";
import { levelLayout, readDocument, serializeLayout } from "../../../src/codec/index.ts";
import { visibleGraph, type Box, type DiagramGraph, type Layout } from "../../../src/model/index.ts";
import { autoLayoutSession, currentLayout, openSession, showLevel, undo, levelState } from "../../../src/session/index.ts";
import { largeOntology } from "../../fixtures/generate-large.ts";
import { invalidRoutes } from "../layout/helpers.ts";
import { ORTHOGONAL } from "../../support/guide.ts";

const measure = (text: string) => text.length * 7;
const options = { guide: ORTHOGONAL, measure };
const { text } = largeOntology();

function graphOf(ttl: string): DiagramGraph {
  const doc = readDocument(ttl);
  if ("parseError" in doc) throw new Error(doc.parseError.message);
  return doc.graph;
}

const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const overlapping = (layout: Layout) => {
  const boxes = Object.entries(layout.nodes);
  return boxes.flatMap(([k, a], i) => boxes.slice(i + 1).filter(([, b]) => overlaps(a, b)).map(([l]) => `${k} / ${l}`));
};
const keysOf = (layout: Layout) => [...Object.keys(layout.nodes), ...Object.keys(layout.edges)].sort();

describe("auto-layout of the visible graph (FR-12)", () => {
  const graph = graphOf(text);
  const visible1 = visibleGraph(graph, 1);
  const LOAD_MARGIN = 2;
  const level1Keys = [...visible1.nodes.map((n) => n.key), ...visible1.edges.map((e) => e.key)].sort();

  it("the 200-element fixture has a non-trivial level 1", () => {
    expect(visible1.nodes.length).toBeGreaterThanOrEqual(15);
    expect(visible1.nodes.length).toBeLessThan(graph.nodes.length);
  });

  it("200-element fixture level 1: < 3 s, only level-1 keys, no overlaps, valid routes, L4 unchanged, one undo restores", async () => {
    const l4 = serializeLayout((await levelLayout(graph, 4, {}, options)).layout);
    let state = await openSession({ path: "large.owl.ttl", text, files: { 4: l4 } }, options);
    expect(state.level).toBe(1);
    const before = currentLayout(state);
    const started = performance.now();
    state = await autoLayoutSession(state, options);
    // The NFR's 3 s is checked in the browser by e2e perf.spec.ts › "auto-layout level 1". Here the
    // limit has a 2x margin, so a machine busy with other test runs does not fail it (review T27).
    expect(performance.now() - started).toBeLessThan(3000 * LOAD_MARGIN);
    const after = currentLayout(state);
    expect(keysOf(after)).toEqual(level1Keys);
    expect(overlapping(after)).toEqual([]);
    expect(invalidRoutes(after)).toEqual([]);
    expect(after).not.toEqual(before);
    state = await showLevel(state, 4, options);
    expect(serializeLayout(currentLayout(state))).toBe(l4);
    state = await showLevel(state, 1, options);
    state = undo(state, options);
    expect(currentLayout(state)).toEqual(before);
    expect(levelState(state, 1)!.history.past).toHaveLength(0);
  }, 30_000);
});
