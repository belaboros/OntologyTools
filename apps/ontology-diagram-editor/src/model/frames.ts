// Frames (spec 0006 FR-5, FR-7; ADR-0008): resolves the frame-link candidates visible at a level
// into a frame tree. Only `visibleGraph` calls `frameTree`; everything else reads its result.
import type { DiagramEdge, DiagramNode, Level } from "./graph.ts";

/** An owner drawn as a frame around its members (its accepted frame links' targets). */
export interface Frame {
  /** The owner's key, which is also the frame box's key in the layout. */
  key: string;
  /** Member keys, sorted. Empty for a frame whose members are all hidden (FR-7). */
  members: string[];
  /** The frame this owner is itself a member of. */
  parent?: string;
  /** Number of ancestor frames: 0 for an outermost frame. */
  depth: number;
}

export interface FrameTree {
  /** Outer frames first: by depth, then key. */
  frames: Frame[];
  /** member key -> owner key, for every accepted frame link. */
  parent: ReadonlyMap<string, string>;
}

export const EMPTY_FRAME_TREE: FrameTree = { frames: [], parent: new Map() };

export interface ResolvedFrames {
  tree: FrameTree;
  /** Keys of the frame links drawn as membership; they are not drawn as edges. */
  accepted: ReadonlySet<string>;
}

const edgeLevel = (e: DiagramEdge): number => e.level ?? 1;

/**
 * The owner and member of a frame link. A type edge `x a C` points from the member to the owner
 * (FR-4: the class is the frame); every other frame link points from owner to member (FR-1 - FR-3).
 */
export function linkEnds(e: DiagramEdge): { owner: string; member: string } {
  return e.kind === "type" ? { owner: e.target, member: e.source } : { owner: e.source, member: e.target };
}

interface Link {
  key: string;
  owner: string;
  member: string;
  level: number;
}

const toLink = (e: DiagramEdge): Link => ({ key: e.key, ...linkEnds(e), level: edgeLevel(e) });

function byOwnerThenMember(a: Link, b: Link): number {
  if (a.owner !== b.owner) return a.owner < b.owner ? -1 : 1;
  if (a.member !== b.member) return a.member < b.member ? -1 : 1;
  return 0;
}

function isAncestor(parent: ReadonlyMap<string, string>, candidate: string, of: string): boolean {
  for (let p = parent.get(of); p !== undefined; p = parent.get(p)) if (p === candidate) return true;
  return false;
}

/** FR-5 over the visible candidate links, in owner-IRI then member-IRI order. */
function acceptLinks(links: Link[]): { parent: Map<string, string>; accepted: Set<string> } {
  const parent = new Map<string, string>();
  const accepted = new Set<string>();
  for (const { key, owner, member } of [...links].sort(byOwnerThenMember)) {
    if (parent.has(member) || member === owner || isAncestor(parent, member, owner)) continue;
    parent.set(member, owner);
    accepted.add(key);
  }
  return { parent, accepted };
}

/**
 * Owners drawn as empty frames (FR-7): visible, with candidate links whose own level is shown, and
 * none of those links has a visible member.
 */
function emptyOwners(candidates: Link[], shown: ReadonlySet<string>, level: Level): Set<string> {
  const hasVisibleMember = new Set<string>();
  const owners = new Set<string>();
  for (const l of candidates) {
    if (!shown.has(l.owner) || l.level > level) continue;
    owners.add(l.owner);
    if (shown.has(l.member)) hasVisibleMember.add(l.owner);
  }
  for (const o of hasVisibleMember) owners.delete(o);
  return owners;
}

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
 * The frame tree at `level` (FR-5, FR-7). `edges` are all edges of the graph; `shown` the visible
 * node keys.
 */
export function frameTree(edges: readonly DiagramEdge[], shown: ReadonlySet<string>, level: Level): ResolvedFrames {
  const candidates = edges.filter((e) => e.frameLink).map(toLink);
  if (candidates.length === 0) return { tree: EMPTY_FRAME_TREE, accepted: new Set() };
  const visible = candidates.filter((l) => shown.has(l.owner) && shown.has(l.member) && l.level <= level);
  const { parent, accepted } = acceptLinks(visible);
  const owners = new Set([...parent.values(), ...emptyOwners(candidates, shown, level)]);
  return { tree: { frames: buildFrames(parent, owners), parent }, accepted };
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
