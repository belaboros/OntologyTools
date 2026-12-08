// Which shape belongs to what (spec 0021 FR-12, ADR-1015): a settled grid claims the parts of its two
// classes for every level from its own up, unless a part is already a frame, a grid, a member of a frame
// or a bar of an earlier grid. A grid with class shapes also takes its two classes as headings (spec 0022,
// ADR-1017). Claims and headings are computed from the settled choices, never stored.
import type { Level } from "./graph.ts";
import { directionOf, partsOf, typesOf, type GridChoice, type GridDirection } from "./grids.ts";
import type { GraphPart } from "./links.ts";

export interface Parent {
  owner: string;
  level: Level;
}

export interface Claim {
  grid: string;
  direction: GridDirection;
  /** The level that defines the grid. */
  level: Level;
}

/** A class that is drawn in a grid. */
export interface Heading {
  grid: string;
  direction: GridDirection;
  /** The level that defines the grid. */
  level: Level;
}

export interface DefinedGrid {
  level: Level;
  choice: GridChoice;
}

/** What is settled from level 1 up to some level. */
export interface Taken {
  /** Frame -> the level that makes it. */
  made: Map<string, Level>;
  /** Member -> its frame. */
  parents: Map<string, Parent>;
  /** In the order of their levels, and in a level in the order in which they were made. */
  grids: Map<string, DefinedGrid>;
  /** Bar -> its grid. */
  claims: Map<string, Claim>;
  /** Class -> the first grid that has it as a heading. */
  headings: Map<string, Heading>;
}

export const nothingTaken = (): Taken => ({ made: new Map(), parents: new Map(), grids: new Map(), claims: new Map(), headings: new Map() });

/** What a shape is used for, and the level that says so. */
export type Use = { kind: "frame" | "grid"; level: Level } | { kind: "member" | "bar" | "heading"; owner: string; level: Level };

function usedInGrid(taken: Taken, key: string, grid: string): Use | undefined {
  const claim = taken.claims.get(key);
  if (claim && claim.grid !== grid) return { kind: "bar", owner: claim.grid, level: claim.level };
  const heading = taken.headings.get(key);
  return heading && heading.grid !== grid ? { kind: "heading", owner: heading.grid, level: heading.level } : undefined;
}

/** The frame, membership, grid, bar or heading that uses the shape, apart from its use by `grid` (ADR-1017). */
export function usedAs(taken: Taken, key: string, grid: string): Use | undefined {
  const frame = taken.made.get(key);
  if (frame !== undefined) return { kind: "frame", level: frame };
  const own = taken.grids.get(key);
  if (own) return { kind: "grid", level: own.level };
  const parent = taken.parents.get(key);
  return parent ? { kind: "member", ...parent } : usedInGrid(taken, key, grid);
}

/** Reserves the two classes of a grid with class shapes, unless an earlier grid has them. */
function reserveClasses(taken: Taken, grid: string): void {
  const { level, choice } = taken.grids.get(grid)!;
  if (!choice.classShapes) return;
  for (const direction of ["columns", "rows"] as const) {
    const cls = choice[direction].class;
    if (!taken.headings.has(cls)) taken.headings.set(cls, { grid, direction, level });
  }
}

/** Lets the grids of one level claim their parts and reserve their classes, in the order given; `taken.grids` already holds all of them. */
export function claimParts(taken: Taken, graph: GraphPart, owners: readonly string[]): void {
  const types = owners.length ? typesOf(graph.edges) : new Map<string, Set<string>>();
  for (const grid of owners) {
    const { level, choice } = taken.grids.get(grid)!;
    reserveClasses(taken, grid);
    for (const { key } of partsOf(graph, grid)) {
      const direction = directionOf(types.get(key), choice);
      const isClass = key === choice.columns.class || key === choice.rows.class; // a class is never a bar of its own grid (FR-7)
      if (direction && !isClass && !usedAs(taken, key, grid)) taken.claims.set(key, { grid, direction, level });
    }
  }
}
