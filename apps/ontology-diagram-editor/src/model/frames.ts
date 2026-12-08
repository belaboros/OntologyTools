// Frames (spec 0006, spec 0019; ADR-1008, ADR-1013): the frame tree of a level, built from the user's
// settled choices. A crossing grid is a frame whose members are its bars (spec 0021, ADR-1015)
// and, with class shapes, its two classes (spec 0022, ADR-1017). Only `visibleGraph` calls `frameTree`; everything else reads its result.
import type { Taken } from "./claims.ts";
import { takenAt, type FrameChoices } from "./frame-choices.ts";
import type { DiagramNode, Level } from "./graph.ts";
import { gridPart, headingsOf, type GridDirection, type GridPart } from "./grids.ts";
import type { BoxKind } from "./layout.ts";
import { linksAt, type GraphPart, type LevelPart } from "./links.ts";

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
  /** Only for a crossing grid: its classes, ordered bars and crossings. `members` are then everything arranged in it: its bars and headings. */
  grid?: GridPart;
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

/** Grid -> what it holds at the level. */
function shownGrids(graph: GraphPart, part: LevelPart, taken: Taken): Map<string, GridPart> {
  const claimed = new Map<string, Map<string, GridDirection>>([...taken.grids.keys()].map((owner) => [owner, new Map()]));
  for (const [bar, { grid, direction }] of taken.claims) claimed.get(grid)!.set(bar, direction);
  return new Map([...taken.grids].map(([owner, { level, choice }]) => [owner, gridPart(graph, part, { owner, choice, definedAt: level, claimed: claimed.get(owner)! })]));
}

/**
 * The frame tree at `level` from settled choices: every frame made, every member added and every grid
 * made at this or a less detailed level (spec 0019 FR-7, spec 0021 FR-11).
 */
export function frameTree(graph: GraphPart, level: Level, choices: FrameChoices, part: LevelPart = linksAt(graph, level)): FrameTree {
  const taken = takenAt(graph, choices, level);
  const grids = shownGrids(graph, part, taken);
  const parent = new Map([...taken.parents].map(([member, { owner }]) => [member, owner]));
  for (const [owner, grid] of grids) for (const key of [...grid.columns, ...grid.rows, ...headingsOf(grid)]) parent.set(key, owner);
  const owners = new Set([...taken.made.keys(), ...grids.keys()]);
  if (!owners.size) return EMPTY_FRAME_TREE;
  const frames = buildFrames(parent, owners).map((f): Frame => (grids.has(f.key) ? { ...f, grid: grids.get(f.key)! } : f));
  return { frames, parent };
}

/** The frame whose owner is `key`, if `key` is drawn as a frame. */
export function frameOf(tree: FrameTree, key: string): Frame | undefined {
  return tree.frames.find((f) => f.key === key);
}

/** What the shapes of a tree are drawn as; every other shape is a plain one. */
export function treeKinds(tree: FrameTree): Map<string, BoxKind> {
  const kinds = new Map<string, BoxKind>();
  for (const { key, grid, members } of tree.frames) {
    kinds.set(key, grid ? "grid" : "frame");
    if (grid) for (const key of members) kinds.set(key, "bar");
  }
  return kinds;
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
