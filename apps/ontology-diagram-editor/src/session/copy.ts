// What a copy takes (spec 0003 FR-1 - FR-5, FR-8): a pure query over the visible graph of the shown
// level and its current, possibly unsaved layout. Selected shapes and the visible edges with both
// ends selected; everything visible when no shape is selected; refused for an edge selection or a
// level that shows nothing. The visible frame tree goes along (spec 0006 FR-13): drawio-export makes
// copied frames containers and draws a member copied without its frame as a plain shape. A grid takes its bars
// along, and a dot is refused like an edge (spec 0021 FR-17).
import { frameOf, type DiagramEdge, type DiagramNode, type FrameTree, type Layout, type Level } from "../model/index.ts";
import { selectedNodeKeys } from "./selection.ts";
import { currentLayout, visibleAt, type SessionState } from "./state.ts";

export interface CopyPart {
  level: Level;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  /** The frame tree of the shown level, not only of the copied part. */
  frames: FrameTree;
  /** Every shape of the shown level, not only of the copied part. */
  shown: DiagramNode[];
  layout: Layout;
}

export type CopyRefusal = { refused: "edge" } | { refused: "crossing" } | { refused: "empty" };

/** The selected shapes, and the bars of the selected grids. */
function selectedWithBars(state: SessionState, frames: FrameTree): Set<string> {
  const keys = selectedNodeKeys(state.selection);
  return new Set(keys.flatMap((key) => (frameOf(frames, key)?.grid ? [key, ...frameOf(frames, key)!.members] : [key])));
}

export function partToCopy(state: SessionState): CopyPart | CopyRefusal {
  if (state.selection?.kind === "edge" || state.selection?.kind === "crossing") return { refused: state.selection.kind };
  const visible = visibleAt(state);
  if (!visible.nodes.length) return { refused: "empty" };
  const layout = currentLayout(state);
  const { frames, nodes: shown } = visible;
  const selected = selectedWithBars(state, frames);
  const nodes = shown.filter((n) => selected.has(n.key));
  if (!nodes.length) return { level: state.level, nodes: shown, edges: visible.edges, frames, shown, layout };
  const edges = visible.edges.filter((e) => selected.has(e.source) && selected.has(e.target));
  return { level: state.level, nodes, edges, frames, shown, layout };
}
