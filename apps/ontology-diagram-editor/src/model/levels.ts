// Visibility levels (spec 0002 FR-1 - FR-4): the four levels, their labels, and the one filter
// every consumer uses to get the diagram of a level, so hidden elements are never drawn, laid out,
// selected or saved.
import { frameTree, type FrameTree } from "./frames.ts";
import type { DiagramEdge, DiagramGraph, DiagramNode, Level } from "./graph.ts";

export const LEVELS: readonly { level: Level; label: string }[] = [
  { level: 1, label: "1: core" },
  { level: 2, label: "2: basic" },
  { level: 3, label: "3: detailed" },
  { level: 4, label: "4: technical" },
];

/** The level of an element without a (valid) level value. */
export const DEFAULT_LEVEL: Level = 4;

/** Values above 4 count as 4, below 1 as 1 (FR-1). */
export function clampLevel(value: number): Level {
  return Math.min(4, Math.max(1, Math.trunc(value))) as Level;
}

export const levelLabel = (level: Level): string => LEVELS[level - 1]!.label;

export interface VisibleGraph {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  /** Owners drawn as frames and their members (spec 0006 FR-5, FR-7). */
  frames: FrameTree;
}

/**
 * The part of a graph drawn at `level`: nodes whose level <= it (FR-3), and edges whose ends are
 * both visible and whose own level, if any, is <= it (FR-4). Order is kept. Frame links accepted
 * as membership (spec 0006 FR-5, FR-7) are left out of `edges` and returned as `frames`.
 */
export function visibleGraph(graph: Pick<DiagramGraph, "nodes" | "edges">, level: Level): VisibleGraph {
  const nodes = graph.nodes.filter((n) => n.level <= level);
  const shown = new Set(nodes.map((n) => n.key));
  const { tree, accepted } = frameTree(graph.edges, shown, level);
  const edges = graph.edges.filter(
    (e) => shown.has(e.source) && shown.has(e.target) && (e.level ?? 1) <= level && !accepted.has(e.key),
  );
  return { nodes, edges, frames: tree };
}
