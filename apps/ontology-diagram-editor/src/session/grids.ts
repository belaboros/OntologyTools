// The grid commands (spec 0021 FR-1, FR-2, FR-9, FR-11): convert a shape to a crossing grid and back, choose
// another class for one direction, and move a column or row earlier or later. Each changes what the shown level
// defines, as one undo step; a command that the panel would not offer changes nothing.
import { frameOf, gridClasses, linksAt, withAxisClass, withAxisOrder, type GridChoice, type GridDirection, type LevelFrames } from "../model/index.ts";
import type { LoadOptions } from "../codec/index.ts";
import { belongsToGrid, choose, ownFrames, takenHere } from "./choose.ts";
import { visibleAt, type SessionState } from "./state.ts";

export interface NewGrid {
  owner: string;
  columns: string;
  rows: string;
}

export interface GridClassChoice {
  owner: string;
  axis: GridDirection;
  class: string;
}

export interface BarMove {
  owner: string;
  bar: string;
  /** -1: earlier, 1: later. */
  by: -1 | 1;
}

const withGrid = (own: LevelFrames, owner: string, choice: GridChoice): LevelFrames => ({ ...own, grids: { ...own.grids, [owner]: choice } });

const offers = (state: SessionState, owner: string, cls: string): boolean =>
  state.graph !== undefined && gridClasses(linksAt(state.graph, state.level), owner).some((c) => c.key === cls);

/** The rank of a level's next grid (ADR-1014): the first one has none. */
function nextRank({ grids = {} }: LevelFrames): Pick<GridChoice, "rank"> {
  const ranks = Object.values(grids).map((g) => g.rank ?? 1);
  return ranks.length ? { rank: Math.max(...ranks) + 1 } : {};
}

const isPlain = (state: SessionState, key: string) => !belongsToGrid(state, key) && !takenHere(state)?.made.has(key);

/** FR-1: a plain shape becomes a grid with the same top-left corner. */
export function convertToGrid(state: SessionState, { owner, columns, rows }: NewGrid, options: LoadOptions): SessionState {
  if (columns === rows || ![columns, rows].every((cls) => offers(state, owner, cls)) || !isPlain(state, owner)) return state;
  const own = ownFrames(state);
  return choose(state, withGrid(own, owner, { columns: { class: columns }, rows: { class: rows }, ...nextRank(own) }), options);
}

/** FR-2: a grid made at this level becomes its usual shape again, and so do its bars. */
export function convertGridToShape(state: SessionState, owner: string, options: LoadOptions): SessionState {
  const own = ownFrames(state);
  if (!own.grids?.[owner]) return state;
  return choose(state, { ...own, grids: Object.fromEntries(Object.entries(own.grids).filter(([key]) => key !== owner)) }, options);
}

/** FR-2: another class for one direction; the class of the other direction swaps the two. */
export function setGridClass(state: SessionState, { owner, axis, class: cls }: GridClassChoice, options: LoadOptions): SessionState {
  const own = ownFrames(state);
  const choice = own.grids?.[owner];
  if (!choice) return state;
  const next = withAxisClass(choice, axis, cls);
  const swaps = next.columns === choice.rows;
  return next === choice || !(swaps || offers(state, owner, cls)) ? state : choose(state, withGrid(own, owner, next), options);
}

/** `shown` with one entry moved; undefined if it can't go further. */
function moved(shown: readonly string[], bar: string, by: -1 | 1): string[] | undefined {
  const from = shown.indexOf(bar);
  const other = shown[from + by];
  if (from < 0 || other === undefined) return undefined;
  return shown.map((key) => (key === bar ? other : key === other ? bar : key));
}

/** FR-9: moves a column or row one place. What is stored but not shown now, such as a part in a frame, keeps its place. */
export function moveBar(state: SessionState, { owner, bar, by }: BarMove, options: LoadOptions): SessionState {
  const own = ownFrames(state);
  const choice = own.grids?.[owner];
  const grid = frameOf(visibleAt(state).frames, owner)?.grid;
  if (!choice || !grid) return state;
  const axis: GridDirection = grid.columns.includes(bar) ? "columns" : "rows";
  const next = moved(grid[axis], bar, by);
  if (!next) return state;
  const isShown = new Set(next);
  const all = [...new Set([...(choice[axis].order ?? []), ...grid[axis]])];
  const queue = [...next];
  const order = all.map((key) => (isShown.has(key) ? queue.shift()! : key));
  return choose(state, withGrid(own, owner, withAxisOrder(choice, axis, order)), options);
}
