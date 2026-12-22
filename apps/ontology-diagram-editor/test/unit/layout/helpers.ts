import type { DiagramGraph, Layout } from "../../../src/model/index.ts";
import { plainContext, routeBetween } from "../../support/edits.ts";
import { RULES } from "../../support/guide.ts";

/** Deterministic PRNG (mulberry32), so property-based tests are reproducible. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomInt(next: () => number, min: number, max: number): number {
  return min + Math.floor(next() * (max - min + 1));
}

/** Nodes on a grid, every edge routed alone: a simple valid layout for any graph. */
export function gridLayout(graph: Pick<DiagramGraph, "nodes" | "edges">, columns = 5): Layout {
  const layout: Layout = { nodes: {}, edges: {} };
  graph.nodes.forEach((n, i) => {
    layout.nodes[n.key] = { x: (i % columns) * 220, y: Math.floor(i / columns) * 140, w: 120, h: 40 };
  });
  for (const e of graph.edges) {
    layout.edges[e.key] = { points: routeBetween(layout.nodes[e.source]!, layout.nodes[e.target]!, plainContext(RULES)), label: { dx: 0, dy: -10 } };
  }
  return layout;
}
