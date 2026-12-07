import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isValidRoute, type Box, type Layout } from "../../../src/model/index.ts";
import { levelLayout, load, mergeLayout, reload, serializeLayout } from "../../../src/codec/index.ts";
import { layoutRules, moveLabel, moveNode } from "../../../src/layout/index.ts";
import { readOntology } from "../../../src/reader/index.ts";
import { invalidRoutes } from "../layout/helpers.ts";
import { measureText, ORTHOGONAL, RULES, VARIANT_B } from "../../support/guide.ts";

const measure = (text: string) => text.length * 7;
const NS = "http://analytical.platform.acme.org#";
const acme = readFileSync(new URL("../../fixtures/acme-v2.owl.ttl", import.meta.url), "utf8");
const saved = acme + "\n:Retired a owl:Class .\n";
const changed = acme + "\n:Brand a owl:Class .\n";

const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

async function doc(text: string, layoutText?: string) {
  const result = await load(text, layoutText, { guide: ORTHOGONAL, measure });
  if ("parseError" in result) throw new Error(result.parseError.message);
  return result;
}

describe("merge (FR-18)", () => {
  it("1 added + 1 removed class: others keep positions, new node does not overlap, report 1 new / 1 removed, removed key absent after serialize", async () => {
    const before = await doc(saved);
    const layoutText = serializeLayout(before.layout);
    const after = await doc(changed, layoutText);
    expect(after.report).toEqual({ added: 1, removed: 1 });
    for (const [key, box] of Object.entries(before.layout.nodes)) {
      if (key === `${NS}Retired`) continue;
      expect(after.layout.nodes[key], key).toEqual(box);
    }
    for (const [key, route] of Object.entries(before.layout.edges)) expect(after.layout.edges[key], key).toEqual(route);
    const brand = after.layout.nodes[`${NS}Brand`]!;
    for (const [key, box] of Object.entries(after.layout.nodes)) if (key !== `${NS}Brand`) expect(overlaps(brand, box), key).toBe(false);
    const text = serializeLayout(after.layout);
    expect(text).not.toContain(`${NS}Retired`);
    expect(text).toContain(`${NS}Brand`);
  });

  it("counts edges too and re-routes edges of resized boxes", async () => {
    const before = await doc(acme);
    const renamed = acme.replace('rdfs:label "Dashboard"@en', 'rdfs:label "Dashboard with a much longer label"@en');
    const read = readOntology(renamed);
    if (!read.ok) throw new Error("parse");
    const merged = mergeLayout(read.graph, before.layout, { guide: ORTHOGONAL, measure });
    expect(merged.added).toBe(0);
    expect(merged.removed).toBe(0);
    const box = merged.layout.nodes[`${NS}Dashboard`]!;
    expect(box.w).toBeGreaterThan(before.layout.nodes[`${NS}Dashboard`]!.w);
    expect(box.x).toBe(before.layout.nodes[`${NS}Dashboard`]!.x);
    expect(invalidRoutes(merged.layout)).toEqual([]);
  });

  it("spec 0004: removed value edge is dropped on save; an added one is routed without moving nodes", async () => {
    const marked = readFileSync(new URL("../../fixtures/has-value.owl.ttl", import.meta.url), "utf8");
    const key = "value http://example.org/hv#PlatformResource http://example.org/hv#createdIn http://example.org/hv#LAB";
    const unmarked = marked.replace("owl:hasValue :LAB ; :level 1 ]", "owl:hasValue :LAB ]");
    expect(unmarked).not.toBe(marked);
    const before = await doc(marked);
    expect(before.layout.edges[key]).toBeDefined();
    const removed = await doc(unmarked, serializeLayout(before.layout));
    expect(removed.report).toEqual({ added: 0, removed: 1 });
    expect(serializeLayout(removed.layout)).not.toContain(key);
    const added = await doc(marked, serializeLayout(removed.layout));
    expect(added.report).toEqual({ added: 1, removed: 0 });
    expect(added.layout.nodes).toEqual(removed.layout.nodes);
    expect(invalidRoutes(added.layout)).toEqual([]);
  });

  it("keeps a stored size when the measured width differs only a little (other browser)", async () => {
    const before = await doc(acme);
    const read = readOntology(acme);
    if (!read.ok) throw new Error("parse");
    const merged = mergeLayout(read.graph, before.layout, { guide: ORTHOGONAL, measure: (t) => t.length * 7.3 });
    expect(merged.layout).toEqual(before.layout);
  });

  it("reload merges the in-memory layout, so unsaved moves survive", async () => {
    const first = await doc(acme);
    const moved = moveNode(first.layout, `${NS}Dashboard`, 50, 50, RULES);
    const result = await reload(changed, moved, { guide: ORTHOGONAL, measure });
    if ("parseError" in result) throw new Error("parse");
    expect(result.layout.nodes[`${NS}Dashboard`]).toEqual(moved.nodes[`${NS}Dashboard`]);
    expect(result.report).toEqual({ added: 1, removed: 0 });
  });
});

