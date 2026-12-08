// The user's frame choices (spec 0019, ADR-1013): which frames were made and which members were added
// at each level. A choice also applies at every more detailed level. `settleRound` is the one place
// with the rules between choices, levels and the ontology: one parent, no cycles, the less detailed
// level wins, and an entry needs its shapes and a link between them. Crossing grids (spec 0021, ADR-1015)
// are settled with the frames, because the two can contradict each other in both directions. Whether a grid can
// have class shapes depends on all levels, so `settleFrames` in class-shapes.ts settles in rounds.
import { claimParts, nothingTaken, type Claim, type Parent, type Taken, type Use } from "./claims.ts";
import type { Level } from "./graph.ts";
import type { GridAxis, GridChoice, GridDirection } from "./grids.ts";
import { linksAt, type GraphPart, type LevelPart } from "./links.ts";

/** What one level defines. */
export interface LevelFrames {
  /** Owners of the frames made at this level, sorted. */
  made: string[];
  /** Owner -> members added at this level, sorted. The frame may be made at a less detailed level. */
  members: Record<string, string[]>;
  /** Owner -> the crossing grid made at this level; absent: none. */
  grids?: Record<string, GridChoice>;
}

export type FrameChoices = Partial<Record<Level, LevelFrames>>;

/**
 * Why an entry was dropped. `stale`: an element, the link or the frame is gone; `conflict`: a second
 * parent, a cycle, or a frame against a grid; `redundant`: a less detailed level already says the same.
 */
export type DropReason = "stale" | "conflict" | "redundant";

export interface DroppedFrame {
  level: Level;
  owner: string;
  /** Absent for a dropped frame or grid itself. */
  member?: string;
  /** Set for a dropped grid. */
  grid?: GridChoice;
  reason: DropReason;
  winner?: Winner;
  /** Set if only the class shapes of the grid were dropped (spec 0022 FR-13): the class and what uses it. */
  classUse?: ClassUse;
}

/** A class of a grid that can't be a heading, and what uses it. */
export interface ClassUse {
  class: string;
  use: Use;
}

/**
 * What a `conflict` lost to: the member's parent, or for a cycle the owner's parent; the grid that has
 * the shape as a column or row (`direction`); or the frame or grid that a less detailed level makes of it.
 */
export interface Winner {
  owner: string;
  level: Level;
  direction?: GridDirection;
  /** With `direction`: the grid has the shape as a heading, not as a column or row. */
  heading?: true;
}

export interface SettledFrames {
  choices: FrameChoices;
  dropped: DroppedFrame[];
}

const ALL_LEVELS: readonly Level[] = [1, 2, 3, 4];

export const noFrames = (): LevelFrames => ({ made: [], members: {} });

const sortedUnique = (keys: readonly string[]): string[] => [...new Set(keys)].sort();

/** What is settled so far, from level 1 up to the level being settled. */
interface Progress extends Taken {
  dropped: DroppedFrame[];
}

const pairKey = (a: string, b: string) => (a < b ? `${a} ${b}` : `${b} ${a}`);

/** True if `candidate` is `of` or a frame around it. */
function isSelfOrAncestor(parents: ReadonlyMap<string, Parent>, candidate: string, of: string): boolean {
  for (let key: string | undefined = of; key !== undefined; key = parents.get(key)?.owner) if (key === candidate) return true;
  return false;
}

type Verdict = "keep" | Pick<DroppedFrame, "reason" | "winner">;

const claimWinner = ({ grid, level, direction }: Claim): Winner => ({ owner: grid, level, direction });

/** What keeps a shape from being a frame or a grid's owner: it is a bar, or a grid already. */
function gridWinner(progress: Progress, key: string): Winner | undefined {
  const claim = progress.claims.get(key);
  if (claim) return claimWinner(claim);
  const grid = progress.grids.get(key);
  return grid && { owner: key, level: grid.level };
}

/** The rules between a membership and the grids of less detailed levels (spec 0021 FR-12). */
function judgeAgainstGrids(progress: Progress, owner: string, member: string): Verdict {
  const claim = progress.claims.get(member);
  const winner = gridWinner(progress, owner) ?? (claim && claimWinner(claim));
  return winner ? { reason: "conflict", winner } : "keep";
}

/** The rules for one membership, against everything settled before it. */
function judge(progress: Progress, linked: ReadonlySet<string>, owner: string, member: string): Verdict {
  const grids = judgeAgainstGrids(progress, owner, member);
  if (grids !== "keep") return grids;
  if (owner === member || !progress.made.has(owner) || !linked.has(pairKey(owner, member))) return { reason: "stale" };
  const parent = progress.parents.get(member);
  if (parent) return parent.owner === owner ? { reason: "redundant" } : { reason: "conflict", winner: { ...parent } };
  if (isSelfOrAncestor(progress.parents, member, owner)) return { reason: "conflict", winner: { ...progress.parents.get(owner)! } };
  return "keep";
}

function judgeMade(progress: Progress, owner: string, shown: ReadonlySet<string>): Verdict {
  if (progress.made.has(owner)) return { reason: "redundant" };
  if (!shown.has(owner)) return { reason: "stale" };
  const winner = gridWinner(progress, owner);
  return winner ? { reason: "conflict", winner } : "keep";
}

