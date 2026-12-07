// The user's frame choices (spec 0019, ADR-1013): which frames were made and which members were added
// at each level. A choice also applies at every more detailed level. `settleFrames` is the one place
// with the rules between choices, levels and the ontology: one parent, no cycles, the less detailed
// level wins, and an entry needs its shapes and a link between them.
import type { Level } from "./graph.ts";
import { linksAt, type GraphPart, type LevelPart } from "./links.ts";

/** What one level defines. */
export interface LevelFrames {
  /** Owners of the frames made at this level, sorted. */
  made: string[];
  /** Owner -> members added at this level, sorted. The frame may be made at a less detailed level. */
  members: Record<string, string[]>;
}

export type FrameChoices = Partial<Record<Level, LevelFrames>>;

/**
 * Why an entry was dropped. `stale`: an element, the link or the frame is gone; `conflict`: a second
 * parent or a cycle; `redundant`: a less detailed level already says the same.
 */
export type DropReason = "stale" | "conflict" | "redundant";

export interface DroppedFrame {
  level: Level;
  owner: string;
  /** Absent for a dropped frame itself. */
  member?: string;
  reason: DropReason;
  /** The membership a `conflict` lost to: the member's parent, or for a cycle the owner's parent. */
  winner?: { owner: string; level: Level };
}

export interface SettledFrames {
  choices: FrameChoices;
  dropped: DroppedFrame[];
}

const ALL_LEVELS: readonly Level[] = [1, 2, 3, 4];

export const noFrames = (): LevelFrames => ({ made: [], members: {} });

const sortedUnique = (keys: readonly string[]): string[] => [...new Set(keys)].sort();

interface Parent {
  owner: string;
  level: Level;
}

/** What is settled so far, from level 1 up to the level being settled. */
interface Progress {
  made: Set<string>;
  parents: Map<string, Parent>;
  dropped: DroppedFrame[];
}

const pairKey = (a: string, b: string) => (a < b ? `${a} ${b}` : `${b} ${a}`);

/** True if `candidate` is `of` or a frame around it. */
function isSelfOrAncestor(parents: ReadonlyMap<string, Parent>, candidate: string, of: string): boolean {
  for (let key: string | undefined = of; key !== undefined; key = parents.get(key)?.owner) if (key === candidate) return true;
  return false;
}

type Verdict = "keep" | Pick<DroppedFrame, "reason" | "winner">;

/** The rules for one membership, against everything settled before it. */
function judge(progress: Progress, linked: ReadonlySet<string>, owner: string, member: string): Verdict {
  if (owner === member || !progress.made.has(owner) || !linked.has(pairKey(owner, member))) return { reason: "stale" };
  const parent = progress.parents.get(member);
  if (parent) return parent.owner === owner ? { reason: "redundant" } : { reason: "conflict", winner: { ...parent } };
  if (isSelfOrAncestor(progress.parents, member, owner)) return { reason: "conflict", winner: { ...progress.parents.get(owner)! } };
  return "keep";
}

function settleMade(progress: Progress, level: Level, made: readonly string[], shown: ReadonlySet<string>): string[] {
  return sortedUnique(made).filter((owner) => {
    const reason = progress.made.has(owner) ? "redundant" : shown.has(owner) ? undefined : "stale";
    if (reason) progress.dropped.push({ level, owner, reason });
    else progress.made.add(owner);
    return !reason;
  });
}

function settleMembers(progress: Progress, level: Level, members: LevelFrames["members"], part: LevelPart): LevelFrames["members"] {
  const linked = new Set(part.edges.map((e) => pairKey(e.source, e.target)));
  const kept: LevelFrames["members"] = {};
  for (const owner of Object.keys(members).sort()) {
    const list = sortedUnique(members[owner]!).filter((member) => {
      const verdict = judge(progress, linked, owner, member);
      if (verdict === "keep") progress.parents.set(member, { owner, level });
      else progress.dropped.push({ level, owner, member, ...verdict });
      return verdict === "keep";
    });
    if (list.length) kept[owner] = list;
  }
  return kept;
}

/**
 * Keeps the choices that are valid, from level 1 to level 4 (in a level: frames by owner, then
 * members by owner and member), and reports the others. A link visible at a level is visible at
 * every more detailed one, so what is valid at its own level is valid there too.
 */
export function settleFrames(graph: GraphPart, choices: FrameChoices): SettledFrames {
  const progress: Progress = { made: new Set(), parents: new Map(), dropped: [] };
  const settled: FrameChoices = {};
  for (const level of ALL_LEVELS) {
    const own = choices[level];
    if (!own) continue;
    const part = linksAt(graph, level);
    const made = settleMade(progress, level, own.made, part.shown);
    const members = settleMembers(progress, level, own.members, part);
    if (made.length || Object.keys(members).length) settled[level] = { made, members };
  }
  return { choices: settled, dropped: progress.dropped };
}

/** The level where a frame, or a member of it, is defined; undefined if it is not chosen at all. */
export function definedAt(choices: FrameChoices, owner: string, member?: string): Level | undefined {
  return ALL_LEVELS.find((level) => {
    const own = choices[level];
    return member === undefined ? own?.made.includes(owner) : own?.members[owner]?.includes(member);
  });
}