describe("merge with frames (spec 0006 FR-12)", () => {
  const base = `@prefix : <${NS}> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
:drawAs a owl:AnnotationProperty .
:level a owl:AnnotationProperty .
:C a owl:Class ; :level 1 .
:D a owl:Class ; :level 1 .
:x a owl:NamedIndividual , :C ; :level 3 .
`;

  it("drawAs added on reload: owner placed as frame, reported 1 new 1 removed", async () => {
    const before = readOntology(base);
    const after = readOntology(base.replace(":C a owl:Class ; :level 1 .", ':C a owl:Class ; :level 1 ; :drawAs "container" .'));
    if (!before.ok || !after.ok) throw new Error("parse");
    const kept = (await load(base, undefined, { guide: ORTHOGONAL, measure })) as { layout: import("../../../src/model/index.ts").Layout };
    const { visibleGraph } = await import("../../../src/model/index.ts");
    const level1 = { ...kept.layout, nodes: { [`${NS}C`]: kept.layout.nodes[`${NS}C`]!, [`${NS}D`]: kept.layout.nodes[`${NS}D`]! }, edges: {} };
    const merged = mergeLayout(visibleGraph(after.graph, 1), level1, { guide: ORTHOGONAL, measure });
    expect(merged).toMatchObject({ added: 1, removed: 1 });
    expect(merged.layout.frames).toEqual([`${NS}C`]);
    expect(merged.layout.nodes[`${NS}D`]).toEqual(level1.nodes[`${NS}D`]);
    expect(merged.layout.nodes[`${NS}C`]).toMatchObject({ w: RULES.frame.empty.w, h: RULES.frame.empty.h });
    // And back: the frame entry is dropped and C is placed as a plain shape again.
    const back = mergeLayout(visibleGraph(before.graph, 1), merged.layout, { guide: ORTHOGONAL, measure });
    expect(back).toMatchObject({ added: 1, removed: 1 });
    expect(back.layout.frames).toBeUndefined();
    expect(back.layout.nodes[`${NS}C`]!.h).toBe(ORTHOGONAL.shapes.class.size.height);
  });

  it("frames are never resized to their label like plain shapes", async () => {
    const after = readOntology(base.replace(":C a owl:Class ; :level 1 .", ':C a owl:Class ; :level 1 ; :drawAs "container" .'));
    if (!after.ok) throw new Error("parse");
    const { visibleGraph } = await import("../../../src/model/index.ts");
    const layout = { nodes: { [`${NS}C`]: { x: 0, y: 0, w: 400, h: 300 }, [`${NS}D`]: { x: 500, y: 0, w: 64, h: 32 } }, edges: {}, frames: [`${NS}C`] };
    const merged = mergeLayout(visibleGraph(after.graph, 1), layout, { guide: ORTHOGONAL, measure });
    expect(merged.layout.nodes[`${NS}C`]).toEqual(layout.nodes[`${NS}C`]);
    expect(merged).toMatchObject({ added: 0, removed: 0 });
  });
});


describe("layouts saved before spec 0007 (FR-10, AC-11)", () => {
  const ttl = `@prefix : <http://x#> . @prefix owl: <http://www.w3.org/2002/07/owl#> . @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
:A a owl:Class . :B a owl:Class ; rdfs:subClassOf :A .`;
  const A = "http://x#A";
  const B = "http://x#B";
  const sub = `subclass ${B} http://www.w3.org/2000/01/rdf-schema#subClassOf ${A}`;
  // As saved by the editor before spec 0007: 32-px boxes, an orthogonal route with two bends.
  const old: import("../../../src/model/index.ts").Layout = {
    nodes: { [B]: { x: 0, y: 0, w: 100, h: 32 }, [A]: { x: 300, y: 200, w: 100, h: 32 } },
    edges: { [sub]: { points: [[50, 32], [50, 100], [350, 100], [350, 200]] } },
  };
  const graph = () => {
    const r = readOntology(ttl);
    if (!r.ok) throw new Error(r.error.message);
    return r.graph;
  };

  it.each([
    ["VARIANT_B", VARIANT_B],
    ["ORTHOGONAL", ORTHOGONAL],
  ] as const)("a layout saved before spec 0007 keeps positions and bend points (%s)", async (_name, guide) => {
    const text = serializeLayout(old);
    const { layout } = await levelLayout(graph(), 4, { 4: text }, { guide, measure: measureText });
    for (const key of [A, B]) {
      const box = layout.nodes[key]!;
      expect([box.x, box.y]).toEqual([old.nodes[key]!.x, old.nodes[key]!.y]);
      expect(box.h).toBe(guide.shapes.class.size.height);
      expect(box.w).toBeGreaterThanOrEqual(guide.shapes.class.size.minWidth);
    }
    const points = layout.edges[sub]!.points;
    expect(points.slice(1, -1)).toEqual([[50, 100], [350, 100]]);
    expect(isValidRoute(points, layout.nodes[B]!, layout.nodes[A]!, guide.lines.lineShape)).toBe(true);
    expect(JSON.parse(serializeLayout(layout)).version).toBe(JSON.parse(text).version);
    expect(JSON.parse(text).version).toBe(2);
  });
});

