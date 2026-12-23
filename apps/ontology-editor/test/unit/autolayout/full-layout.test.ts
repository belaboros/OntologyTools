import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Box, DiagramGraph } from "../../../src/model/index.ts";
import { autoLayout } from "../../../src/autolayout/index.ts";
import { readOntology } from "../../../src/reader/index.ts";
import { largeOntology, type LargeOptions } from "../../fixtures/generate-large.ts";
import { VARIANT_B, RULES } from "../../support/guide.ts";
import { budget } from "../../support/perf-budget.ts";
import { invalidRoutes, moveNode, plainContext } from "../../support/edits.ts";

const measure = (text: string) => text.length * 7;

function read(text: string): DiagramGraph {
  const result = readOntology(text);
  if (!result.ok) throw new Error(result.error.message);
  return result.graph;
}

function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

function overlappingPairs(nodes: Record<string, Box>): string[] {
  const entries = Object.entries(nodes);
  const pairs: string[] = [];
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      if (overlaps(entries[i]![1], entries[j]![1])) pairs.push(`${entries[i]![0]} / ${entries[j]![0]}`);
    }
  }
  return pairs;
}

describe("autoLayout (FR-10)", () => {
  it.each<[string, LargeOptions]>([
    ["200-element fixture", {}],
    ["AC-14: 200-element fixture + 20 marked hasValue", { hasValue: 20 }],
  ])("%s: < 3 s, no overlapping boxes, one straight, valid route per arrow", async (_name, options) => {
    const { text, elements } = largeOntology(options);
    const started = performance.now();
    const graph = read(text);
    expect(graph.nodes.length + graph.edges.length).toBe(elements);
    expect(elements).toBeGreaterThanOrEqual(200);
    const layout = await autoLayout(graph, { guide: VARIANT_B, measure });
    const elapsed = performance.now() - started;
    expect(elapsed).toBeLessThan(budget(3000)); // spec 0001 FR-10; ×PERF_BUDGET_FACTOR in CI (ADR-1023)
    expect(Object.keys(layout.nodes).sort()).toEqual(graph.nodes.map((n) => n.key).sort());
    expect(Object.keys(layout.edges).sort()).toEqual(graph.edges.map((e) => e.key).sort());
    expect(overlappingPairs(layout.nodes)).toEqual([]);
    expect(invalidRoutes(layout)).toEqual([]);
    for (const { key, source, target } of graph.edges) if (source !== target) expect(layout.edges[key]!.points, key).toHaveLength(2);
    expect(graph.edges.filter((e) => e.kind === "value")).toHaveLength(options.hasValue ?? 0);
  });

  it("AC-9: value edge gets a valid route, no overlaps", async () => {
    const graph = read(readFileSync(new URL("../../fixtures/has-value.owl.ttl", import.meta.url), "utf8"));
    const layout = await autoLayout(graph, { guide: VARIANT_B, measure });
    const key = "value http://example.org/hv#PlatformResource http://example.org/hv#createdIn http://example.org/hv#LAB";
    expect(layout.edges[key]?.points.length).toBeGreaterThanOrEqual(2);
    expect(layout.edges[key]?.label).toBeDefined();
    expect(overlappingPairs(layout.nodes)).toEqual([]);
    expect(invalidRoutes(layout)).toEqual([]);
  });

  it("uses integer coordinates everywhere", async () => {
    const layout = await autoLayout(read(largeOntology().text), { guide: VARIANT_B, measure });
    const numbers = [
      ...Object.values(layout.nodes).flatMap((b) => [b.x, b.y, b.w, b.h]),
      ...Object.values(layout.edges).flatMap((e) => [...e.points.flat(), e.label?.dx ?? 0, e.label?.dy ?? 0]),
    ];
    expect(numbers.every(Number.isInteger)).toBe(true);
  });

  it("acme v2: superclasses sit above subclasses, routes valid, labelled edges have label offsets", async () => {
    const graph = read(readFileSync(new URL("../../fixtures/acme-v2.owl.ttl", import.meta.url), "utf8"));
    const layout = await autoLayout(graph, { guide: VARIANT_B, measure });
    expect(overlappingPairs(layout.nodes)).toEqual([]);
    expect(invalidRoutes(layout)).toEqual([]);
    const resource = layout.nodes["http://analytical.platform.acme.org#PlatformResource"]!;
    const dashboard = layout.nodes["http://analytical.platform.acme.org#Dashboard"]!;
    expect(resource.y + resource.h).toBeLessThanOrEqual(dashboard.y);
    for (const edge of graph.edges) {
      if (edge.label) expect(layout.edges[edge.key]!.label, edge.key).toBeDefined();
      else expect(layout.edges[edge.key]!.label).toBeUndefined();
    }
  });

  it("auto-layout after moves recomputes every position", async () => {
    const graph = read(largeOntology().text);
    const first = await autoLayout(graph, { guide: VARIANT_B, measure });
    let moved = first;
    for (const key of Object.keys(first.nodes).slice(0, 10)) moved = moveNode(moved, key, 500, 500, plainContext(RULES));
    expect(moved).not.toEqual(first);
    const again = await autoLayout(graph, { guide: VARIANT_B, measure });
    expect(again).toEqual(first);
  });

  it("an empty graph gives an empty layout", async () => {
    expect(await autoLayout({ nodes: [], edges: [] }, { guide: VARIANT_B, measure })).toEqual({ nodes: {}, edges: {} });
  });
});
