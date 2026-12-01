// The diagram's keyboard while its <svg> has focus (spec 0002 FR-15, FR-23, X-3, X-6, X-9;
// drawio-reference S25 - S31, E3, E6). keyCommand is pure; the view applies the command. Keys the
// app handles elsewhere (Cmd/Ctrl+S, Z) are left alone; Cmd/Ctrl+C is Copy for draw.io (spec 0003
// FR-7); the other draw.io editing keys are swallowed.
import type { Box, Layout } from "../../model/index.ts";
import { moveNodes, type FrameContext, type RouteRules } from "../../layout/index.ts";
import { nextSelection, nodeKeys, type Direction } from "./selection.ts";
import type { DiagramSelection } from "./types.ts";

export type KeyCommand =
  | { type: "nudge"; dx: number; dy: number }
  | { type: "nearest"; direction: Direction }
  | { type: "selectAll" }
  | { type: "clear" }
  /** Copy for draw.io (spec 0003 FR-7); the view hands it to its onCopy prop. */
  | { type: "copy" }
  /** The key is consumed and does nothing (draw.io features the app does not have, X-3, X-6). */
  | { type: "swallow" };

type KeyLike = Pick<KeyboardEvent, "key" | "shiftKey" | "altKey" | "metaKey" | "ctrlKey">;

const ARROWS: Record<string, [Direction, number, number]> = {
  ArrowLeft: ["left", -1, 0],
  ArrowRight: ["right", 1, 0],
  ArrowUp: ["up", 0, -1],
  ArrowDown: ["down", 0, 1],
};

/** Steps of the reference version: 1 px, Shift = the grid size (drawio-reference). */
export const NUDGE_STEP = 1;

const SWALLOWED_WITH_TOGGLE = new Set(["v", "x", "d"]);

function arrow(e: KeyLike, toggle: boolean, grid: number): KeyCommand | undefined {
  const found = ARROWS[e.key];
  if (!found) return undefined;
  const [direction, x, y] = found;
  if (toggle || (e.altKey && e.shiftKey)) return { type: "swallow" };
  if (e.altKey) return { type: "nearest", direction };
  const step = e.shiftKey ? grid : NUDGE_STEP;
  return { type: "nudge", dx: x * step, dy: y * step };
}

/** The command of a key press; `grid` is the design guide's grid step (Shift+arrow, spec 0007 FR-7). */
export function keyCommand(e: KeyLike, mac: boolean, grid: number): KeyCommand | undefined {
  const toggle = mac ? e.metaKey : e.ctrlKey;
  return (toggle ? withToggle(e) : PLAIN[e.key]) ?? arrow(e, toggle, grid);
}

const PLAIN: Record<string, KeyCommand> = {
  Escape: { type: "clear" },
  Delete: { type: "swallow" },
  Backspace: { type: "swallow" },
  " ": { type: "swallow" },
};

function withToggle(e: KeyLike): KeyCommand | undefined {
  const key = e.key.toLowerCase();
  if (key === "a") return e.shiftKey ? { type: "clear" } : { type: "selectAll" };
  if (key === "c") return { type: "copy" };
  return SWALLOWED_WITH_TOGGLE.has(key) ? { type: "swallow" } : undefined;
}

export interface KeyContext {
  layout: Layout;
  selection: DiagramSelection;
  /** Keys of the drawn shapes. */
  drawn: readonly string[];
  /** Frames of the shown graph: a nudged frame takes its members along (spec 0006 FR-9). */
  frames?: FrameContext | undefined;
  /** The guide's route rules: routes at a nudged shape are fitted again. */
  rules: RouteRules;
  onEdit: (edit: (layout: Layout) => Layout) => void;
  onSelect: (selection: DiagramSelection) => void;
}

function drawnBoxes(c: KeyContext): Record<string, Box> {
  const boxes: Record<string, Box> = {};
  for (const k of c.drawn) if (c.layout.nodes[k]) boxes[k] = c.layout.nodes[k];
  return boxes;
}

/** Carries out a command: a nudge is one edit (one undo step), the others change the selection. */
export function applyKey(cmd: KeyCommand, c: KeyContext): void {
  const keys = nodeKeys(c.selection);
  if (cmd.type === "nudge") {
    if (keys.length) c.onEdit((l) => moveNodes(l, keys, cmd.dx, cmd.dy, c.frames ? { rules: c.rules, frames: c.frames } : { rules: c.rules }));
  } else if (cmd.type === "selectAll") c.onSelect(nextSelection(c.selection, { type: "selectAll", keys: c.drawn }));
  else if (cmd.type === "clear") c.onSelect(undefined);
  else if (cmd.type === "nearest" && keys.length) c.onSelect(nextSelection(c.selection, { type: "nearest", direction: cmd.direction, boxes: drawnBoxes(c) }));
}