describe("arrows of a union range added to a saved layout (spec 0016 FR-7)", () => {
  const X = "http://x#";
  const p = (target: string) => `property ${X}A ${X}p ${X}${target}`;
  const q = `property ${X}A ${X}q ${X}B`;
  const r = `property ${X}B ${X}r ${X}A`;
  const base = `@prefix : <${X}> . @prefix owl: <http://www.w3.org/2002/07/owl#> . @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
:A a owl:Class . :B a owl:Class . :C a owl:Class ; rdfs:subClassOf :B .
`;
  const union = ":p a owl:ObjectProperty ; rdfs:domain :A ; rdfs:range [ a owl:Class ; owl:unionOf ( :B :C ) ] .\n";
  const parallel = `:q a owl:ObjectProperty ; rdfs:domain :A ; rdfs:range :B .
:r a owl:ObjectProperty ; rdfs:domain :B ; rdfs:range :A .
`;
  const guides = [["VARIANT_B", VARIANT_B], ["ORTHOGONAL", ORTHOGONAL]] as const;

  async function open(text: string, guide: typeof VARIANT_B, layoutText?: string) {
    const result = await load(text, layoutText, { guide, measure: measureText });
    if ("parseError" in result) throw new Error(result.parseError.message);
    return result;
  }

  /** Every saved box and route (with its label) is exactly the same in `after`. */
  function expectSavedUnchanged(after: Layout, before: Layout) {
    expect(after.nodes).toEqual(before.nodes);
    for (const [key, route] of Object.entries(before.edges)) expect(after.edges[key], key).toEqual(route);
  }

  function expectValidRoutes(layout: Layout, keys: string[], guide: typeof VARIANT_B) {
    for (const key of keys) {
      const [, source, , target] = key.split(" ");
      expect(isValidRoute(layout.edges[key]!.points, layout.nodes[source!]!, layout.nodes[target!]!, guide.lines.lineShape), key).toBe(true);
    }
  }

  it.each(guides)("spec 0016 AC-7: union arrows are added, everything saved is unchanged (%s)", async (_name, guide) => {
    const first = await open(base + parallel.split("\n")[0], guide);
    // The user moved a box and a label before saving.
    const before = moveLabel(moveNode(first.layout, `${X}C`, 90, 70, layoutRules(guide)), q, 15, 25);
    const after = await open(base + parallel.split("\n")[0] + "\n" + union, guide, serializeLayout(before));
    expect(after.report).toEqual({ added: 2, removed: 0 });
    expectSavedUnchanged(after.layout, before);
    expectValidRoutes(after.layout, [p("B"), p("C")], guide);
  });

  it.each(guides)("spec 0016 FR-7: a new arrow beside saved ones moves none of them, also after save and reopen (%s)", async (_name, guide) => {
    const before = (await open(base + parallel, guide)).layout;
    const after = (await open(base + parallel + union, guide, serializeLayout(before))).layout;
    expectSavedUnchanged(after, before);
    expectValidRoutes(after, [p("B"), p("C")], guide);
    // The new arrow covers neither saved arrow, whichever way they point.
    const line = (key: string) => [...after.edges[key]!.points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    expect(line(p("B"))).not.toEqual(line(q));
    expect(line(p("B"))).not.toEqual(line(r));
    const reopened = await open(base + parallel + union, guide, serializeLayout(after));
    expect(reopened.report).toEqual({ added: 0, removed: 0 });
    expect(reopened.layout).toEqual(after);
  });
});
