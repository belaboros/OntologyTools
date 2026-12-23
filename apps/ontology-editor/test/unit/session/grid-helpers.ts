// Sessions on the base fixture of spec 0021, opened from saved files of all four levels.
import { frameOf, type Level } from "../../../src/model/index.ts";
import { convertToGrid, setClassShapes, visibleAt, type SessionState } from "../../../src/session/index.ts";
import { C, G, gridTtl, R, W } from "../../support/grids.ts";
import { openAt, options } from "./frame-helpers.ts";

export const openGrid = (level: Level, more = "", saved?: Level[]) => openAt(level, saved, gridTtl(more));

/** W as a grid with C as columns and R as rows, made at the shown level; with class shapes, if both classes are free. */
export const makeGrid = (s: SessionState, owner = W): SessionState => convertToGrid(s, { owner, columns: C, rows: R }, options);

/** The same grid with grey text at its edges, and the class shapes outside (spec 0021). */
export const makeGreyGrid = (s: SessionState, owner = W): SessionState => setClassShapes(makeGrid(s, owner), { owner, on: false }, options);

const short = (key: string) => key.replace(G, "");

/** The columns and rows shown at a level, as short names; undefined if W is no grid there. */
export function bars(s: SessionState, level: Level = s.level, owner = W): [string[], string[]] | undefined {
  const grid = frameOf(visibleAt(s, level).frames, owner)?.grid;
  return grid && [grid.columns.map(short), grid.rows.map(short)];
}

export const box = (s: SessionState, key: string, level: Level = s.level) => s.levels[level]!.layout.nodes[key]!;
