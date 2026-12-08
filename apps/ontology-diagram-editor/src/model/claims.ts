// Which shape belongs to what (spec 0021 FR-12, ADR-1015): a settled grid claims the parts of its two
// classes for every level from its own up, unless a part is already a frame, a grid, a member of a frame
// or a bar of an earlier grid. Claims are computed from the settled choices, never stored.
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
  grids: Map<string, DefinedGrid>;
  /** Bar -> its grid. */
  claims: Map<string, Claim>;
}

export const nothingTaken = (): Taken => ({ made: new Map(), parents: new Map(), grids: new Map(), claims: new Map() });

/** Why a part of the two classes is not a bar of a grid. */
export type NoBar = { kind: "frame" } | { kind: "grid" } | { kind: "member"; owner: string } | { kind: "bar"; grid: string };

export function whyNoBar(taken: Taken, part: string, grid: string): NoBar | undefined {
  if (taken.made.has(part)) return { kind: "frame" };
  if (taken.grids.has(part)) return { kind: "grid" };
  const parent = taken.parents.get(part);
  if (parent) return { kind: "member", owner: parent.owner };
  const claim = taken.claims.get(part);
  return claim && claim.grid !== grid ? { kind: "bar", grid: claim.grid } : undefined;
}

/** Lets the grids of one level claim their parts, in the order given; `taken.grids` already holds all of them. */
export function claimParts(taken: Taken, graph: GraphPart, owners: readonly string[]): void {
  const types = owners.length ? typesOf(graph.edges) : new Map<string, Set<string>>();
  for (const grid of owners) {
    const { level, choice } = taken.grids.get(grid)!;
    for (const { key } of partsOf(graph, grid)) {
      const direction = directionOf(types.get(key), choice);
      const isClass = key === choice.columns.class || key === choice.rows.class; // the classes stay outside (FR-7)
      if (direction && !isClass && !whyNoBar(taken, key, grid)) taken.claims.set(key, { grid, direction, level });
    }
  }
}
