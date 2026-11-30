import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Box } from "../../../src/model/index.ts";
import { load, mergeLayout, reload, serializeLayout } from "../../../src/codec/index.ts";
import { moveNode } from "../../../src/layout/index.ts";
import { readOntology } from "../../../src/reader/index.ts";
import { invalidRoutes } from "../layout/helpers.ts";

const measure = (text: string) => text.length * 7;
const NS = "http://analytical.platform.acme.org#";
const acme = readFileSync(new URL("../../fixtures/acme-v2.owl.ttl", import.meta.url), "utf8");
const saved = acme + "\n:Retired a owl:Class .\n";
const changed = acme + "\n:Brand a owl:Class .\n";

const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

async function doc(text: string, layoutText?: string) {
  const result = await load(text, layoutText, { measure });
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
    const merged = mergeLayout(read.graph, before.layout, { measure });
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
    const merged = mergeLayout(read.graph, before.layout, { measure: (t) => t.length * 7.3 });
    expect(merged.layout).toEqual(before.layout);
  });

  it("reload merges the in-memory layout, so unsaved moves survive", async () => {
    const first = await doc(acme);
    const moved = moveNode(first.layout, `${NS}Dashboard`, 50, 50);
    const result = await reload(changed, moved, { measure });
    if ("parseError" in result) throw new Error("parse");
    expect(result.layout.nodes[`${NS}Dashboard`]).toEqual(moved.nodes[`${NS}Dashboard`]);
    expect(result.report).toEqual({ added: 1, removed: 0 });
  });
});
