// The outline each shape is drawn with (spec 0023 FR-4), as edge-layouter takes it. The layout doesn't know it: it
// follows from the design guide, the kind of the shape, and what it is drawn as.
import type { Outline } from "@diagram-layout/edge-layouter";
import type { OutlineSpec } from "../guide/index.ts";
import { frameOf, type VisibleGraph } from "../model/index.ts";
import type { LayoutRules } from "./rules.ts";

export type { Outline };

const NO_OUTLINE: Outline = { kind: "rect", radius: 0 };

const outline = (spec: OutlineSpec): Outline => (spec.kind === "pill" ? { kind: "pill" } : { kind: "rect", radius: spec.cornerRadius });

/** The outline each shape of a visible graph is drawn with. A heading of a grid has the one of its plain shape. */
export function outlinesOf({ nodes, frames }: Pick<VisibleGraph, "nodes" | "frames">, { outlines }: LayoutRules): (key: string) => Outline {
  const plain = new Map(nodes.map((n) => [n.key, outline(outlines[n.kind])]));
  const bars = new Map<string, Outline>();
  for (const { grid } of frames.frames) {
    for (const key of grid?.columns ?? []) bars.set(key, outline(outlines.column));
    for (const key of grid?.rows ?? []) bars.set(key, outline(outlines.row));
  }
  const frame = outline(outlines.frame);
  return (key) => bars.get(key) ?? (frameOf(frames, key) ? frame : (plain.get(key) ?? NO_OUTLINE));
}
