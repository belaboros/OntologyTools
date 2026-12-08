// The frame context: the frame tree of a visible graph with the measured widths that frame and grid edits
// need. The caller gives the measurer; layout-editing never measures text itself.
import { frameTypeLine, nodeLines, type DiagramNode, type FrameTree, type GridPart, type VisibleGraph } from "../model/index.ts";
import type { MeasureFont, TextMeasurer } from "../guide/index.ts";
import { outlinesOf, type Outline } from "./outline.ts";
import type { GridRules, LayoutRules } from "./rules.ts";

/** The room that the text of a heading needs along its edge, and across it. */
export interface HeadingSize {
  length: number;
  thickness: number;
}

/** Widths of the names of a grid (spec 0021 FR-3), rounded up to the guide's grid step. */
export interface GridNames {
  /** The widest name of a column, and of a row. */
  columns: number;
  rows: number;
  columnClass: number;
  rowClass: number;
  /** Only with class shapes (spec 0022). */
  headings?: { columns: HeadingSize; rows: HeadingSize };
}

export interface FrameContext {
  tree: FrameTree;
  /** Width of a frame's label (the wider of its two lines), as the view draws it. */
  labelWidth: (key: string) => number;
  /** Name widths of every grid in the tree. */
  gridNames: ReadonlyMap<string, GridNames>;
  /** The guide's line shape, router, frame and grid values. */
  rules: LayoutRules;
  /** The outline a shape is drawn with. */
  outlineOf: (key: string) => Outline;
}

/** Height of the text lines of a shape: the view draws two of them 0.6 of the other's font size off the middle. */
function linesHeight(fonts: readonly MeasureFont[]): number {
  const [first, second] = fonts;
  return first && second ? Math.ceil(1.1 * (first.size + second.size)) : Math.ceil(first?.size ?? 0);
}

function headingSize(node: DiagramNode | undefined, measure: TextMeasurer, { heading, step }: GridRules): HeadingSize {
  if (!node) return { length: 0, thickness: 0 };
  const { fonts, paddingX } = heading.text[node.kind];
  const lines = nodeLines(node);
  const widest = Math.max(...lines.map((line, i) => measure(line, fonts[Math.min(i, fonts.length - 1)]!)));
  return { length: Math.ceil(widest / step) * step + 2 * paddingX, thickness: linesHeight(fonts.slice(0, lines.length)) + Math.ceil(2 * heading.paddingY) };
}

function gridNames(grid: GridPart, nodes: ReadonlyMap<string, DiagramNode>, measure: TextMeasurer, rules: GridRules): GridNames {
  const { fonts, step } = rules;
  const widest = (keys: readonly string[], font: MeasureFont) => {
    const widths = keys.map((key) => measure(nodes.get(key)?.label ?? key, font));
    return Math.ceil(Math.max(0, ...widths) / step) * step;
  };
  const heading = (key: string) => headingSize(nodes.get(key), measure, rules);
  return {
    columns: widest(grid.columns, fonts.columns),
    rows: widest(grid.rows, fonts.rows),
    columnClass: widest([grid.columnClass], fonts.axis),
    rowClass: widest([grid.rowClass], fonts.axis),
    ...(grid.classShapes ? { headings: { columns: heading(grid.columnClass), rows: heading(grid.rowClass) } } : {}),
  };
}

/** The frame context of a visible graph; `measure` gives a text's width in a label line's font. */
export function frameContext(graph: VisibleGraph, measure: TextMeasurer, rules: LayoutRules): FrameContext {
  const widths = new Map<string, number>();
  const names = new Map<string, GridNames>();
  const byKey = new Map(graph.nodes.map((n) => [n.key, n]));
  const [nameFont, typeFont] = rules.frame.fonts;
  for (const f of graph.frames.frames) {
    const node = byKey.get(f.key);
    const width = node ? Math.max(measure(node.label, nameFont), measure(frameTypeLine(node), typeFont)) : 0;
    widths.set(f.key, Math.ceil(width));
    if (f.grid) names.set(f.key, gridNames(f.grid, byKey, measure, rules.grid));
  }
  return { tree: graph.frames, labelWidth: (key) => widths.get(key) ?? 0, gridNames: names, rules, outlineOf: outlinesOf(graph, rules) };
}
