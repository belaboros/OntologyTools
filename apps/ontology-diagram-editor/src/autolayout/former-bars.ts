// Bars and headings that left their grid (spec 0021 FR-2, plan 0021 "Former bars"; spec 0022 FR-3): their box means
// nothing outside the grid, so each goes on a free spot around the centre of the grid it was in.
import type { FrameTree, Layout, Point } from "../model/index.ts";

/** Shape -> the centre to look for a free spot around, in the order in which the shapes are placed. */
export type Near = ReadonlyMap<string, Point>;

/** What is arranged in a grid in `layout`, but not in `tree`, with the centre of their old grid. */
export function formerBars(layout: Layout, tree: FrameTree): Near {
  const isBar = new Set(tree.frames.flatMap((f) => (f.grid ? f.members : [])));
  const near = new Map<string, Point>();
  for (const [grid, bars] of Object.entries(layout.grids ?? {})) {
    const box = layout.nodes[grid];
    if (!box) continue;
    for (const bar of bars) if (!isBar.has(bar)) near.set(bar, [box.x + box.w / 2, box.y + box.h / 2]);
  }
  return near;
}
