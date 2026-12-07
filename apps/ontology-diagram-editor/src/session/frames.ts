// The frame commands (spec 0019 FR-1 - FR-4, FR-7): convert a shape to a frame and back, and put shapes
// in or take them out. Each changes what the shown level defines, as one undo step; a command that the
// panel would not offer changes nothing.
import { ancestorsOf, definedAt, linksAt, noFrames, type FrameTree, type LevelFrames } from "../model/index.ts";
import type { LoadOptions } from "../codec/index.ts";
import { applyFrames, withLevelFrames } from "./apply-frames.ts";
import { withStep } from "./history.ts";
import { currentLayout, levelState, visibleAt, type SessionState } from "./state.ts";

export interface MemberChoice {
  frame: string;
  member: string;
  inside: boolean;
}

/** Why `member` can't be put in `frame` (FR-4): it is in another frame, or it contains this one. */
export type Obstacle = { kind: "in-frame"; owner: string } | { kind: "contains" };

export function obstacleTo(tree: FrameTree, frame: string, member: string): Obstacle | undefined {
  if (ancestorsOf(tree, frame).includes(member)) return { kind: "contains" };
  const owner = tree.parent.get(member);
  return owner !== undefined && owner !== frame ? { kind: "in-frame", owner } : undefined;
}

const ownFrames = (state: SessionState): LevelFrames => state.frames[state.level] ?? noFrames();

/** Sets what the shown level defines, unless `accepts` refuses the settled result. */
function choose(state: SessionState, own: LevelFrames, options: LoadOptions, accepts: (next: SessionState) => boolean = () => true): SessionState {
  if (!state.graph || !levelState(state)) return state;
  const { state: next, back } = applyFrames(state, state.graph, withLevelFrames(state.frames, state.level, own), options);
  return accepts(next) ? withStep(next, { layout: currentLayout(state), frames: state.frames, change: back }) : state;
}

/** True if the frame, or the membership, is in force at the shown level. */
function isChosen(state: SessionState, owner: string, member?: string): boolean {
  const level = definedAt(state.frames, owner, member);
  return level !== undefined && level <= state.level;
}

/** FR-1: the shape becomes an empty frame with the same top-left corner. It needs a link at this level. */
export function convertToFrame(state: SessionState, key: string, options: LoadOptions): SessionState {
  if (!state.graph || isChosen(state, key)) return state;
  const linked = linksAt(state.graph, state.level).edges.some((e) => e.source !== e.target && (e.source === key || e.target === key));
  if (!linked) return state;
  const own = ownFrames(state);
  return choose(state, { ...own, made: [...own.made, key] }, options);
}

/** FR-2, FR-8: a frame made at this level becomes its usual shape again; its members are released. */
export function convertToShape(state: SessionState, key: string, options: LoadOptions): SessionState {
  const own = ownFrames(state);
  if (!own.made.includes(key)) return state;
  const members = Object.fromEntries(Object.entries(own.members).filter(([owner]) => owner !== key));
  return choose(state, { made: own.made.filter((k) => k !== key), members }, options);
}

/** FR-3: puts a shape in a frame, or takes out one that was put in at this level. */
export function setMember(state: SessionState, { frame, member, inside }: MemberChoice, options: LoadOptions): SessionState {
  const own = ownFrames(state);
  const list = own.members[frame] ?? [];
  const withMembers = (next: string[]): LevelFrames => ({ ...own, members: { ...own.members, [frame]: next } });
  if (!inside) return list.includes(member) ? choose(state, withMembers(list.filter((k) => k !== member)), options) : state;
  if (isChosen(state, frame, member) || obstacleTo(visibleAt(state).frames, frame, member)) return state;
  // Settling refuses a missing link or frame; a refused tick changes nothing.
  return choose(state, withMembers([...list, member]), options, (next) => isChosen(next, frame, member));
}
