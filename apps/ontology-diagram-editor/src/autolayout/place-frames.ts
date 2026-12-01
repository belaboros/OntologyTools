// Placing new elements around a kept layout with frames (spec 0006 FR-8): a new member of a kept
// frame goes inside that frame, a new frame is fitted around its members (an empty one gets its
// default size near its neighbours), and finally every frame grows to keep its members inside.
import { ancestorsOf, type Box, type Layout } from "../model/index.ts";
import { growFrames, minFrameBox, type FrameContext } from "../layout/index.ts";

/** Where to look for a free spot, and which boxes count as obstacles. */
export interface Spot {
  centre: [number, number] | undefined;
  obstacles: Box[];
}

const centreOf = (b: Box): [number, number] => [b.x + b.w / 2, b.y + b.h / 2];

/**
 * For a new member of a kept frame: the frame's centre, with the frame and its ancestors not counted
 * as obstacles (the member goes inside them). Undefined when `key` has no kept frame.
 */
export function spotInFrame(ctx: FrameContext | undefined, key: string, nodes: Layout["nodes"]): Spot | undefined {
  const owner = ctx?.tree.parent.get(key);
  const frame = owner === undefined ? undefined : nodes[owner];
  if (!ctx || owner === undefined || !frame) return undefined;
  const enclosing = new Set([owner, ...ancestorsOf(ctx.tree, owner)]);
  const obstacles = Object.entries(nodes).flatMap(([k, b]) => (enclosing.has(k) ? [] : [b]));
  return { centre: centreOf(frame), obstacles };
}

export type FindSpot = (key: string, size: { w: number; h: number }, nodes: Layout["nodes"]) => Box;

/** Places the frames that have no box yet, deepest first: fitted around members, or at a free spot. */
export function placeNewFrames(ctx: FrameContext, nodes: Layout["nodes"], findSpot: FindSpot): void {
  const deepestFirst = [...ctx.tree.frames].sort((a, b) => b.depth - a.depth);
  for (const f of deepestFirst) {
    if (nodes[f.key]) continue;
    const layout: Layout = { nodes, edges: {} };
    const fitted = minFrameBox(layout, ctx, f.key);
    const hasMembers = f.members.some((m) => nodes[m]);
    nodes[f.key] = hasMembers ? fitted : findSpot(f.key, { w: fitted.w, h: fitted.h }, nodes);
  }
}

/** Grows every frame around its members; returns the final boxes. */
export function grownBoxes(ctx: FrameContext, nodes: Layout["nodes"]): Layout["nodes"] {
  return growFrames({ nodes, edges: {} }, ctx).nodes;
}

/** Sorted keys of the frames that have a box. */
export function frameKeys(ctx: FrameContext | undefined, nodes: Layout["nodes"]): string[] | undefined {
  if (!ctx) return undefined;
  const keys = ctx.tree.frames.map((f) => f.key).filter((k) => nodes[k]);
  return keys.length ? keys.sort() : undefined;
}
