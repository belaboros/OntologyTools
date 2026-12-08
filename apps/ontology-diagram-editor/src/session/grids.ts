// The grid commands (spec 0021 FR-1, FR-2, FR-9, FR-11): convert a shape to a crossing grid and back, choose
// another class for one direction, switch between class shapes and grey text (spec 0022), and move a column or row
// earlier or later. Each changes what the shown level
// defines, as one undo step; a command that the panel would not offer changes nothing.
import { classInUse, frameOf, gridClasses, linksAt, settleFrames, takenAt, withAxisClass, withAxisOrder, withClassShapes, type DiagramGraph, type DroppedFrame, type FrameChoices, type GridChoice, type GridDirection, type LevelFrames } from "../model/index.ts";
import type { LoadOptions } from "../codec/index.ts";
import { withLevelFrames } from "./apply-frames.ts";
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

export interface ClassShapesChoice {
  owner: string;
  /** True: class shapes; false: grey text. */
  on: boolean;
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

/** The first of the classes in use at any level that shows the grid: what is in force at some level is in force at level 4. */
const inUse = (graph: DiagramGraph, choices: FrameChoices, owner: string, classes: readonly string[]) => classInUse(takenAt(graph, choices, 4), owner, classes);

interface ChangedGrid {
  owner: string;
  choice: GridChoice;
  /** The classes that were no headings of the grid before. */
  newClasses: readonly string[];
}

/**
 * Sets a new or changed grid with class shapes. If one of the new classes is in use, the grid gets grey text and
 * a message says why (spec 0022 FR-5). What the change itself ends, such as a frame of the owner, does not count.
 */
function chooseWithShapes(state: SessionState, graph: DiagramGraph, { owner, choice, newClasses }: ChangedGrid, options: LoadOptions): SessionState {
  const own = ownFrames(state);
  const grey = withGrid(own, owner, withClassShapes(choice, false));
  const classUse = inUse(graph, settleFrames(graph, withLevelFrames(state.frames, state.level, grey)).choices, owner, newClasses);
  if (!classUse) return choose(state, withGrid(own, owner, withClassShapes(choice, true)), options);
  const leftOut: DroppedFrame[] = [{ level: state.level, owner, reason: "conflict", classUse }];
  return choose(state, grey, options, { leftOut });
}

/** FR-1: a plain shape becomes a grid with the same top-left corner. */
export function convertToGrid(state: SessionState, { owner, columns, rows }: NewGrid, options: LoadOptions): SessionState {
  if (!state.graph || columns === rows || ![columns, rows].every((cls) => offers(state, owner, cls)) || !isPlain(state, owner)) return state;
  const choice: GridChoice = { columns: { class: columns }, rows: { class: rows }, ...nextRank(ownFrames(state)) };
  return chooseWithShapes(state, state.graph, { owner, choice, newClasses: [columns, rows] }, options);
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
  if (!state.graph || !choice) return state;
  const next = withAxisClass(choice, axis, cls);
  const swaps = next.columns === choice.rows;
  if (next === choice || !(swaps || offers(state, owner, cls))) return state;
  if (swaps || !choice.classShapes) return choose(state, withGrid(own, owner, next), options);
  return chooseWithShapes(state, state.graph, { owner, choice: next, newClasses: [cls] }, options);
}

/** Spec 0022 FR-3: class shapes or grey text, for both directions. Class shapes need two classes that nothing else uses. */
export function setClassShapes(state: SessionState, { owner, on }: ClassShapesChoice, options: LoadOptions): SessionState {
  const own = ownFrames(state);
  const choice = own.grids?.[owner];
  if (!state.graph || !choice || (choice.classShapes === true) === on) return state;
  if (on && inUse(state.graph, state.frames, owner, [choice.columns.class, choice.rows.class])) return state;
  return choose(state, withGrid(own, owner, withClassShapes(choice, on)), options);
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