function settleMade(progress: Progress, level: Level, made: readonly string[], shown: ReadonlySet<string>): string[] {
  return sortedUnique(made).filter((owner) => {
    const verdict = judgeMade(progress, owner, shown);
    if (verdict === "keep") progress.made.set(owner, level);
    else progress.dropped.push({ level, owner, ...verdict });
    return verdict === "keep";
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

/** False if the owner or a class is not visible, or they are not three different shapes. */
function isPossible(owner: string, { columns, rows }: GridChoice, shown: ReadonlySet<string>): boolean {
  const keys = [owner, columns.class, rows.class];
  return new Set(keys).size === keys.length && keys.every((key) => shown.has(key));
}

const sameClasses = (a: GridChoice, b: GridChoice) => a.columns.class === b.columns.class && a.rows.class === b.rows.class;

/** The rules for one grid (spec 0021 FR-11, FR-12, FR-16), against everything settled before it. */
function judgeGrid(progress: Progress, owner: string, choice: GridChoice, shown: ReadonlySet<string>): Verdict {
  if (!isPossible(owner, choice, shown)) return { reason: "stale" };
  const frame = progress.made.get(owner);
  if (frame !== undefined) return { reason: "conflict", winner: { owner, level: frame } };
  const grid = progress.grids.get(owner);
  if (grid && sameClasses(grid.choice, choice)) return { reason: "redundant" };
  const winner = gridWinner(progress, owner);
  return winner ? { reason: "conflict", winner } : "keep";
}

/** The axis without what is no longer in the ontology in its order. */
function settledAxis({ class: cls, order = [] }: GridAxis, known: ReadonlySet<string>): GridAxis {
  const kept = [...new Set(order)].filter((key) => known.has(key));
  return kept.length ? { class: cls, order: kept } : { class: cls };
}

/** The owners of a level's grids in the order in which they were made. */
function byRank(grids: Record<string, GridChoice>): string[] {
  const rank = (owner: string) => grids[owner]!.rank ?? 1;
  return Object.keys(grids).sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : 1));
}

function settleGrids(progress: Progress, level: Level, grids: Record<string, GridChoice>, shown: ReadonlySet<string>, graph: GraphPart): Record<string, GridChoice> {
  const known = new Set(graph.nodes.map((n) => n.key));
  const kept: Record<string, GridChoice> = {};
  for (const owner of byRank(grids)) {
    const choice = grids[owner]!;
    const verdict = judgeGrid(progress, owner, choice, shown);
    if (verdict === "keep") kept[owner] = { ...choice, columns: settledAxis(choice.columns, known), rows: settledAxis(choice.rows, known) };
    else progress.dropped.push({ level, owner, grid: choice, ...verdict });
  }
  takeGrids(progress, level, kept, graph);
  return kept;
}

/** Adds the settled grids of a level. All owners first: none of them is a bar of another (ADR-1015). */
function takeGrids(taken: Taken, level: Level, grids: Record<string, GridChoice>, graph: GraphPart): void {
  const owners = byRank(grids);
  for (const owner of owners) taken.grids.set(owner, { level, choice: grids[owner]! });
  claimParts(taken, graph, owners);
}

function settleLevel(progress: Progress, graph: GraphPart, level: Level, own: LevelFrames): LevelFrames {
  const part = linksAt(graph, level);
  const made = settleMade(progress, level, own.made, part.shown);
  const members = settleMembers(progress, level, own.members, part);
  const grids = own.grids ? settleGrids(progress, level, own.grids, part.shown, graph) : {};
  return Object.keys(grids).length ? { made, members, grids } : { made, members };
}

export const isEmptyLevel = ({ made, members, grids = {} }: LevelFrames): boolean => !made.length && !Object.keys(members).length && !Object.keys(grids).length;

/** The result of one round, with everything the kept choices take at level 4. */
export interface Round extends SettledFrames {
  taken: Taken;
}

/**
 * Keeps the choices that are valid, from level 1 to level 4 (in a level: frames by owner, then
 * members by owner and member, then grids in the order they were made), and reports the others. A link
 * visible at a level is visible at every more detailed one, so what is valid at its own level is valid
 * there too. Class shapes are kept as they are.
 */
export function settleRound(graph: GraphPart, choices: FrameChoices): Round {
  const progress: Progress = { ...nothingTaken(), dropped: [] };
  const settled: FrameChoices = {};
  for (const level of ALL_LEVELS) {
    const own = choices[level];
    const kept = own && settleLevel(progress, graph, level, own);
    if (kept && !isEmptyLevel(kept)) settled[level] = kept;
  }
  return { choices: settled, dropped: progress.dropped, taken: progress };
}

/** What settled choices make of the shapes, from level 1 up to `level`. */
export function takenAt(graph: GraphPart, choices: FrameChoices, level: Level): Taken {
  const taken = nothingTaken();
  for (const at of ALL_LEVELS) {
    const own = at <= level ? choices[at] : undefined;
    if (!own) continue;
    for (const owner of own.made) taken.made.set(owner, at);
    for (const [owner, members] of Object.entries(own.members)) for (const member of members) taken.parents.set(member, { owner, level: at });
    takeGrids(taken, at, own.grids ?? {}, graph);
  }
  return taken;
}

/** The level where a grid is defined; undefined if there is none. */
export const gridDefinedAt = (choices: FrameChoices, owner: string): Level | undefined => ALL_LEVELS.find((level) => choices[level]?.grids?.[owner]);

/** The level where a frame, or a member of it, is defined; undefined if it is not chosen at all. */
export function definedAt(choices: FrameChoices, owner: string, member?: string): Level | undefined {
  return ALL_LEVELS.find((level) => {
    const own = choices[level];
    return member === undefined ? own?.made.includes(owner) : own?.members[owner]?.includes(member);
  });
}
