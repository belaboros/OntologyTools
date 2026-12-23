// What is selected in the diagram, in the terms of the app and of DiagramEditor, and the shape nearest to the
// selected one (spec 0002 FR-15; drawio-reference S27).
import type { Selection } from "@diagram-layout/diagram-editor";
import type { Box } from "../../model/index.ts";
import type { DiagramSelection } from "./types.ts";

export type Direction = "left" | "right" | "up" | "down";

export const shapesSelection = (keys: readonly string[]): DiagramSelection => (keys.length ? { kind: "nodes", keys: [...keys] } : undefined);

/** The editor can't select a dot of a grid; the details panel shows it. */
export function toEditor(selection: DiagramSelection): Selection {
  if (selection?.kind === "nodes") return { kind: "shapes", ids: selection.keys };
  return selection?.kind === "edge" ? { kind: "edge", id: selection.key } : undefined;
}

export const fromEditor = (selection: Selection): DiagramSelection => (selection?.kind === "edge" ? { kind: "edge", key: selection.id } : shapesSelection(selection?.ids ?? []));

const centre = (b: Box): [number, number] => [b.x + b.w / 2, b.y + b.h / 2];

/** The unit vector of each direction. */
const VECTORS: Record<Direction, readonly [number, number]> = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

/** Distance to `to` along `direction` from `from`, weighting sideways offset; undefined if not in that direction. */
function along(from: Box, to: Box, direction: Direction): number | undefined {
  const [[fx, fy], [tx, ty]] = [centre(from), centre(to)];
  const [dx, dy] = VECTORS[direction];
  const ahead = (tx - fx) * dx + (ty - fy) * dy;
  const side = (tx - fx) * dy + (ty - fy) * dx;
  return ahead > 0 ? ahead + 2 * Math.abs(side) : undefined;
}

/** The shape nearest to the last selected shape in a direction (S27); the selection if there is none. */
export function nearest(selection: DiagramSelection, direction: Direction, boxes: Readonly<Record<string, Box>>): DiagramSelection {
  const from = selection?.kind === "nodes" ? selection.keys.at(-1) : undefined;
  const origin = from === undefined ? undefined : boxes[from];
  if (!origin) return selection;
  const others = Object.entries(boxes).flatMap(([key, box]) => {
    const distance = key === from ? undefined : along(origin, box, direction);
    return distance === undefined ? [] : [{ key, distance }];
  });
  const [first] = others.sort((a, b) => a.distance - b.distance);
  return first ? shapesSelection([first.key]) : selection;
}
