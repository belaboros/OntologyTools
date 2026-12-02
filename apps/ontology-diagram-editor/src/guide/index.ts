// Public, browser-safe entry point of design-guide (plan 0007, ADR-0010): the guide's types and small
// pure helpers. Imports only types from schema.ts, so neither `zod` nor `yaml` reaches the browser.
import type { EdgeKind, LineShape, NodeKind } from "../model/index.ts";
import type { DesignGuide } from "./schema.ts";

export type { DesignGuide } from "./schema.ts";

/** A shape: a node box of a kind, or a frame whose owner is a node of that kind (`class-frame`, ...). */
export type ShapeKind = NodeKind | `${NodeKind}-frame`;

/** The shape kind of a node of `kind`, drawn as a frame or as a box. */
export function shapeKind(kind: NodeKind, frame: boolean): ShapeKind {
  return frame ? `${kind}-frame` : kind;
}
export type FontSpec = DesignGuide["shapes"]["class"]["text"][0];
export type StrokeSpec = DesignGuide["shapes"]["class"]["stroke"];
export type OutlineSpec = DesignGuide["shapes"]["class"]["outline"];
export type NodeShapeSpec = DesignGuide["shapes"]["class"] | DesignGuide["shapes"]["individual"] | DesignGuide["shapes"]["external"];
export type FrameSpec = DesignGuide["shapes"]["frame"];
/** The fonts of a frame label line, without a colour. */
export type LabelLineFont = FrameSpec["text"][0];

/** A frame's look for an owner of one kind: the shared outline and the kind's colours (FR-3). */
export interface FrameLook {
  outline: OutlineSpec;
  fill: string;
  stroke: StrokeSpec;
  text: readonly [FontSpec, FontSpec];
}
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

/** The look of a frame whose owner is a node of `kind`: a class frame in the class frame colours, and so on (FR-3). */
export function frameLook(guide: DesignGuide, kind: NodeKind): FrameLook {
  const f = guide.shapes.frame;
  const c = f[kind];
  const [name, type] = f.text;
  return { outline: f.outline, fill: c.fill, stroke: c.stroke, text: [{ ...name, color: c.textColors[0] }, { ...type, color: c.textColors[1] }] };
}

/** The line colour of a shape: a node box's, or the frame colour of its kind. */
export function strokeOf(guide: DesignGuide, shape: ShapeKind): string {
  if (shape.endsWith("-frame")) return guide.shapes.frame[shape.slice(0, -"-frame".length) as NodeKind].stroke.color;
  return guide.shapes[shape as NodeKind].stroke.color;
}

export function edgeLook(guide: DesignGuide, edgeKind: EdgeKind, source: ShapeKind): EdgeLook {
  const k = guide.lines.kinds[edgeKind];
  return { color: strokeOf(guide, source), width: guide.lines.width, dash: k.dash, arrowhead: k.arrowhead, arrowSize: k.arrowSize };
}

/** The guide's shape values of a node kind. */
export function nodeShape(guide: DesignGuide, kind: NodeKind): NodeShapeSpec {
  return guide.shapes[kind];
}
