// Frames (spec 0006, spec 0019; ADR-1008, ADR-1013): the frame tree of a level, built from the user's
// settled choices. Only `visibleGraph` calls `frameTree`; everything else reads its result.
import type { FrameChoices } from "./frame-choices.ts";
import type { DiagramNode, Level } from "./graph.ts";

/** An owner drawn as a frame around its members (the shapes the user put inside). */
export interface Frame {
  /** The owner's key, which is also the frame box's key in the layout. */
  key: string;
  /** Member keys, sorted. Empty for a frame nothing was put in. */
  members: string[];
  /** The frame this owner is itself a member of. */
  parent?: string;
  /** Number of ancestor frames: 0 for an outermost frame. */
  depth: number;
}

export interface FrameTree {
  /** Outer frames first: by depth, then key. */
  frames: Frame[];
  /** member key -> owner key, for every membership. */
  parent: ReadonlyMap<string, string>;
}

export const EMPTY_FRAME_TREE: FrameTree = { frames: [], parent: new Map() };

function depthOf(parent: ReadonlyMap<string, string>, key: string): number {
  let depth = 0;
  for (let p = parent.get(key); p !== undefined; p = parent.get(p)) depth++;
  return depth;
}

function buildFrames(parent: ReadonlyMap<string, string>, owners: ReadonlySet<string>): Frame[] {
  const members = new Map<string, string[]>([...owners].map((o) => [o, []]));
  for (const [member, owner] of parent) members.get(owner)!.push(member);
  const frames = [...members].map(([key, list]): Frame => {
    const frame: Frame = { key, members: list.sort(), depth: depthOf(parent, key) };
    const p = parent.get(key);
    if (p !== undefined) frame.parent = p;
    return frame;
  });
  return frames.sort((a, b) => a.depth - b.depth || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

/**
 * The frame tree at `level` from settled choices: every frame made and every member added at this or
 * a less detailed level (spec 0019 FR-7).
 */
export function frameTree(choices: FrameChoices, level: Level): FrameTree {
  const owners = new Set<string>();
  const parent = new Map<string, string>();
  for (const at of [1, 2, 3, 4] as const) {
    const own = at <= level ? choices[at] : undefined;
    if (!own) continue;
    for (const owner of own.made) owners.add(owner);
    for (const [owner, members] of Object.entries(own.members)) for (const member of members) parent.set(member, owner);
  }
  return owners.size ? { frames: buildFrames(parent, owners), parent } : EMPTY_FRAME_TREE;
}

/** The frame whose owner is `key`, if `key` is drawn as a frame. */
export function frameOf(tree: FrameTree, key: string): Frame | undefined {
  return tree.frames.find((f) => f.key === key);
}

/** The frames containing `key`, innermost first. */
export function ancestorsOf(tree: FrameTree, key: string): string[] {
  const result: string[] = [];
  for (let p = tree.parent.get(key); p !== undefined; p = tree.parent.get(p)) result.push(p);
  return result;
}

/** Every member of `key`'s frame, transitively (members of nested frames too), parents first. */
export function descendantsOf(tree: FrameTree, key: string): string[] {
  const result: string[] = [];
  const queue = [key];
  for (let k = queue.shift(); k !== undefined; k = queue.shift()) {
    const members = frameOf(tree, k)?.members ?? [];
    result.push(...members);
    queue.push(...members);
  }
  return result;
}

/**
 * The second label line of a frame (FR-6, plan 0006): an individual's type labels joined with ", "
 * (`individual` if it has none); `class` for a class or an external node.
 */
export function frameTypeLine(node: Pick<DiagramNode, "kind" | "types">): string {
  if (node.kind !== "individual") return "class";
  return node.types?.length ? node.types.join(", ") : "individual";
}
