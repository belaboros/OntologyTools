// The geometry of a crossing grid (spec 0021 FR-3, FR-8, FR-10; plan 0021 "Geometry"; ADR-1015). Inside the
// frame's padding and label band lie, from the outside in: a strip at the top with the name of the column
// class and one at the left with the name of the row class; then the bars. The columns start with their
// names above the first row, the rows with theirs left of the first column, so no crossing covers a name.
// `arrangeBars` is the only function that sets the box of a bar: it follows from the grid's box.
import { frameOf, type Box, type GridPart, type Layout, type Point } from "../model/index.ts";
import type { FrameContext, GridNames } from "./frame-context.ts";
import type { GridRules, LayoutRules } from "./rules.ts";

export interface Size {
  w: number;
  h: number;
}

const NO_NAMES: GridNames = { columns: 0, rows: 0, columnClass: 0, rowClass: 0 };

/** The sizes that don't depend on the grid's box. */
interface Cells {
  /** Height of the column names above the first row, and width of the row names left of the first column. */
  names: Size;
  /** The smallest crossing that fits the names and a dot. */
  min: Size;
}

const textHeight = (font: { size: number }) => Math.ceil(font.size);

function cellsOf(names: GridNames, { padding, fonts, dot }: GridRules): Cells {
  return {
    names: { w: names.rows + 2 * padding.x, h: textHeight(fonts.columns) + 2 * padding.y },
    min: {
      w: Math.ceil(Math.max(names.columns + 2 * padding.x, dot)),
      h: Math.ceil(Math.max(textHeight(fonts.rows) + 2 * padding.y, dot)),
    },
  };
}

/** What the frame takes from the grid's box on each side. */
function insets({ padding, labelBand, labelPosition }: LayoutRules["frame"]): { side: number; top: number; bottom: number } {
  const onTop = labelPosition === "top-left";
  return { side: padding, top: onTop ? padding + labelBand : padding, bottom: onTop ? padding : padding + labelBand };
}

/** Length of `count` cells (an empty direction counts as one) with a gap behind each. */
const along = (count: number, cell: number, gap: number) => Math.max(1, count) * (cell + gap);

/** The smallest size of a grid, and the size a new one gets. */
export function gridSize(ctx: FrameContext, key: string): { min: Size; preferred: Size } {
  const grid = frameOf(ctx.tree, key)?.grid;
  const rules = ctx.rules.grid;
  const names = ctx.gridNames.get(key) ?? NO_NAMES;
  const cells = cellsOf(names, rules);
  const frame = insets(ctx.rules.frame);
  const total = (cell: Size): Size => {
    const bars: Size = { w: along(grid?.columns.length ?? 0, cell.w, rules.gap), h: along(grid?.rows.length ?? 0, cell.h, rules.gap) };
    const w = 2 * frame.side + rules.band + cells.names.w + Math.max(bars.w, names.columnClass);
    const h = frame.top + frame.bottom + rules.band + cells.names.h + Math.max(bars.h, names.rowClass);
    return { w: Math.ceil(Math.max(w, ctx.labelWidth(key) + ctx.rules.frame.labelMargin)), h: Math.ceil(h) };
  };
  return { min: total(cells.min), preferred: total({ w: Math.max(cells.min.w, rules.cell.w), h: Math.max(cells.min.h, rules.cell.h) }) };
}

export interface GridAreas {
  bars: Record<string, Box>;
  /** The part of each bar that no crossing covers; its name is centred there. */
  names: Record<string, Box>;
  /** Where the names of the two classes are centred; the row class is turned by 90°. */
  axes: { columns: Box; rows: Box };
}

/** Start and size of equally large cells from `from` to `to`, a gap apart; what is left over is behind the last one. */
function spread(count: number, from: number, to: number, gap: number): { at: (i: number) => number; size: number } {
  const size = Math.floor((to - from) / Math.max(1, count)) - gap;
  return { at: (i) => from + i * (size + gap), size };
}

function areasIn(box: Box, grid: GridPart, names: GridNames, rules: LayoutRules): GridAreas {
  const frame = insets(rules.frame);
  const { band, gap } = rules.grid;
  const cells = cellsOf(names, rules.grid);
  const [left, top] = [Math.round(box.x + frame.side), Math.round(box.y + frame.top)];
  const [right, bottom] = [Math.round(box.x + box.w - frame.side), Math.round(box.y + box.h - frame.bottom)];
  const [barsLeft, barsTop] = [left + Math.round(band), top + Math.round(band)];
  const [firstColumn, firstRow] = [barsLeft + Math.round(cells.names.w), barsTop + Math.round(cells.names.h)];
  const columns = spread(grid.columns.length, firstColumn, right, Math.round(gap));
  const rows = spread(grid.rows.length, firstRow, bottom, Math.round(gap));
  const areas: GridAreas = {
    bars: {},
    names: {},
    axes: { columns: { x: firstColumn, y: top, w: right - firstColumn, h: barsTop - top }, rows: { x: left, y: firstRow, w: barsLeft - left, h: bottom - firstRow } },
  };
  grid.columns.forEach((key, i) => {
    const bar = { x: columns.at(i), y: barsTop, w: columns.size, h: bottom - barsTop };
    areas.bars[key] = bar;
    areas.names[key] = { ...bar, h: firstRow - barsTop };
  });
  grid.rows.forEach((key, i) => {
    const bar = { x: barsLeft, y: rows.at(i), w: right - barsLeft, h: rows.size };
    areas.bars[key] = bar;
    areas.names[key] = { ...bar, w: firstColumn - barsLeft };
  });
  return areas;
}

const NO_AREAS: GridAreas = { bars: {}, names: {}, axes: { columns: { x: 0, y: 0, w: 0, h: 0 }, rows: { x: 0, y: 0, w: 0, h: 0 } } };

/** Everything inside the grid `key` if it has the box `box`. */
export function gridAreas(box: Box, ctx: FrameContext, key: string): GridAreas {
  const grid = frameOf(ctx.tree, key)?.grid;
  return grid ? areasIn(box, grid, ctx.gridNames.get(key) ?? NO_NAMES, ctx.rules) : NO_AREAS;
}

const sameBox = (a: Box | undefined, b: Box) => a !== undefined && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

/** Puts the bars of a grid where its box says; the same layout if they already are there. */
export function arrangeBars(layout: Layout, ctx: FrameContext, key: string): Layout {
  const box = layout.nodes[key];
  if (!box) return layout;
  const { bars } = gridAreas(box, ctx, key);
  const moved = Object.entries(bars).filter(([bar, at]) => !sameBox(layout.nodes[bar], at));
  return moved.length ? { ...layout, nodes: { ...layout.nodes, ...Object.fromEntries(moved) } } : layout;
}

/** The centre of the place where a column and a row overlap. */
export const crossingCentre = (column: Box, row: Box): Point => [Math.round(column.x + column.w / 2), Math.round(row.y + row.h / 2)];
