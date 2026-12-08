// Which gesture a pointer press starts, following the reference draw.io version (spec 0002 FR-13,
// FR-16, FR-18, FR-22; drawio-reference S7, S11 - S16, S33 - S37, E6, E7). Pure, so the start
// conditions are tested as a table; the pointer state machine in gestures.ts only carries them out.
import type { FrameHandle } from "../../layout/index.ts";
import type { EdgeEnd } from "../../model/index.ts";
import type { CatchRule } from "./hit.ts";
import { isToggle, NO_MODS, type Mods, type SelectionAction } from "./selection.ts";
import type { CrossingKey } from "./types.ts";

export type PressTarget =
  | { kind: "node"; key: string }
  | { kind: "segment"; key: string; index: number; horizontal: boolean }
  | { kind: "label"; key: string }
  | { kind: "edge"; key: string }
  /** The handle at an end of the selected arrow (spec 0023 FR-1). */
  | { kind: "end"; key: string; end: EdgeEnd }
  /** A resize handle of a selected frame (spec 0006 FR-10). */
  | { kind: "resize"; key: string; handle: FrameHandle }
  /** The dot of a linked crossing (spec 0021 FR-5). */
  | ({ kind: "crossing" } & CrossingKey)
  | { kind: "background" };

export interface Press {
  target: PressTarget;
  /** 0 left, 1 middle, 2 right. */
  button: number;
  mods: Mods;
  /** The Ctrl key itself (on macOS a Ctrl+left press is a popup trigger, which pans). */
  ctrl: boolean;
  /** The space bar is held. */
  space: boolean;
  mac: boolean;
  /** Keys of the selected shapes when the press starts. */
  selected: readonly string[];
  /** Straight lines (spec 0007 FR-6, idea Q12): a press on a line selects it and drags no segment. */
  straight?: boolean;
}

export type Gesture =
  | { kind: "none" }
  | { kind: "pan" }
  /** `click` applies when the pointer does not move; "behind" selects the shape behind the topmost one (S44). */
  | { kind: "rubberband"; rule: CatchRule; click: SelectionAction | "behind" }
  | { kind: "move"; keys: string[]; onPress?: SelectionAction; click?: SelectionAction }
  | { kind: "click"; click: SelectionAction }
  | { kind: "segment"; key: string; index: number; horizontal: boolean; click: SelectionAction }
  | { kind: "label"; key: string; click: SelectionAction }
  | { kind: "end"; key: string; end: EdgeEnd; click: SelectionAction }
  | { kind: "resize"; key: string; handle: FrameHandle; click: SelectionAction };

const isPanTrigger = (p: Press) => p.button === 1 || p.button === 2 || p.space || (p.mac && p.ctrl && !p.mods.shift);

function onNode(p: Press, key: string): Gesture {
  const { mods, selected } = p;
  if (mods.alt) return { kind: "rubberband", rule: "intersect", click: "behind" };
  const click: SelectionAction = { type: "clickShape", key, mods };
  if (mods.toggle) return { kind: "click", click };
  if (selected.includes(key)) return { kind: "move", keys: [...selected], click };
  return { kind: "move", keys: isToggle(mods) ? [...selected, key] : [key], onPress: click };
}

/** A dot lies on its grid: dragging it moves the grid, and only a click selects the dot (spec 0021 FR-5, FR-10). */
function onCrossing({ mods, selected }: Press, { grid, column, row }: CrossingKey): Gesture {
  if (mods.alt) return { kind: "rubberband", rule: "intersect", click: "behind" };
  const click: SelectionAction = { type: "clickCrossing", grid, column, row };
  if (isToggle(mods)) return { kind: "click", click };
  return { kind: "move", keys: selected.includes(grid) ? [...selected] : [grid], click };
}

function onBackground(p: Press): Gesture {
  const { mods } = p;
  if (mods.alt && mods.shift) return p.selected.length ? { kind: "move", keys: [...p.selected] } : { kind: "none" };
  return { kind: "rubberband", rule: mods.alt ? "intersect" : "contain", click: { type: "clickEmpty", mods } };
}

/** The gesture of a left-button press on an edge, a handle or a label. */
function onEdgePart(t: Extract<PressTarget, { kind: "edge" | "segment" | "label" | "end" }>, straight: boolean): Gesture {
  if (t.kind === "segment" && !straight) return { kind: "segment", key: t.key, index: t.index, horizontal: t.horizontal, click: { type: "clickEdge", key: t.key } };
  if (t.kind === "end") return { kind: "end", key: t.key, end: t.end, click: { type: "clickEdge", key: t.key } };
  if (t.kind === "label") return { kind: "label", key: t.key, click: { type: "clickEdge", key: t.key } };
  return { kind: "click", click: { type: "clickEdge", key: t.key } };
}

/** The gesture of a left-button press. */
function onTarget(p: Press): Gesture {
  const t = p.target;
  switch (t.kind) {
    case "node":
      return onNode(p, t.key);
    case "crossing":
      return onCrossing(p, t);
    case "resize":
      return { kind: "resize", key: t.key, handle: t.handle, click: { type: "clickShape", key: t.key, mods: NO_MODS } };
    case "background":
      return onBackground(p);
    default:
      return onEdgePart(t, p.straight ?? false);
  }
}

export function startGesture(p: Press): Gesture {
  if (isPanTrigger(p)) return { kind: "pan" };
  if (p.button !== 0 || (p.mods.alt && p.mods.shift && p.mods.toggle)) return { kind: "none" };
  return onTarget(p);
}

/** Pointer movement in screen pixels up to which a press is still a click (drawio-reference: 4 px per axis). */
export const DRAG_TOLERANCE = 4;
export const AUTO_SCROLL_BORDER = 20;
export const AUTO_SCROLL_STEP = 10;

export interface PaneRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

function axisStep(pos: number, start: number, size: number): number {
  if (pos < start + AUTO_SCROLL_BORDER) return AUTO_SCROLL_STEP;
  if (pos > start + size - AUTO_SCROLL_BORDER) return -AUTO_SCROLL_STEP;
  return 0;
}

/** The pan (screen pixels) of one auto-scroll tick while shapes are dragged near or past the pane's edge (S24). */
export function autoScrollStep(rect: PaneRect, [x, y]: readonly [number, number]): [number, number] {
  if (rect.width <= 0 || rect.height <= 0) return [0, 0];
  return [axisStep(x, rect.left, rect.width), axisStep(y, rect.top, rect.height)];
}
