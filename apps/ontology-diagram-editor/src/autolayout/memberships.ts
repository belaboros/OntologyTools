// Moves shapes whose membership changed (spec 0019 FR-6): a released shape to a free spot just outside
// the frames it was in, an entering one to a free spot inside its frame, which grows with the frames
// around it. Boxes move as when the user drags them (`moveNodes`); nothing else moves.
import { ancestorsOf, frameOf, type Box, type FrameTree, type Layout } from "../model/index.ts";
import { growFrames, moveNodes, type FrameContext } from "../layout/index.ts";
import { spotBeside, spotInside } from "./spots.ts";

/** A shape that is no longer a member of the frame `from`. */
export interface Release {
  member: string;
  from: string;
}

export interface FrameChange {
  /** Shapes that got a (new) frame. */
  entered: readonly string[];
  released: readonly Release[];
}

/** The tree without the memberships of `pending`, so a frame never grows to a shape still on its way. */
function withoutMembers(tree: FrameTree, pending: ReadonlySet<string>): FrameTree {
  return {
    frames: tree.frames.map((f) => ({ ...f, members: f.members.filter((m) => !pending.has(m)) })),
    parent: new Map([...tree.parent].filter(([member]) => !pending.has(member))),
  };
}

function moveTo(layout: Layout, key: string, spot: Box, ctx: FrameContext): Layout {
  const box = layout.nodes[key]!;
  const moved = moveNodes(layout, [key], spot.x - box.x, spot.y - box.y, { rules: ctx.rules, frames: ctx });
  return growFrames(moved, ctx, ancestorsOf(ctx.tree, key));
}

/** The outermost frame that still holds `from`; undefined if the release needs no move. */
function leftFrame(layout: Layout, ctx: FrameContext, { member, from }: Release): string | undefined {
  if (!layout.nodes[member] || ctx.tree.parent.has(member) || !frameOf(ctx.tree, from)) return undefined;
  const around = [from, ...ancestorsOf(ctx.tree, from)];
  const outermost = around[around.length - 1]!;
  return around.includes(member) || !layout.nodes[outermost] ? undefined : outermost;
}

/** True if the centre of a member lies outside its frame: it belongs to it, but was never put in. */
function isOutside(nodes: Layout["nodes"], member: string, owner: string): boolean {
  const box = nodes[member];
  const frame = nodes[owner];
  if (!box || !frame) return false;
  const [x, y] = [box.x + box.w / 2, box.y + box.h / 2];
  return x < frame.x || x > frame.x + frame.w || y < frame.y || y > frame.y + frame.h;
}

/**
 * The members to put in their frames: those that just entered and those that lie outside, deepest frames
 * first. The bars of a grid are arranged, not moved (spec 0021).
 */
function entering(layout: Layout, tree: FrameTree, entered: readonly string[]): string[] {
  const asked = new Set(entered);
  const deepestFirst = [...tree.frames].sort((a, b) => b.depth - a.depth);
  return deepestFirst.flatMap((f) =>
    layout.nodes[f.key] && !f.grid ? f.members.filter((m) => layout.nodes[m] && (asked.has(m) || isOutside(layout.nodes, m, f.key))) : [],
  );
}

/** Applies the moves of a change to a layout whose boxes already have the right kind. */
export function applyMemberships(layout: Layout, ctx: FrameContext, change: FrameChange): Layout {
  const waiting = entering(layout, ctx.tree, change.entered);
  const pending = new Set(waiting);
  let next = layout;
  for (const release of change.released) {
    const frame = leftFrame(next, ctx, release);
    const still = { ...ctx, tree: withoutMembers(ctx.tree, pending) };
    if (frame) next = moveTo(next, release.member, spotBeside(next.nodes, still, release.member, frame), still);
  }
  for (const key of waiting) {
    pending.delete(key);
    const now = { ...ctx, tree: withoutMembers(ctx.tree, pending) };
    next = moveTo(next, key, spotInside(next.nodes, now, key, ctx.tree.parent.get(key)!), now);
  }
  return next;
}
