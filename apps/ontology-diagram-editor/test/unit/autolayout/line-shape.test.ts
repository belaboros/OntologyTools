// Spec 0007 FR-6, AC-7: auto-layout routes in the guide's line shape.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isOrthogonal, isValidRoute, parseEdgeKey, type Box, type DiagramGraph, type Layout } from "../../../src/model/index.ts";
import { autoLayout } from "../../../src/autolayout/index.ts";
import { readOntology } from "../../../src/reader/index.ts";
import { measureText, ORTHOGONAL, VARIANT_B } from "../../support/guide.ts";

function acme(): DiagramGraph {
  const r = readOntology(readFileSync(new URL("../../fixtures/acme-v5.owl.ttl", import.meta.url), "utf8"));
  if (!r.ok) throw new Error(r.error.message);
  return r.graph;
}

const apart = (a: Box, b: Box) => a.x + a.w < b.x || b.x + b.w < a.x || a.y + a.h < b.y || b.y + b.h < a.y;

function ends(layout: Layout, key: string): [Box, Box] {
  const p = parseEdgeKey(key)!;
  return [layout.nodes[p.subject]!, layout.nodes[p.object]!];
}

describe("auto-layout line shape (AC-7)", () => {
  it("straight: every edge of the test ontology is one segment", async () => {
    const layout = await autoLayout(acme(), { guide: VARIANT_B, measure: measureText });
    const routes = Object.entries(layout.edges);
    expect(routes.length).toBeGreaterThan(10);
    for (const [key, route] of routes) {
      const [s, t] = ends(layout, key);
      expect(isValidRoute(route.points, s, t, "straight"), key).toBe(true);
      if (s !== t && apart(s, t)) expect(route.points, key).toHaveLength(2);
    }
  });

  it("orthogonal: every segment is horizontal or vertical", async () => {
    const layout = await autoLayout(acme(), { guide: ORTHOGONAL, measure: measureText });
    for (const [key, route] of Object.entries(layout.edges)) {
      const [s, t] = ends(layout, key);
      expect(isOrthogonal(route.points), key).toBe(true);
      expect(isValidRoute(route.points, s, t, "orthogonal"), key).toBe(true);
    }
  });
});
