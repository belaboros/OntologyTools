// The geometry of a crossing grid (spec 0021 FR-3, FR-8, FR-10; plan 0021 "Geometry"; ADR-1015). Inside the
// frame's padding and label band lie, from the outside in: a strip at the top with the name of the column
// class and one at the left with the name of the row class; then the bars. The columns start with their
// names above the first row, the rows with theirs left of the first column, so no crossing covers a name.
// With class shapes (spec 0022, ADR-1017) the strips hold the two classes as headings, which span all columns or
// all rows. `arrangeBars` is the only function that sets the box of a bar or heading: it follows from the grid's box.
import { frameOf, type Box, type GridDirection, type GridPart, type Layout, type Point } from "../model/index.ts";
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

/** Height of the strip at the top and width of the one at the left. */
function stripsOf({ headings }: GridNames, { band, heading }: GridRules): { top: number; left: number } {
  if (!headings) return { top: band, left: band };
  return { top: headings.columns.thickness + heading.gap, left: headings.rows.thickness + heading.gap };
}

/** Length of `count` cells that also gives a heading over all of them the length `heading`. */
function spanned(count: number, cell: number, gap: number, heading: number): number {
  const cells = Math.max(1, count);
  return Math.max(along(count, cell, gap), Math.ceil((heading + gap) / cells) * cells);
}

/** The smallest size of a grid, and the size a new one gets. */
export function gridSize(ctx: FrameContext, key: string): { min: Size; preferred: Size } {
  const grid = frameOf(ctx.tree, key)?.grid;
  const rules = ctx.rules.grid;
  const names = ctx.gridNames.get(key) ?? NO_NAMES;
  const cells = cellsOf(names, rules);
  const frame = insets(ctx.rules.frame);
  const strips = stripsOf(names, rules);
  /** The length of a direction: its bars, and the name or heading of its class. */
  const length = (direction: GridDirection, cell: number, name: number): number => {
    const [count, heading] = [grid?.[direction].length ?? 0, names.headings?.[direction].length];
    return heading === undefined ? Math.max(along(count, cell, rules.gap), name) : spanned(count, cell, rules.gap, heading);
  };
  const total = (cell: Size): Size => {
    const w = 2 * frame.side + strips.left + cells.names.w + length("columns", cell.w, names.columnClass);
    const h = frame.top + frame.bottom + strips.top + cells.names.h + length("rows", cell.h, names.rowClass);
    return { w: Math.ceil(Math.max(w, ctx.labelWidth(key) + ctx.rules.frame.labelMargin)), h: Math.ceil(h) };
  };
  return { min: total(cells.min), preferred: total({ w: Math.max(cells.min.w, rules.cell.w), h: Math.max(cells.min.h, rules.cell.h) }) };
}

/** What arranging the bars in the grid's box needs, in whole units. */
export interface GridMeasures {
  insets: { side: number; top: number; bottom: number };
  /** Height of the strip above the columns and width of the one left of the rows, for the names or shapes of the two classes. */
  strips: { top: number; left: number };
  /** Width of the row names left of the first column, and height of the column names above the first row. */
  names: Size;
  gap: number;
  min: Size;
}

export function gridMeasures(ctx: FrameContext, key: string): GridMeasures {
  const names = ctx.gridNames.get(key) ?? NO_NAMES;
  const rules = ctx.rules.grid;
  const { side, top, bottom } = insets(ctx.rules.frame);
  const strips = stripsOf(names, rules);
  const cells = cellsOf(names, rules);
  return {
    insets: { side: Math.round(side), top: Math.round(top), bottom: Math.round(bottom) },
    strips: { top: Math.round(strips.top), left: Math.round(strips.left) },
    names: { w: Math.round(cells.names.w), h: Math.round(cells.names.h) },
    gap: Math.round(rules.gap),
    min: gridSize(ctx, key).min,
  };
}

export interface GridAreas {
  bars: Record<string, Box>;
  /** The part of each bar that no crossing covers; its name is centred there. */
  names: Record<string, Box>;
  /** Where the names of the two classes are centred; the row class is turned by 90°. */
  axes: { columns: Box; rows: Box };
  /** The boxes of the two classes; only with class shapes. */
  headings?: { columns: Box; rows: Box };
}

interface Spread {
  at: (i: number) => number;
  size: number;
  /** Start of the first cell, and the length up to the end of the last one. */
  from: number;
  length: number;
}

/** Start and size of equally large cells from `from` to `to`, a gap apart; what is left over is behind the last one. */
function spread(count: number, from: number, to: number, gap: number): Spread {
  const cells = Math.max(1, count);
  const size = Math.floor((to - from) / cells) - gap;
  return { at: (i) => from + i * (size + gap), size, from, length: cells * (size + gap) - gap };
}

/** The headings at the outer edges of the strips, each over all its bars. */
function headingBoxes({ columns: top, rows: left }: NonNullable<GridNames["headings"]>, at: Point, columns: Spread, rows: Spread): { columns: Box; rows: Box } {
  return {
    columns: { x: columns.from, y: at[1], w: columns.length, h: top.thickness },
    rows: { x: at[0], y: rows.from, w: left.thickness, h: rows.length },
  };
}

function areasIn(box: Box, grid: GridPart, names: GridNames, rules: LayoutRules): GridAreas {
  const frame = insets(rules.frame);
  const { gap } = rules.grid;
  const strips = stripsOf(names, rules.grid);
  const cells = cellsOf(names, rules.grid);
  const [left, top] = [Math.round(box.x + frame.side), Math.round(box.y + frame.top)];
  const [right, bottom] = [Math.round(box.x + box.w - frame.side), Math.round(box.y + box.h - frame.bottom)];
  const [barsLeft, barsTop] = [left + Math.round(strips.left), top + Math.round(strips.top)];
  const [firstColumn, firstRow] = [barsLeft + Math.round(cells.names.w), barsTop + Math.round(cells.names.h)];
  const columns = spread(grid.columns.length, firstColumn, right, Math.round(gap));
  const rows = spread(grid.rows.length, firstRow, bottom, Math.round(gap));
  const areas: GridAreas = {
    bars: {},
    names: {},
    axes: { columns: { x: firstColumn, y: top, w: right - firstColumn, h: barsTop - top }, rows: { x: left, y: firstRow, w: barsLeft - left, h: bottom - firstRow } },
    ...(names.headings ? { headings: headingBoxes(names.headings, [left, top], columns, rows) } : {}),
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

/** Puts the bars and headings of a grid where its box says; the same layout if they already are there. */
export function arrangeBars(layout: Layout, ctx: FrameContext, key: string): Layout {
  const box = layout.nodes[key];
  const grid = frameOf(ctx.tree, key)?.grid;
  if (!box || !grid) return layout;
  const { bars, headings } = gridAreas(box, ctx, key);
  const boxes = headings ? { ...bars, [grid.columnClass]: headings.columns, [grid.rowClass]: headings.rows } : bars;
  const moved = Object.entries(boxes).filter(([inside, at]) => !sameBox(layout.nodes[inside], at));
  return moved.length ? { ...layout, nodes: { ...layout.nodes, ...Object.fromEntries(moved) } } : layout;
}

/** The centre of the place where a column and a row overlap. */
export const crossingCentre = (column: Box, row: Box): Point => [Math.round(column.x + column.w / 2), Math.round(row.y + row.h / 2)];
