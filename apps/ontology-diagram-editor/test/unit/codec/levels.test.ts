// Spec 0002 FR-8, FR-9 (AC-8, AC-9): the layout of one level, from its own file (merged against
// the level's visible graph), derived from the nearest higher then lower level with a file, or
// auto-laid out from the visible elements only.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { levelLayout, readDocument, reloadLevel, serializeLayout } from "../../../src/codec/index.ts";
import { autoLayout } from "../../../src/autolayout/index.ts";
import { moveNode } from "../../../src/layout/index.ts";
import { visibleGraph, type Box, type DiagramGraph, type Layout, type Level } from "../../../src/model/index.ts";
import { invalidRoutes } from "../layout/helpers.ts";
import { ORTHOGONAL, RULES } from "../../support/guide.ts";

const measure = (text: string) => text.length * 7;
const options = { guide: ORTHOGONAL, measure };
const acme = readFileSync(new URL("../../fixtures/acme-v2.owl.ttl", import.meta.url), "utf8");
const NS = "http://analytical.platform.acme.org#";

function graphOf(text: string): DiagramGraph {
  const doc = readDocument(text);
  if ("parseError" in doc) throw new Error(doc.parseError.message);
  return doc.graph;
}

const graph = graphOf(acme);
const visibleKeys = (level: Level) => {
  const v = visibleGraph(graph, level);
  return [...v.nodes.map((n) => n.key), ...v.edges.map((e) => e.key)].sort();
};
const layoutKeys = (layout: Layout) => [...Object.keys(layout.nodes), ...Object.keys(layout.edges)].sort();
const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** An auto-layout of a level, with one node moved so it differs from a fresh auto-layout. */
async function savedLevel(level: Level, shift = 300): Promise<Layout> {
  const layout = await autoLayout(visibleGraph(graph, level), options);
  return moveNode(layout, `${NS}PlatformService`, shift, 0, RULES);
}

describe("readDocument", () => {
  it("returns the graph or the parse error", () => {
    expect(readDocument(acme)).toHaveProperty("graph");
    expect(readDocument("@prefix : <http://x#> .\n:a :b\n")).toMatchObject({ parseError: { line: expect.any(Number) } });
  });
});

describe("levelLayout (FR-8, FR-9)", () => {
  it("file level merges against visible graph", async () => {
    const saved = await savedLevel(1);
    const result = await levelLayout(graph, 1, { 1: serializeLayout(saved) }, options);
    expect(result.origin).toBe("file");
    expect(result.layout).toEqual(saved);
    expect(result.report).toEqual({ added: 0, removed: 0 });
  });

  it("file level: an element no longer visible counts as removed, a new one as added", async () => {
    const saved = await savedLevel(1);
    const withHidden: Layout = { nodes: { ...saved.nodes, [`${NS}Status`]: { x: 900, y: 900, w: 60, h: 32 } }, edges: saved.edges };
    delete withHidden.nodes[`${NS}Dashboard`];
    const result = await levelLayout(graph, 1, { 1: serializeLayout(withHidden) }, options);
    expect(result.report).toEqual({ added: 1, removed: 1 });
    expect(layoutKeys(result.layout)).toEqual(visibleKeys(1));
    expect(result.layout.nodes[`${NS}PlatformService`]).toEqual(saved.nodes[`${NS}PlatformService`]);
  });

  it("derive from L4", async () => {
    const l4 = await savedLevel(4);
    const result = await levelLayout(graph, 2, { 4: serializeLayout(l4) }, options);
    expect(result.origin).toBe("derived");
    expect(result.derivedFrom).toBe(4);
    expect(layoutKeys(result.layout)).toEqual(visibleKeys(2));
    for (const n of visibleGraph(graph, 2).nodes) expect(result.layout.nodes[n.key], n.key).toEqual(l4.nodes[n.key]);
    for (const e of visibleGraph(graph, 2).edges) expect(result.layout.edges[e.key], e.key).toEqual(l4.edges[e.key]);
    expect(result.report).toEqual({ added: 0, removed: 0 });
  });

  it("derive prefers the nearest higher level, then the nearest lower", async () => {
    const files = { 1: serializeLayout(await savedLevel(1, 100)), 3: serializeLayout(await savedLevel(3, 200)), 4: serializeLayout(await savedLevel(4, 400)) };
    expect((await levelLayout(graph, 2, files, options)).derivedFrom).toBe(3);
    expect((await levelLayout(graph, 2, { 1: files[1], 4: files[4] }, options)).derivedFrom).toBe(4);
    expect((await levelLayout(graph, 4, { 1: files[1], 3: files[3] }, options)).derivedFrom).toBe(3);
  });

  // AC-9 names level 3; acme has no level-2/3 elements, so level 4 is the level with more to place.
  it("derive from L1 places others without overlap", async () => {
    const l1 = await savedLevel(1);
    expect((await levelLayout(graph, 3, { 1: serializeLayout(l1) }, options)).derivedFrom).toBe(1);
    const result = await levelLayout(graph, 4, { 1: serializeLayout(l1) }, options);
    expect(result.derivedFrom).toBe(1);
    expect(layoutKeys(result.layout)).toEqual(visibleKeys(4));
    const fromL1 = Object.keys(l1.nodes);
    for (const key of fromL1) expect(result.layout.nodes[key], key).toEqual(l1.nodes[key]);
    const others = Object.keys(result.layout.nodes).filter((k) => !fromL1.includes(k));
    expect(others.length).toBeGreaterThan(0);
    for (const key of others) for (const kept of fromL1) expect(overlaps(result.layout.nodes[key]!, l1.nodes[kept]!), `${key} vs ${kept}`).toBe(false);
    expect(invalidRoutes(result.layout)).toEqual([]);
  });

  it("no files → auto-layout of visible only", async () => {
    const result = await levelLayout(graph, 1, {}, options);
    expect(result.origin).toBe("auto");
    expect(layoutKeys(result.layout)).toEqual(visibleKeys(1));
    expect(invalidRoutes(result.layout)).toEqual([]);
  });

  it("a corrupt file of the level is reported and treated as absent; a corrupt other file is skipped", async () => {
    const l4 = serializeLayout(await savedLevel(4));
    const own = await levelLayout(graph, 2, { 2: "{ broken", 4: l4 }, options);
    expect(own.problem).toMatch(/not valid JSON/);
    expect(own.origin).toBe("derived");
    const other = await levelLayout(graph, 2, { 3: "{ broken", 4: l4 }, options);
    expect(other.problem).toBeUndefined();
    expect(other.derivedFrom).toBe(4);
    const unknown = await levelLayout(graph, 1, { 1: '{"format":"ontology-diagram-editor/layout","version":9}' }, options);
    expect(unknown.problem).toMatch(/unknown version/);
    expect(unknown.origin).toBe("auto");
  });
});

