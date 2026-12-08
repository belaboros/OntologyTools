// Public, browser-safe entry point of design-guide (plan 0007, ADR-1010): the guide's types and small
// pure helpers. Imports only types from schema.ts, so neither `zod` nor `yaml` reaches the browser.
import type { Box, EdgeKind, LineShape, NodeKind } from "../model/index.ts";
import type { DesignGuide } from "./schema.ts";

export type { DesignGuide } from "./schema.ts";
export { nodeSize, type MeasureFont, type TextMeasurer } from "./node-size.ts";

/**
 * A shape: a node box of a kind, a frame or grid whose owner is a node of that kind (`class-frame`, ...), or
 * a bar of a grid (spec 0021).
 */
export type ShapeKind = NodeKind | `${NodeKind}-frame` | BarKind;
export type BarKind = "column" | "row";

/** The shape kind of a node of `kind`, drawn as a frame or as a box. */
export function shapeKind(kind: NodeKind, frame: boolean): ShapeKind {
  return frame ? `${kind}-frame` : kind;
}
export type FontSpec = DesignGuide["shapes"]["class"]["text"][0];
export type StrokeSpec = DesignGuide["shapes"]["class"]["stroke"];
export type OutlineSpec = DesignGuide["shapes"]["class"]["outline"];
export type NodeShapeSpec = DesignGuide["shapes"]["class"] | DesignGuide["shapes"]["individual"] | DesignGuide["shapes"]["external"];
export type FrameSpec = DesignGuide["shapes"]["frame"];
export type GridSpec = DesignGuide["shapes"]["grid"];
export type BarSpec = GridSpec[BarKind];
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

/** What an edge looks like: its source shape's line colour (FR-3) and its kind's arrowhead and dash (FR-5). */
export interface EdgeLook {
  color: string;
  width: number;
  /** `none` or SVG dash lengths. */
  dash: string;
  arrowhead: Arrowhead;
  arrowSize: number;
}

/** Corner radius of an outline on a box: half the height for a pill. */
export function cornerRadius(outline: OutlineSpec, box: Pick<Box, "h">): number | undefined {
  if (outline.kind === "pill") return box.h / 2;
  return outline.cornerRadius || undefined;
}

/** A bar of a grid as an outline: a box with the guide's corner radius (spec 0021). */
export const barOutline = (spec: Pick<BarSpec, "cornerRadius">): OutlineSpec => ({ kind: "rect", cornerRadius: spec.cornerRadius });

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

const isBar = (shape: ShapeKind): shape is BarKind => shape === "column" || shape === "row";

/** The line colour of a shape: a node box's, the frame colour of its kind, or a bar's. */
export function strokeOf(guide: DesignGuide, shape: ShapeKind): string {
  if (isBar(shape)) return guide.shapes.grid[shape].stroke.color;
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
