// Merge a saved (or in-memory) layout with a possibly changed graph (FR-18, ADR-0003): keep what
// still exists, resize boxes whose label width changed, re-route only edges that no longer fit,
// place new elements without moving others, and count what is new and what was removed.
import type { DiagramGraph, Layout } from "../model/index.ts";
import { nodeSize, placeNew, type TextMeasurer } from "../autolayout/index.ts";

export interface MergeOptions {
  measure: TextMeasurer;
}

export interface Merged {
  layout: Layout;
  added: number;
  removed: number;
}

/**
 * A stored width is kept unless the label now measures clearly different. Fonts differ a little
 * between browsers, so a small difference means "same label" and keeps the picture identical.
 */
function changedWidth(stored: number, measured: number): boolean {
  return Math.abs(stored - measured) > Math.max(8, stored * 0.15);
}

function resizedNodes(graph: Pick<DiagramGraph, "nodes">, layout: Layout, measure: TextMeasurer): { nodes: Layout["nodes"]; resized: Set<string> } {
  const nodes = { ...layout.nodes };
  const resized = new Set<string>();
  for (const n of graph.nodes) {
    const box = nodes[n.key];
    if (!box) continue;
    const size = nodeSize(n.label, measure);
    if (changedWidth(box.w, size.w) || box.h !== size.h) {
      nodes[n.key] = { ...box, ...size };
      resized.add(n.key);
    }
  }
  return { nodes, resized };
}

function countMissing(keys: string[], present: Set<string>): number {
  return keys.filter((k) => !present.has(k)).length;
}

export function mergeLayout(graph: Pick<DiagramGraph, "nodes" | "edges">, layout: Layout, options: MergeOptions): Merged {
  const { nodes, resized } = resizedNodes(graph, layout, options.measure);
  const placed = placeNew(graph, { nodes, edges: layout.edges }, { ...options, resized });
  const graphKeys = new Set([...graph.nodes.map((n) => n.key), ...graph.edges.map((e) => e.key)]);
  const layoutKeys = new Set([...Object.keys(layout.nodes), ...Object.keys(layout.edges)]);
  return {
    layout: placed,
    added: countMissing([...graphKeys], layoutKeys),
    removed: countMissing([...layoutKeys], graphKeys),
  };
}
