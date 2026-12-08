// The frame context: the frame tree of a visible graph with the measured widths that frame and grid edits
// need. The caller gives the measurer; layout-editing never measures text itself.
import { frameTypeLine, type DiagramNode, type FrameTree, type GridPart, type VisibleGraph } from "../model/index.ts";
import type { MeasureFont, TextMeasurer } from "../guide/index.ts";
import type { GridRules, LayoutRules } from "./rules.ts";

/** Widths of the names of a grid (spec 0021 FR-3), rounded up to the guide's grid step. */
export interface GridNames {
  /** The widest name of a column, and of a row. */
  columns: number;
  rows: number;
  columnClass: number;
  rowClass: number;
}

export interface FrameContext {
  tree: FrameTree;
  /** Width of a frame's label (the wider of its two lines), as the view draws it. */
  labelWidth: (key: string) => number;
  /** Name widths of every grid in the tree. */
  gridNames: ReadonlyMap<string, GridNames>;
  /** The guide's line shape, router, frame and grid values. */
  rules: LayoutRules;
}

function gridNames(grid: GridPart, nodes: ReadonlyMap<string, DiagramNode>, measure: TextMeasurer, { fonts, step }: GridRules): GridNames {
  const widest = (keys: readonly string[], font: MeasureFont) => {
    const widths = keys.map((key) => measure(nodes.get(key)?.label ?? key, font));
    return Math.ceil(Math.max(0, ...widths) / step) * step;
  };
  return {
    columns: widest(grid.columns, fonts.columns),
    rows: widest(grid.rows, fonts.rows),
    columnClass: widest([grid.columnClass], fonts.axis),
    rowClass: widest([grid.rowClass], fonts.axis),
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
  return { tree: graph.frames, labelWidth: (key) => widths.get(key) ?? 0, gridNames: names, rules };
}
