// Changes the frame and grid choices of the document (spec 0019 FR-7 - FR-10, spec 0021 FR-11, spec 0022 FR-11; ADR-1013): settles them, and brings
// the shown level and every more detailed one in line at once. Frame and grid commands, undo and redo all go
// through `applyFrames`, which also returns the step that leads back.
import { noFrames, settleFrames, visibleGraph, withClassShapes, type ClassUse, type DiagramGraph, type DroppedFrame, type FrameChoices, type FrameTree, type Layout, type Level, type LevelFrames } from "../model/index.ts";
import { reframe, type FrameChange } from "../autolayout/index.ts";
import type { LoadOptions } from "../codec/index.ts";
import { conflictBanners, withoutBanners } from "./banners.ts";
import { ALL_LEVELS, withFileLevels, withPrunedSelection, type FrameStep, type SessionState, type Snapshot } from "./state.ts";

/** Who entered and who left which frame between two trees. */
function changeBetween(before: FrameTree, after: FrameTree): FrameChange {
  return {
    entered: [...after.parent].flatMap(([member, owner]) => (before.parent.get(member) === owner ? [] : [member])),
    released: [...before.parent].flatMap(([member, from]) => (after.parent.get(member) === from ? [] : [{ member, from }])),
  };
}

const sameFrames = (a: FrameTree, b: FrameTree) => JSON.stringify(a.frames) === JSON.stringify(b.frames);

/** A level's layout for the given choices; the snapshot's own layout if its frames are the same. */
export function inLine(graph: DiagramGraph, level: Level, snapshot: Snapshot, frames: FrameChoices, options: LoadOptions): Layout {
  if (snapshot.frames === frames) return snapshot.layout;
  const before = visibleGraph(graph, level, snapshot.frames);
  const after = visibleGraph(graph, level, frames);
  if (sameFrames(before.frames, after.frames)) return snapshot.layout;
  return reframe(snapshot.layout, after, changeBetween(before.frames, after.frames), { guide: options.guide, measure: options.measure });
}

/** The choices with one level's entry replaced, or left out. */
export function withLevelFrames(choices: FrameChoices, level: Level, own: LevelFrames | undefined): FrameChoices {
  const next = { ...choices };
  if (own) next[level] = own;
  else delete next[level];
  return next;
}

/** What a level defines with the class shapes of a grid put back, if the grid still has the class. */
function withShapesBack(own: LevelFrames, owner: string, { class: cls }: ClassUse): LevelFrames {
  const grid = own.grids?.[owner];
  const isSame = grid !== undefined && [grid.columns.class, grid.rows.class].includes(cls);
  return isSame ? { ...own, grids: { ...own.grids, [owner]: withClassShapes(grid, true) } } : own;
}

/** What a level defines with one dropped entry put back. */
function withEntry(own: LevelFrames, { owner, member, grid, classUse }: DroppedFrame): LevelFrames {
  if (classUse) return withShapesBack(own, owner, classUse);
  if (grid) return { ...own, grids: { ...own.grids, [owner]: grid } };
  if (member === undefined) return { ...own, made: [...own.made, owner] };
  return { ...own, members: { ...own.members, [owner]: [...(own.members[owner] ?? []), member] } };
}

/** The choices with dropped entries put back. */
export const withRestored = (choices: FrameChoices, dropped: readonly DroppedFrame[]): FrameChoices =>
  dropped.reduce((all, entry) => ({ ...all, [entry.level]: withEntry(all[entry.level] ?? noFrames(), entry) }), choices);

/** Layouts to go back to, for undo and redo. */
export interface Target {
  shown: Snapshot;
  others: FrameStep["others"];
}

export interface AppliedFrames {
  state: SessionState;
  /** Leads back to the state before. */
  back: FrameStep;
}

/** The snapshot a level starts from: the one to go back to if the level is as the step left it, else its current layout. */
function startOf(current: Snapshot, level: Level, shown: Level, target: Target | undefined): Snapshot {
  if (level === shown) return target?.shown ?? current;
  const other = target?.others[level];
  return other?.from === current.layout ? other.to : current;
}

export interface ApplyExtras {
  /** For undo and redo. */
  target?: Target;
  /** What the caller left out of the choices because of a conflict, to be reported with the rest. */
  leftOut?: readonly DroppedFrame[];
}

/** Sets the choices of the document, settled, and brings the loaded levels from the shown one upwards in line. */
export function applyFrames(before: SessionState, graph: DiagramGraph, choices: FrameChoices, options: LoadOptions, { target, leftOut = [] }: ApplyExtras = {}): AppliedFrames {
  const state = withFileLevels({ ...before, banners: withoutBanners(before.banners, ["frame-conflict"]) }, graph, options);
  const settled = settleFrames(graph, choices);
  const levels = { ...state.levels };
  const others: FrameStep["others"] = {};
  for (const level of ALL_LEVELS) {
    const ls = levels[level];
    if (!ls || level < state.level) continue;
    const current: Snapshot = { layout: ls.layout, frames: state.frames };
    const layout = inLine(graph, level, startOf(current, level, state.level, target), settled.choices, options);
    if (layout === ls.layout) continue;
    levels[level] = { ...ls, layout };
    if (level !== state.level) others[level] = { from: layout, to: current };
  }
  const conflicts = conflictBanners(graph, { ...settled, dropped: [...settled.dropped, ...leftOut] }, ALL_LEVELS);
  const kept = state.banners.filter((b) => !conflicts.some((c) => c.kind === b.kind && c.level === b.level));
  return {
    state: withPrunedSelection({ ...state, frames: settled.choices, levels, banners: [...kept, ...conflicts] }),
    back: { own: state.frames[state.level], restored: settled.dropped.filter((d) => d.level !== state.level), others },
  };
}
