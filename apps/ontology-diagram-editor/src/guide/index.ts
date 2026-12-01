// Public, browser-safe entry point of design-guide (plan 0007, ADR-0010): the guide's types and small
// pure helpers. Imports only types from schema.ts, so neither `zod` nor `yaml` reaches the browser.
import type { EdgeKind, LineShape, NodeKind } from "../model/index.ts";
import type { DesignGuide } from "./schema.ts";

export type { DesignGuide } from "./schema.ts";

export type ShapeKind = NodeKind | "frame";
export type FontSpec = DesignGuide["shapes"]["class"]["text"][0];
export type StrokeSpec = DesignGuide["shapes"]["class"]["stroke"];
export type OutlineSpec = DesignGuide["shapes"]["class"]["outline"];
export type NodeShapeSpec = DesignGuide["shapes"]["class"] | DesignGuide["shapes"]["individual"] | DesignGuide["shapes"]["external"];
export type FrameSpec = DesignGuide["shapes"]["frame"];
export type Arrowhead = DesignGuide["lines"]["kinds"]["subclass"]["arrowhead"];
export type LabelFontSpec = DesignGuide["lines"]["label"];
export type SpacingSpec = DesignGuide["spacing"];
export type CanvasSpec = DesignGuide["canvas"];
export type { LineShape };

/** The parts of a font that decide a text's width. */
export type MeasureFont = Pick<FontSpec, "family" | "size" | "weight">;

/** Width of a text in pixels in a font (canvas measureText in the browser, an estimate in tests). */
export type TextMeasurer = (text: string, font: MeasureFont) => number;

/** What an edge looks like: its source shape's line colour (FR-3) and its kind's arrowhead and dash (FR-5). */
export interface EdgeLook {
  color: string;
  width: number;
  /** `none` or SVG dash lengths. */
  dash: string;
  arrowhead: Arrowhead;
  arrowSize: number;
}

/** CSS `font` shorthand of a font, e.g. `600 13px Menlo, monospace` (canvas measuring). */
export function fontCss(font: { family: string; size: number; weight: number }): string {
  return `${font.weight} ${font.size}px ${font.family}`;
}

/** The line colour of a shape kind. */
export function strokeOf(guide: DesignGuide, kind: ShapeKind): string {
  return guide.shapes[kind].stroke.color;
}

export function edgeLook(guide: DesignGuide, edgeKind: EdgeKind, sourceKind: ShapeKind): EdgeLook {
  const k = guide.lines.kinds[edgeKind];
  return { color: strokeOf(guide, sourceKind), width: guide.lines.width, dash: k.dash, arrowhead: k.arrowhead, arrowSize: k.arrowSize };
}

/** The guide's shape values of a node kind. */
export function nodeShape(guide: DesignGuide, kind: NodeKind): NodeShapeSpec {
  return guide.shapes[kind];
}