describe("reloadLevel", () => {
  it("re-merges a level's layout against the new visible graph", async () => {
    const l1 = await savedLevel(1);
    const changed = graphOf(acme.replace(/(:Dashboard a owl:Class ;[\s\S]*?):level 1/, "$1:level 3"));
    const result = reloadLevel(changed, 1, l1, options);
    expect(result.report).toEqual({ added: 0, removed: 2 });
    expect(result.layout.nodes[`${NS}Dashboard`]).toBeUndefined();
    expect(result.layout.nodes[`${NS}PlatformService`]).toEqual(l1.nodes[`${NS}PlatformService`]);
  });
});

describe("layout file v1 with frames now in the graph (spec 0006 FR-12, AC-12)", () => {
  const v5 = graphOf(readFileSync(new URL("../../fixtures/acme-v5.owl.ttl", import.meta.url), "utf8"));
  const F = ["Environment", "Productionization"].map((k) => `${NS}${k}`);

  it("v1 file: frames placed as new, plain shapes kept, level not unsaved without frames", async () => {
    // A v1 file written before spec 0006: every element a plain shape.
    const flat = await autoLayout({ nodes: v5.nodes.filter((n) => n.level <= 2), edges: visibleGraph({ nodes: v5.nodes, edges: v5.edges.map(({ frameLink: _f, ...e }) => e) }, 2).edges }, options);
    const v1 = serializeLayout(flat).replace('"version": 2', '"version": 1').replace(/\n {2}"frames": \{\},/, "");
    expect(JSON.parse(v1)).toMatchObject({ version: 1 });
    const result = await levelLayout(v5, 2, { 2: v1 }, options);
    expect(result.origin).toBe("file");
    expect(result.layout.frames).toEqual(F);
    for (const [key, box] of Object.entries(flat.nodes)) if (!F.includes(key)) expect(result.layout.nodes[key], key).toEqual(box);
    // 2 owners now frames (removed as shapes, added as frames) + the 7 frame links no longer edges.
    expect(result.report).toEqual({ added: 2, removed: 9 });

    // Without frames, a v1 file re-serialises to exactly what the level holds: not unsaved.
    const noFrames = await savedLevel(1);
    const oldText = serializeLayout(noFrames).replace('"version": 2', '"version": 1').replace(/\n {2}"frames": \{\},/, "");
    const opened = await levelLayout(graph, 1, { 1: oldText }, options);
    expect(serializeLayout(opened.layout)).toBe(serializeLayout(noFrames));
  });
});

