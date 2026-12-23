// Undo and redo (spec 0001 FR-14, spec 0002 FR-10, spec 0019 FR-10): every level has its own history.
// A step holds the level's layout with the frame choices it was made for, so a layout older than a frame
// change is brought in line; the step of a frame command also puts back the choices and other levels.
import { withoutHeadingUses, type DiagramGraph, type Layout } from "../model/index.ts";
import { serializeLayout, type LoadOptions } from "../codec/index.ts";
import { applyFrames, inLine, withLevelFrames, withRestored } from "./apply-frames.ts";
import { levelState, type HistoryStep, type LevelState, type SessionState } from "./state.ts";

export const canUndo = (state: SessionState): boolean => (levelState(state)?.history.past.length ?? 0) > 0;
export const canRedo = (state: SessionState): boolean => (levelState(state)?.history.future.length ?? 0) > 0;

export function withLevel(state: SessionState, change: (ls: LevelState) => LevelState): SessionState {
  const ls = levelState(state);
  if (!ls) return state;
  const next = change(ls);
  return next === ls ? state : { ...state, levels: { ...state.levels, [state.level]: next } };
}

/** Adds an undo step to the level shown and clears its redo steps. */
export const withStep = (state: SessionState, step: HistoryStep): SessionState =>
  withLevel(state, (ls) => ({ ...ls, history: { past: [...ls.history.past, step], future: [] } }));

/** Applies one layout edit to the level shown as one undo step; an edit that changes nothing is ignored. */
export function applyEdit(state: SessionState, edit: (layout: Layout) => Layout): SessionState {
  const ls = levelState(state);
  if (!ls) return state;
  const next = edit(ls.layout);
  if (next === ls.layout || serializeLayout(next) === serializeLayout(ls.layout)) return state;
  return withStep(withLevel(state, (l) => ({ ...l, layout: next })), { layout: ls.layout, frames: state.frames });
}

/** Goes to a step; returns the new state and the step that leads back. */
function travel(state: SessionState, graph: DiagramGraph, ls: LevelState, step: HistoryStep, options: LoadOptions): { state: SessionState; back: HistoryStep } {
  const here: HistoryStep = { layout: ls.layout, frames: state.frames };
  if (!step.change) {
    const layout = inLine(graph, state.level, step, state.frames, options);
    return { state: withLevel(state, (l) => ({ ...l, layout })), back: here };
  }
  const { own, restored, others } = step.change;
  // A step never changes a less detailed level, which may have made a heading of a shape since then (ADR-1017).
  const { choices, dropped } = withoutHeadingUses(graph, withRestored(withLevelFrames(state.frames, state.level, own), restored), state.level);
  const applied = applyFrames(state, graph, choices, options, { target: { shown: step, others }, leftOut: dropped });
  return { state: applied.state, back: { ...here, change: applied.back } };
}

export function undo(state: SessionState, options: LoadOptions): SessionState {
  const ls = levelState(state);
  const step = ls?.history.past.at(-1);
  if (!state.graph || !ls || !step) return state;
  const { past, future } = ls.history;
  const { state: next, back } = travel(state, state.graph, ls, step, options);
  return withLevel(next, (l) => ({ ...l, history: { past: past.slice(0, -1), future: [back, ...future] } }));
}

export function redo(state: SessionState, options: LoadOptions): SessionState {
  const ls = levelState(state);
  const step = ls?.history.future[0];
  if (!state.graph || !ls || !step) return state;
  const { past, future } = ls.history;
  const { state: next, back } = travel(state, state.graph, ls, step, options);
  return withLevel(next, (l) => ({ ...l, history: { past: [...past, back], future: future.slice(1) } }));
}
