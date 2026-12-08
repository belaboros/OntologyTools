// What is visible at a level before frames (spec 0002 FR-3, FR-4; spec 0019 "Link"): the one filter
// that both `visibleGraph` and the rules for frame choices use.
import type { DiagramEdge, DiagramGraph, DiagramNode, Level } from "./graph.ts";

/** `ranges` and `closedLists` only give the order of a grid's columns and rows (spec 0021 FR-9). */
export type GraphPart = Pick<DiagramGraph, "nodes" | "edges"> & Partial<Pick<DiagramGraph, "ranges" | "closedLists">>;

export interface LevelPart {
  nodes: DiagramNode[];
  /** Keys of `nodes`. */
  shown: ReadonlySet<string>;
  /** Edges whose ends are both visible and whose own level, if any, is <= the level. */
  edges: DiagramEdge[];
}

/** The nodes and edges of a level if there were no frames. Order is kept. */
export function linksAt(graph: GraphPart, level: Level): LevelPart {
  const nodes = graph.nodes.filter((n) => n.level <= level);
  const shown = new Set(nodes.map((n) => n.key));
  const edges = graph.edges.filter((e) => shown.has(e.source) && shown.has(e.target) && (e.level ?? 1) <= level);
  return { nodes, shown, edges };
}
