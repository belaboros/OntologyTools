// What a copy takes (spec 0003 FR-1 - FR-5, FR-8): a pure query over the visible graph of the shown
// level and its current, possibly unsaved layout. Selected shapes and the visible edges with both
// ends selected; everything visible when no shape is selected; refused for an edge selection or a
// level that shows nothing.
import { visibleGraph, type DiagramEdge, type DiagramNode, type Layout, type Level } from "../model/index.ts";
import { selectedNodeKeys } from "./selection.ts";
import { currentLayout, type SessionState } from "./state.ts";

export interface CopyPart {
  level: Level;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  layout: Layout;
}

export type CopyRefusal = { refused: "edge" } | { refused: "empty" };

export function partToCopy(state: SessionState): CopyPart | CopyRefusal {
  if (state.selection?.kind === "edge") return { refused: "edge" };
  const visible = state.graph ? visibleGraph(state.graph, state.level) : { nodes: [], edges: [] };
  if (!visible.nodes.length) return { refused: "empty" };
  const layout = currentLayout(state);
  const selected = new Set(selectedNodeKeys(state.selection));
  const nodes = visible.nodes.filter((n) => selected.has(n.key));
  if (!nodes.length) return { level: state.level, nodes: visible.nodes, edges: visible.edges, layout };
  const edges = visible.edges.filter((e) => selected.has(e.source) && selected.has(e.target));
  return { level: state.level, nodes, edges, layout };
}
