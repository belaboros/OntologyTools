// The design guide values that layout edits need (spec 0007 FR-2, FR-6, FR-7; ADR-1011): the line
// shape, the router's lane step and loop gap, and the frame geometry. Taken from the guide by the
// caller and passed in, so every edit stays a pure function of its arguments.
import type { DesignGuide, LabelLineFont } from "../guide/index.ts";
import type { LineShape } from "../model/index.ts";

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

/** What the router needs: the line shape, the offset between parallel edges and the loop clearance. */
export interface RouteRules {
  lineShape: LineShape;
  laneStep: number;
  loopGap: number;
}

export interface LayoutRules extends RouteRules {
  frame: FrameRules;
}

export function layoutRules(guide: DesignGuide): LayoutRules {
  const f = guide.shapes.frame;
  return {
    lineShape: guide.lines.lineShape,
    laneStep: guide.spacing.laneStep,
    loopGap: guide.spacing.loopGap,
    frame: {
      padding: f.padding,
      labelPosition: f.label.position,
      labelInset: f.label.inset,
      labelBand: f.label.band,
      labelMargin: f.label.margin,
      empty: { w: f.emptySize.width, h: f.emptySize.height },
      fonts: f.text,
    },
  };
}

/** Signed offset of a lane: lane 0 is the centre; lanes 1, 2, 3, ... alternate +step, -step, +2 step, ... */
export function laneShift(lane: number, step: number): number {
  return Math.ceil(lane / 2) * step * (lane % 2 === 1 ? 1 : -1);
}
