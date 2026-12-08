// One change of what the shown level defines about frames and grids, as one undo step (spec 0019 FR-10, spec
// 0021 FR-14). The frame and grid commands only say what the level should define.
import { noFrames, takenAt, type DroppedFrame, type LevelFrames, type Taken } from "../model/index.ts";
import type { LoadOptions } from "../codec/index.ts";
import { applyFrames, withLevelFrames } from "./apply-frames.ts";
import { withStep } from "./history.ts";
import { currentLayout, levelState, type SessionState } from "./state.ts";

export const ownFrames = (state: SessionState): LevelFrames => state.frames[state.level] ?? noFrames();

/** What the choices in force at the shown level make of the shapes. */
export const takenHere = (state: SessionState): Taken | undefined => state.graph && takenAt(state.graph, state.frames, state.level);

/** True if the shape is a column, row or heading of a grid at this or a more detailed level (spec 0021 FR-12, spec 0022 FR-6). */
export function isArranged(state: SessionState, key: string): boolean {
  const taken = takenHere(state);
  return taken !== undefined && (taken.claims.has(key) || taken.headings.has(key));
}

/** True if the shape is a grid, or arranged in one. */
export function belongsToGrid(state: SessionState, key: string): boolean {
  return isArranged(state, key) || (takenHere(state)?.grids.has(key) ?? false);
}

export interface ChooseExtras {
  /** Refuses the settled result. */
  accepts?: (next: SessionState) => boolean;
  /** What the command left out because of a conflict, to be reported. */
  leftOut?: readonly DroppedFrame[];
}

/** Sets what the shown level defines, unless `accepts` refuses the settled result. */
export function choose(state: SessionState, own: LevelFrames, options: LoadOptions, { accepts = () => true, leftOut = [] }: ChooseExtras = {}): SessionState {
  if (!state.graph || !levelState(state)) return state;
  const { state: next, back } = applyFrames(state, state.graph, withLevelFrames(state.frames, state.level, own), options, { leftOut });
  return accepts(next) ? withStep(next, { layout: currentLayout(state), frames: state.frames, change: back }) : state;
}
