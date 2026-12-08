// The design guide values that layout edits need (spec 0007 FR-2, FR-6, FR-7; ADR-1011): the line
// shape, the router's lane step and loop gap, and the frame and grid geometry. Taken from the guide by the
// caller and passed in, so every edit stays a pure function of its arguments.
import { barOutline, type DesignGuide, type LabelLineFont, type MeasureFont, type OutlineSpec } from "../guide/index.ts";
import type { LineShape, NodeKind } from "../model/index.ts";

export interface FrameRules {
  /** Member box to frame border, on the sides without the label band. */
  padding: number;
  /** Where the two label lines go; the label band is on that side. */
  labelPosition: "bottom-left" | "top-left";
  /** Left inset of the label lines. */
  labelInset: number;
  /** Height of the strip that holds the two label lines. */
  labelBand: number;
  /** A frame is at least its label width plus this wide. */
  labelMargin: number;
  /** Size of a frame without visible members (the width grows with a long label). */
  empty: { w: number; h: number };
  /** Fonts of the two label lines, for measuring the label width. */
  fonts: readonly [LabelLineFont, LabelLineFont];
}

/** The text of a class shape of one kind, as its plain shape has it. */
export interface HeadingText {
  fonts: readonly MeasureFont[];
  /** At both ends of the widest line. */
  paddingX: number;
}

/** The class shapes at the edges of a grid (spec 0022 FR-2). */
export interface HeadingRules {
  /** On both sides of the text lines. */
  paddingY: number;
  /** Between a heading and the bars. */
  gap: number;
  text: Record<NodeKind, HeadingText>;
}

/** The sizes of a crossing grid (spec 0021 FR-3). */
export interface GridRules {
  /** Height (top) and width (left) of the strips with the class names. */
  band: number;
  heading: HeadingRules;
  /** Between two bars, and from the last crossing to the end of a bar. */
  gap: number;
  /** Preferred column width and row height of a new grid. */
  cell: { w: number; h: number };
  /** Around the name of a bar. */
  padding: { x: number; y: number };
  fonts: { axis: MeasureFont; columns: MeasureFont; rows: MeasureFont };
  /** Diameter of a dot with its line. */
  dot: number;
  /** Measured names are rounded up to this step, so small font differences don't change a grid. */
  step: number;
}

/** What the router needs: the line shape, the offset between parallel edges and the loop clearance. */
export interface RouteRules {
  lineShape: LineShape;
  laneStep: number;
  loopGap: number;
}

/** The outlines of everything an arrow can end at (spec 0023 FR-4); a grid has the one of a frame. */
export type OutlineRules = Record<NodeKind | "frame" | "column" | "row", OutlineSpec>;

export interface LayoutRules extends RouteRules {
  outlines: OutlineRules;
  frame: FrameRules;
  grid: GridRules;
}

function gridRules(guide: DesignGuide): GridRules {
  const g = guide.shapes.grid;
  const text = (kind: NodeKind): HeadingText => ({ fonts: guide.shapes[kind].text, paddingX: guide.shapes[kind].size.paddingX });
  return {
    band: g.axis.band,
    heading: { paddingY: g.heading.paddingY, gap: g.heading.gap, text: { class: text("class"), individual: text("individual"), external: text("external") } },
    gap: g.gap,
    cell: { w: g.cell.width, h: g.cell.height },
    padding: { x: g.name.paddingX, y: g.name.paddingY },
    fonts: { axis: g.axis.text, columns: g.column.text, rows: g.row.text },
    dot: 2 * g.dot.radius + g.dot.stroke.width,
    step: guide.spacing.grid,
  };
}

function outlineRules({ shapes }: DesignGuide): OutlineRules {
  return {
    class: shapes.class.outline,
    individual: shapes.individual.outline,
    external: shapes.external.outline,
    frame: shapes.frame.outline,
    column: barOutline(shapes.grid.column),
    row: barOutline(shapes.grid.row),
  };
}

export function layoutRules(guide: DesignGuide): LayoutRules {
  const f = guide.shapes.frame;
  return {
    lineShape: guide.lines.lineShape,
    laneStep: guide.spacing.laneStep,
    loopGap: guide.spacing.loopGap,
    outlines: outlineRules(guide),
    frame: {
      padding: f.padding,
      labelPosition: f.label.position,
      labelInset: f.label.inset,
      labelBand: f.label.band,
      labelMargin: f.label.margin,
      empty: { w: f.emptySize.width, h: f.emptySize.height },
      fonts: f.text,
    },
    grid: gridRules(guide),
  };
}

/** Signed offset of a lane: lane 0 is the centre; lanes 1, 2, 3, ... alternate +step, -step, +2 step, ... */
export function laneShift(lane: number, step: number): number {
  return Math.ceil(lane / 2) * step * (lane % 2 === 1 ? 1 : -1);
}
