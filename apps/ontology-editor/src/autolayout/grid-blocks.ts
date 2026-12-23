// The graph that ELK sees (spec 0021 FR-10, ADR-1015): a grid is one leaf with its current size (a new one
// with its preferred size), and an arrow of a bar or heading is laid out as if it ended at the grid. ELK can't keep the
// positions of the bars, which overlap each other, or of the headings; they are arranged afterwards.
import { descendantsOf, treeKinds, type DiagramEdge, type DiagramNode, type FrameTree, type Layout } from "../model/index.ts";
import { gridSize, type FrameContext, type Size } from "../layout/index.ts";

export interface Blocks {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  /** The tree without grids. */
  tree: FrameTree;
  /** Size of every grid. */
  sizes: ReadonlyMap<string, Size>;
}

function blockSize(ctx: FrameContext, key: string, current: Layout | undefined): Size {
  const { min, preferred } = gridSize(ctx, key);
  const box = current?.grids?.[key] ? current.nodes[key] : undefined;
  return box ? { w: Math.max(min.w, box.w), h: Math.max(min.h, box.h) } : preferred;
}

export function gridBlocks(graph: { nodes: DiagramNode[]; edges: DiagramEdge[] }, ctx: FrameContext, current: Layout | undefined): Blocks {
  const kinds = treeKinds(ctx.tree);
  const grids = ctx.tree.frames.filter((f) => f.grid);
  const blockOf = new Map(grids.flatMap((f) => descendantsOf(ctx.tree, f.key).map((bar) => [bar, f.key])));
  const edges = graph.edges.flatMap((e) => {
    const [source, target] = [blockOf.get(e.source) ?? e.source, blockOf.get(e.target) ?? e.target];
    const inside = source === target && e.source !== e.target; // between two bars or headings of one grid
    return inside ? [] : [{ ...e, source, target }];
  });
  return {
    nodes: graph.nodes.filter((n) => kinds.get(n.key) !== "bar"),
    edges,
    tree: { frames: ctx.tree.frames.filter((f) => !f.grid), parent: new Map([...ctx.tree.parent].filter(([member]) => !blockOf.has(member))) },
    sizes: new Map(grids.map((f) => [f.key, blockSize(ctx, f.key, current)])),
  };
}
