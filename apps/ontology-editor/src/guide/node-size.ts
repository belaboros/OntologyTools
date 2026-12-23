// The size of a node's box in the guide's look. Auto-layout places boxes of this size, and drawio-export gives
// it to a class shape that is copied without its grid (spec 0022 FR-14).
import { nodeLines, type DiagramNode } from "../model/index.ts";
import type { DesignGuide } from "./schema.ts";

/** The parts of a font that decide a text's width. */
export type MeasureFont = Pick<DesignGuide["shapes"]["class"]["text"][0], "family" | "size" | "weight">;

/** Width of a text in pixels in a font (canvas measureText in the browser, an estimate in tests). */
export type TextMeasurer = (text: string, font: MeasureFont) => number;

/**
 * Box size of a node (spec 0007 FR-4): as wide as its widest text line, each measured in its own
 * font, plus the padding on both sides, never narrower than the minimum width; the guide's height.
 */
export function nodeSize(node: Pick<DiagramNode, "kind" | "label" | "types" | "superclasses">, guide: DesignGuide, measure: TextMeasurer): { w: number; h: number } {
  const shape = guide.shapes[node.kind];
  const fonts = shape.text;
  const widest = Math.max(...nodeLines(node).map((line, i) => measure(line, fonts[Math.min(i, fonts.length - 1)]!)));
  return { w: Math.max(shape.size.minWidth, Math.ceil(widest + 2 * shape.size.paddingX)), h: shape.size.height };
}
