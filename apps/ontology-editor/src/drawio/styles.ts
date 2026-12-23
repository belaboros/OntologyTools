// draw.io styles built from the design guide (spec 0007 FR-9, plan 0007 "draw.io mapping"), so a
// copied diagram looks as it does in the editor. This changes spec 0003's styling, not its
// structure. Later keys win in draw.io, so per-kind keys follow the common ones. Where draw.io has
// no equivalent of a guide value, the closest one is used: the label halo becomes the label's
// background colour (draw.io has no halo width).
import { frameLook, type BarKind, type DesignGuide, type EdgeLook, type FontSpec, type LabelFontSpec, type OutlineSpec, type StrokeSpec } from "../guide/index.ts";
import type { Box, NodeKind } from "../model/index.ts";

/** Fixed connection points of a connector, as fractions of its end shapes' boxes. */
export interface ExitEntry {
  exitX: number;
  exitY: number;
  entryX: number;
  entryY: number;
}

/** draw.io reads a style as `key=value;` pairs, so the family goes in without CSS quotes. */
const family = (f: string) => f.replace(/["']/g, "");

/** Corner rounding: `rect` with radius r -> arcSize 2r (rounded=0 for r = 0); `pill` -> arcSize = height. */
export function outlineKeys(outline: OutlineSpec, height: number): string {
  if (outline.kind === "pill") return `rounded=1;absoluteArcSize=1;arcSize=${height};`;
  return outline.cornerRadius > 0 ? `rounded=1;absoluteArcSize=1;arcSize=${outline.cornerRadius * 2};` : "rounded=0;";
}

/** `none` -> dashed=0; a pattern -> dashed=1 with draw.io's dash pattern, fixed to the line width. */
export function dashKeys(dash: string): string {
  return dash === "none" ? "dashed=0;" : `dashed=1;dashPattern=${dash};fixDash=1;`;
}

function strokeKeys(fill: string, stroke: StrokeSpec): string {
  return `fillColor=${fill};strokeColor=${stroke.color};strokeWidth=${stroke.width};${dashKeys(stroke.dash)}`;
}

/** Font keys of a one-line, plain-text label; bold from weight 600 up. */
export function fontKeys(font: Pick<FontSpec, "family" | "size" | "weight">, color: string): string {
  return `fontFamily=${family(font.family)};fontSize=${font.size};fontColor=${color};fontStyle=${font.weight >= 600 ? 1 : 0};`;
}

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** One HTML label line in its font, the label text HTML-escaped (the XML writer escapes again). */
function span(text: string, font: FontSpec): string {
  const css = `font-family:${font.family};font-size:${font.size}px;font-weight:${font.weight};color:${font.color}`;
  return `<span style="${escapeHtml(css)}">${escapeHtml(text)}</span>`;
}

/**
 * The value of a cell with its text lines: two lines become an HTML value (`html=1`) with each line
 * in its own font; one line stays plain text.
 */
export function cellValue(lines: readonly string[], fonts: readonly FontSpec[]): string {
  if (lines.length < 2) return lines[0] ?? "";
  return lines.map((line, i) => span(line, fonts[Math.min(i, fonts.length - 1)]!)).join("<br>");
}

/** The style of a node of `kind` with `lines` text lines and a box `height` high. */
export function vertexStyle(guide: DesignGuide, kind: NodeKind, lines: number, height: number): string {
  const shape = guide.shapes[kind];
  const text = lines < 2 ? `html=0;${fontKeys(shape.text[0], shape.text[0].color)}` : "html=1;";
  return `whiteSpace=nowrap;align=center;verticalAlign=middle;${text}${outlineKeys(shape.outline, height)}${strokeKeys(shape.fill, shape.stroke)}`;
}

/** The row class of a grid (spec 0022 FR-14): a class shape `width` wide whose text reads upwards. */
export const turnedStyle = (guide: DesignGuide, kind: NodeKind, lines: number, width: number): string => `${vertexStyle(guide, kind, lines, width)}horizontal=0;`;

/** A frame (spec 0006 FR-13): a draw.io container in the guide's frame look for an owner of `kind`, its two label lines at the guide's label position. */
export function frameStyle(guide: DesignGuide, kind: NodeKind, height: number): string {
  const frame = guide.shapes.frame;
  const look = frameLook(guide, kind);
  const vertical = frame.label.position === "top-left" ? "top" : "bottom";
  return (
    `container=1;collapsible=0;recursiveResize=0;html=1;whiteSpace=wrap;${outlineKeys(look.outline, height)}${strokeKeys(look.fill, look.stroke)}` +
    `align=left;verticalAlign=${vertical};spacingLeft=${frame.label.inset};spacingBottom=6;spacingTop=6;`
  );
}

/**
 * A column or row of a grid (spec 0021 FR-17). draw.io centres a label in the box less its spacing, so the
 * spacing on the far side puts the name in `name`, the part of the bar that no crossing covers.
 */
export function barStyle(guide: DesignGuide, kind: BarKind, box: Box, name: Box): string {
  const spec = guide.shapes.grid[kind];
  const outline = outlineKeys({ kind: "rect", cornerRadius: spec.cornerRadius }, box.h);
  return (
    `whiteSpace=nowrap;align=center;verticalAlign=middle;html=0;${fontKeys(spec.text, spec.text.color)}${outline}${strokeKeys(spec.fill, spec.stroke)}` +
    `fillOpacity=${Math.round(spec.fillOpacity * 100)};spacingRight=${box.w - name.w};spacingBottom=${box.h - name.h};`
  );
}

/** The name of a grid's column class, or of its row class, which reads upwards. */
export function axisStyle(guide: DesignGuide, axis: "columns" | "rows"): string {
  const { text } = guide.shapes.grid.axis;
  return `text;html=0;whiteSpace=nowrap;align=center;verticalAlign=middle;fillColor=none;strokeColor=none;${fontKeys(text, text.color)}${axis === "rows" ? "horizontal=0;" : ""}`;
}

/** The dot of a linked crossing. */
export function dotStyle(guide: DesignGuide): string {
  const { fill, stroke } = guide.shapes.grid.dot;
  return `ellipse;aspect=fixed;html=0;${strokeKeys(fill, stroke)}`;
}

const ARROW_KEYS: Record<EdgeLook["arrowhead"], string> = {
  triangle: "endArrow=block;endFill=1;",
  "hollow-triangle": "endArrow=block;endFill=0;",
  open: "endArrow=open;endFill=0;",
  none: "endArrow=none;",
};

/** A connector: straight lines through its bend points, the look of its kind and source (FR-3, FR-5), fixed exit and entry points. Bends with a radius are rounded (spec 0030); draw.io reads half of `arcSize` as the radius. */
export function edgeStyle(look: EdgeLook, ends: ExitEntry, bendRadius = 0): string {
  const points = `exitX=${ends.exitX};exitY=${ends.exitY};exitPerimeter=0;entryX=${ends.entryX};entryY=${ends.entryY};entryPerimeter=0;`;
  return `edgeStyle=none;${bendRadius > 0 ? `rounded=1;arcSize=${2 * bendRadius};` : "rounded=0;"}html=0;strokeWidth=${look.width};strokeColor=${look.color};${ARROW_KEYS[look.arrowhead]}endSize=${look.arrowSize};startArrow=none;${dashKeys(look.dash)}${points}`;
}

/** An edge label: the guide's label font in the edge colour, on the halo colour. */
export function edgeLabelStyle(label: LabelFontSpec, color: string): string {
  return `edgeLabel;html=0;${fontKeys(label, color)}labelBackgroundColor=${label.halo.color};align=center;verticalAlign=middle;`;
}
