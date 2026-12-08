// The selection rules of the reference draw.io version (spec 0002 FR-13 - FR-15, FR-22;
// drawio-reference S1 - S13, S27 - S32, S44) as one pure reducer. Multi-selections hold shapes only;
// an edge is only ever selected alone (X-1), and so is the dot of a grid (spec 0021 FR-5).
import type { Box } from "../../model/index.ts";
import type { CrossingKey, DiagramSelection } from "./types.ts";

/** Modifier keys of a gesture: `toggle` is Cmd on macOS and Ctrl elsewhere. */
export interface Mods {
  shift: boolean;
  toggle: boolean;
  alt: boolean;
}

export const NO_MODS: Mods = { shift: false, toggle: false, alt: false };

export type Direction = "left" | "right" | "up" | "down";

export type SelectionAction =
  | { type: "clickShape"; key: string; mods: Mods }
  | { type: "clickEdge"; key: string }
  | ({ type: "clickCrossing" } & CrossingKey)
  | { type: "clickEmpty"; mods: Mods }
  | { type: "rubberband"; keys: readonly string[]; mods: Mods }
  | { type: "selectAll"; keys: readonly string[] }
  | { type: "clear" }
  | { type: "nearest"; direction: Direction; boxes: Readonly<Record<string, Box>> };

/** Shift or the platform's toggle key: draw.io's "toggle event". */
export const isToggle = (mods: Mods) => mods.shift || mods.toggle;

const shapes = (keys: readonly string[]): DiagramSelection => (keys.length ? { kind: "nodes", keys: [...keys] } : undefined);

export function nodeKeys(selection: DiagramSelection): string[] {
  return selection?.kind === "nodes" ? selection.keys : [];
}

function toggled(selection: DiagramSelection, keys: readonly string[]): DiagramSelection {
  const result = nodeKeys(selection).slice();
  for (const key of keys) {
    const at = result.indexOf(key);
    if (at >= 0) result.splice(at, 1);
    else result.push(key);
  }
  return shapes(result);
}

const centre = (b: Box): [number, number] => [b.x + b.w / 2, b.y + b.h / 2];

/** Distance to `to` along `direction` from `from`, weighting sideways offset; undefined if not in that direction. */
function along(from: Box, to: Box, direction: Direction): number | undefined {
  const [fx, fy] = centre(from);
  const [tx, ty] = centre(to);
  const [ahead, side] = direction === "left" ? [fx - tx, ty - fy] : direction === "right" ? [tx - fx, ty - fy] : direction === "up" ? [fy - ty, tx - fx] : [ty - fy, tx - fx];
  return ahead > 0 ? ahead + 2 * Math.abs(side) : undefined;
}

/** The shape nearest to the last selected shape in a direction (S27); the selection if there is none. */
function nearest(selection: DiagramSelection, direction: Direction, boxes: Readonly<Record<string, Box>>): DiagramSelection {
  const from = nodeKeys(selection).at(-1);
  const origin = from === undefined ? undefined : boxes[from];
  if (!origin) return selection;
  let best: [string, number] | undefined;
  for (const [key, box] of Object.entries(boxes)) {
    const d = key === from ? undefined : along(origin, box, direction);
    if (d !== undefined && (!best || d < best[1])) best = [key, d];
  }
  return best ? shapes([best[0]]) : selection;
}

type Handlers = { [T in SelectionAction["type"]]: (selection: DiagramSelection, action: Extract<SelectionAction, { type: T }>) => DiagramSelection };

const HANDLERS: Handlers = {
  clickShape: (s, a) => (isToggle(a.mods) ? toggled(s, [a.key]) : shapes([a.key])),
  clickEdge: (_s, a) => ({ kind: "edge", key: a.key }),
  clickCrossing: (_s, { grid, column, row }) => ({ kind: "crossing", grid, column, row }),
  clickEmpty: (s, a) => (isToggle(a.mods) ? s : undefined),
  rubberband: (s, a) => (isToggle(a.mods) ? toggled(s, a.keys) : shapes(a.keys)),
  selectAll: (_s, a) => shapes(a.keys),
  clear: () => undefined,
  nearest: (s, a) => nearest(s, a.direction, a.boxes),
};

export function nextSelection(selection: DiagramSelection, action: SelectionAction): DiagramSelection {
  const handler = HANDLERS[action.type] as (s: DiagramSelection, a: SelectionAction) => DiagramSelection;
  return handler(selection, action);
}
