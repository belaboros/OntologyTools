// The design guide schema (spec 0007 FR-2 - FR-8, plan 0007 "Guide file", ADR-1010). Every key is
// required and unknown keys are errors. The TypeScript types are inferred from this schema, so the
// schema is the one source of both. Node only: the browser imports the types, never this module's code.
import { z } from "zod";
import { EDGE_KINDS, LINE_SHAPES, type EdgeKind } from "../model/index.ts";

const COLOUR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

const colour = z.string().refine((v) => COLOUR.test(v), {
  error: (issue) => `${JSON.stringify(issue.input)} is not a colour (#rgb or #rrggbb)`,
});
const positive = z.number().positive({ error: "must be > 0" });
const nonNegative = z.number().nonnegative({ error: "must be >= 0" });
/** `none`, or SVG dash lengths separated by single spaces, e.g. `4 3`. */
const dash = z.string().refine((v) => v === "none" || isDashList(v), {
  error: (issue) => `${JSON.stringify(issue.input)} is not a dash pattern (none, or numbers such as "4 3")`,
});
function isDashList(v: string): boolean {
  const lengths = v.split(" ");
  return lengths.every((n) => n !== "" && Number(n) >= 0) && lengths.some((n) => Number(n) > 0);
}

const nonEmpty = z.string().min(1, { error: "must not be empty" });

const font = z.strictObject({
  family: nonEmpty,
  size: positive,
  weight: z.number().int({ error: "must be a whole number" }).min(100, { error: "must be 100 ... 900" }).max(900, { error: "must be 100 ... 900" }),
  color: colour,
});

const stroke = z.strictObject({ color: colour, width: positive, dash });

const outline = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("rect"), cornerRadius: nonNegative }),
  z.strictObject({ kind: z.literal("pill") }),
]);

const size = z.strictObject({ minWidth: positive, height: positive, paddingX: nonNegative });

function nodeShape<T extends z.ZodType>(text: T) {
  return z.strictObject({ outline, fill: colour, stroke, size, text });
}

const twoLines = z.tuple([font, font]);
const oneLine = z.tuple([font]);

/** The colours of a frame whose owner is of one node kind: fill, line, and the two label lines' colours. */
const frameColours = z.strictObject({ fill: colour, stroke, textColors: z.tuple([colour, colour]) });
const labelFont = font.omit({ color: true });

const frame = z.strictObject({
  outline,
  padding: nonNegative,
  label: z.strictObject({
    position: z.enum(["bottom-left", "top-left"]),
    inset: nonNegative,
    band: positive,
    margin: nonNegative,
  }),
  emptySize: z.strictObject({ width: positive, height: positive }),
  /** Fonts of the two label lines; their colours come from the owner's kind. */
  text: z.tuple([labelFont, labelFont]),
  class: frameColours,
  individual: frameColours,
  external: frameColours,
});

/** A column or row of a crossing grid (spec 0021 FR-4). */
const bar = z.strictObject({
  fill: colour,
  fillOpacity: z.number().min(0, { error: "must be 0 ... 1" }).max(1, { error: "must be 0 ... 1" }),
  stroke,
  cornerRadius: nonNegative,
  text: font,
});

const grid = z.strictObject({
  /** The strips with the names of the column class (top) and the row class (left). */
  axis: z.strictObject({ band: positive, text: font }),
  /** The class shapes in place of the names (spec 0022 FR-2): above and below their text lines, and to the bars. */
  heading: z.strictObject({ paddingY: nonNegative, gap: nonNegative }),
  /** Between two bars, and from the last crossing to the end of a bar. */
  gap: positive,
  /** Preferred column width and row height of a new grid. */
  cell: z.strictObject({ width: positive, height: positive }),
  name: z.strictObject({ paddingX: nonNegative, paddingY: nonNegative }),
  column: bar,
  row: bar,
  dot: z.strictObject({ radius: positive, fill: colour, stroke }),
});

const edgeKind = z.strictObject({
  arrowhead: z.enum(["triangle", "hollow-triangle", "open", "none"]),
  arrowSize: positive,
  dash,
});

const kinds = z.strictObject(
  Object.fromEntries(EDGE_KINDS.map((k) => [k, edgeKind])) as Record<EdgeKind, typeof edgeKind>,
);

export const guideSchema = z.strictObject({
  version: z.literal(1, { error: "must be 1" }),
  name: nonEmpty,
  shapes: z.strictObject({
    class: nodeShape(twoLines),
    individual: nodeShape(twoLines),
    external: nodeShape(oneLine),
    frame,
    grid,
  }),
  lines: z.strictObject({
    lineShape: z.enum(LINE_SHAPES as [LineShapeLiteral, ...LineShapeLiteral[]]),
    width: positive,
    label: z.strictObject({
      family: nonEmpty,
      size: positive,
      weight: font.shape.weight,
      halo: z.strictObject({ color: colour, width: nonNegative }),
    }),
    kinds,
  }),
  spacing: z.strictObject({
    nodeNode: positive,
    betweenLayers: positive,
    edgeNode: positive,
    edgeEdge: positive,
    laneStep: positive,
    loopGap: positive,
    grid: positive,
  }),
  canvas: z.strictObject({
    grid: z.strictObject({ minor: colour, major: colour }),
    selection: z.strictObject({ color: colour, width: positive, handleFill: colour }),
    rubberband: colour,
    alignmentGuide: colour,
  }),
});

type LineShapeLiteral = (typeof LINE_SHAPES)[number];

export type DesignGuide = z.infer<typeof guideSchema>;
