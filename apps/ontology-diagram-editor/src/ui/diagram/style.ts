// Diagram styling from the design guide (spec 0007 FR-2 - FR-5, FR-11; plan 0007 step 5). Every
// visual value is an SVG presentation attribute computed from the guide, so the component tests can
// read the drawn colours and an exported SVG looks exactly like the screen (spec 0001 FR-24). The
// inline <style> keeps only rules without visual values.
import { edgeLook, strokeOf, type BarSpec, type DesignGuide, type EdgeLook, type FontSpec, type LabelFontSpec, type OutlineSpec, type ShapeKind, type StrokeSpec } from "../../guide/index.ts";
import type { Box, EdgeKind } from "../../model/index.ts";

export const SVG_STYLE = `
.node text, .frame text, .grid text { pointer-events: none; }
.node text, .grid text { dominant-baseline: central; text-anchor: middle; }
.edge text.edge-label { text-anchor: middle; dominant-baseline: central; paint-order: stroke; }
`;

/** Interaction sizes, not part of the look: the transparent bands that take pointer presses. */
export const FRAME_HIT_BAND = 10;
export const EDGE_HIT_BAND = 10;
export const SEGMENT_HIT_BAND = 8;
/** Lines of the canvas chrome (grid, guides, handle outlines) are this many screen pixels wide at any zoom. */
export const SCREEN_HAIRLINE = 1;

type Attrs = Record<string, string | number | undefined>;

const dashOf = (dash: string) => (dash === "none" ? undefined : dash);

/** Corner radius of an outline on a box: half the height for a pill. */
export function cornerRadius(outline: OutlineSpec, box: Pick<Box, "h">): number | undefined {
  if (outline.kind === "pill") return box.h / 2;
  return outline.cornerRadius || undefined;
}

/** Outline, fill and stroke of a node or frame box. */
export function shapeAttrs(spec: { outline: OutlineSpec; fill: string; stroke: StrokeSpec }, box: Box): Attrs {
  return {
    rx: cornerRadius(spec.outline, box),
    fill: spec.fill,
    stroke: spec.stroke.color,
    "stroke-width": spec.stroke.width,
    "stroke-dasharray": dashOf(spec.stroke.dash),
  };
}

/** A bar of a grid as an outline: a box with the guide's corner radius (spec 0021). */
export const barOutline = (spec: BarSpec): OutlineSpec => ({ kind: "rect", cornerRadius: spec.cornerRadius });

/** Outline, fill and stroke of a column or row (spec 0021 FR-4). */
export function barAttrs(spec: BarSpec, box: Box): Attrs {
  return { ...shapeAttrs({ outline: barOutline(spec), fill: spec.fill, stroke: spec.stroke }, box), "fill-opacity": spec.fillOpacity };
}

/** The dot of a linked crossing. */
export function dotAttrs(guide: DesignGuide): Attrs {
  const { radius, fill, stroke } = guide.shapes.grid.dot;
  return { r: radius, fill, stroke: stroke.color, "stroke-width": stroke.width, "stroke-dasharray": dashOf(stroke.dash) };
}

/** The selection outline around a dot. */
export function dotSelectionAttrs(guide: DesignGuide): Attrs {
  const { color, width } = guide.canvas.selection;
  return { r: guide.shapes.grid.dot.radius + width, fill: "none", stroke: color, "stroke-width": width };
}

/** The selection outline drawn over a selected box (FR-11). */
export function selectionAttrs(guide: DesignGuide, outline: OutlineSpec, box: Box): Attrs {
  return { rx: cornerRadius(outline, box), fill: "none", stroke: guide.canvas.selection.color, "stroke-width": guide.canvas.selection.width };
}

export function fontAttrs(font: Pick<FontSpec, "family" | "size" | "weight">): Attrs {
  return { "font-family": font.family, "font-size": font.size, "font-weight": font.weight };
}

export function textAttrs(font: FontSpec): Attrs {
  return { ...fontAttrs(font), fill: font.color };
}

/** The look of an edge from a source shape of `sourceKind` (FR-3, FR-5). */
export function lookOf(guide: DesignGuide, kind: EdgeKind, sourceKind: ShapeKind): EdgeLook {
  return edgeLook(guide, kind, sourceKind);
}

export function edgeAttrs(look: EdgeLook): Attrs {
  return { fill: "none", stroke: look.color, "stroke-width": look.width, "stroke-dasharray": dashOf(look.dash) };
}

/** An edge label: the guide's label font in the edge colour, on a halo (FR-5). */
export function labelAttrs(label: LabelFontSpec, color: string): Attrs {
  return { ...fontAttrs(label), fill: color, stroke: label.halo.color, "stroke-width": label.halo.width };
}

/** Id of the marker of an edge look: one marker per arrowhead shape, size and colour (plan 0007). */
export function markerId(look: Pick<EdgeLook, "arrowhead" | "arrowSize" | "color">): string {
  return `ode-${look.arrowhead}-${String(look.arrowSize).replace(".", "_")}-${look.color.replace("#", "").toLowerCase()}`;
}

export { strokeOf };
