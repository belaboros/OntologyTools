// Crossing grids (spec 0021, ADR-1015): what the user chose for one grid, and what it holds at a level.
// The parts of the column class are columns and those of the row class rows; both are called bars. Which
// parts a grid gets when several want them is decided in claims.ts.
import type { DiagramEdge, DiagramNode, Level } from "./graph.ts";
import { linksAt, type GraphPart, type LevelPart } from "./links.ts";

export type GridDirection = "columns" | "rows";

export interface GridAxis {
  class: string;
  /** Only if the user changed the order of this direction. */
  order?: string[];
}

export interface GridChoice {
  columns: GridAxis;
  rows: GridAxis;
  /** In which order the grids of one level were made; absent: 1. */
  rank?: number;
  /** The two classes are drawn in the grid (spec 0022); absent: their names stand there as grey text. */
  classShapes?: true;
}

/** A column and a row with at least one link between them; drawn as a dot. */
export interface Crossing {
  column: string;
  row: string;
  links: DiagramEdge[];
}

/** What a grid shows at a level. */
export interface GridPart {
  columnClass: string;
  rowClass: string;
  /** Bars in the order in which they are drawn. */
  columns: string[];
  rows: string[];
  crossings: Crossing[];
  /** The shapes of the two classes are the headings of the columns and the rows (spec 0022); absent: grey text. */
  classShapes?: true;
}

/** The classes drawn in the grid: the column class and the row class, or none with grey text. */
export const headingsOf = ({ classShapes, columnClass, rowClass }: GridPart): string[] => (classShapes ? [columnClass, rowClass] : []);

/** The other ends of the links of `key`. */
export function linkedTo(edges: readonly DiagramEdge[], key: string): Set<string> {
  const others = new Set<string>();
  for (const e of edges) {
    if (e.source === key) others.add(e.target);
    else if (e.target === key) others.add(e.source);
  }
  others.delete(key);
  return others;
}

/** The parts of `owner`: the individuals with a link to it. */
export function partsOf({ nodes, edges }: GraphPart, owner: string): DiagramNode[] {
  const linked = linkedTo(edges, owner);
  return nodes.filter((n) => n.kind === "individual" && linked.has(n.key));
}

/** Individual -> the classes that the ontology states as its types. */
export function typesOf(edges: readonly DiagramEdge[]): Map<string, Set<string>> {
  const types = new Map<string, Set<string>>();
  for (const e of edges) {
    if (e.kind !== "type") continue;
    const own = types.get(e.source) ?? new Set();
    types.set(e.source, own.add(e.target));
  }
  return types;
}

/** The direction of a part; a part of both classes is a column (FR-13). */
export function directionOf(types: ReadonlySet<string> | undefined, choice: GridChoice): GridDirection | undefined {
  if (types?.has(choice.columns.class)) return "columns";
  return types?.has(choice.rows.class) ? "rows" : undefined;
}

export interface GridClass {
  key: string;
  label: string;
  /** How many parts of the owner have this class. */
  parts: number;
}

/** The classes a grid of `owner` can use (FR-1): the visible classes of its parts, the most parts first, then by name. */
export function gridClasses(part: LevelPart, owner: string): GridClass[] {
  const types = typesOf(part.edges);
  const counts = new Map<string, number>();
  for (const { key } of partsOf(part, owner)) {
    for (const type of types.get(key) ?? []) if (type !== owner) counts.set(type, (counts.get(type) ?? 0) + 1);
  }
  const classes = part.nodes.flatMap((n) => (counts.has(n.key) ? [{ key: n.key, label: n.label, parts: counts.get(n.key)! }] : []));
  return classes.sort((a, b) => b.parts - a.parts || a.label.localeCompare(b.label, "en") || (a.key < b.key ? -1 : 1));
}

const other = (direction: GridDirection): GridDirection => (direction === "columns" ? "rows" : "columns");

/** The choice with class shapes, or with grey text. */
export function withClassShapes({ classShapes: _, ...grey }: GridChoice, on: boolean): GridChoice {
  return on ? { ...grey, classShapes: true } : grey;
}

/** The choice with another class for one direction; the class of the other direction swaps the two (FR-2). */
export function withAxisClass(choice: GridChoice, direction: GridDirection, cls: string): GridChoice {
  if (choice[direction].class === cls) return choice;
  if (choice[other(direction)].class === cls) return { ...choice, columns: choice.rows, rows: choice.columns };
  return { ...choice, [direction]: { class: cls } };
}

/** A new order of the shown columns and rows of a grid. */
export interface GridOrder {
  owner: string;
  columns: string[];
  rows: string[];
}

/** The order to store when the `shown` entries get the order `next`. What is stored but not shown now, such as a part in a frame, keeps its place. */
export function mergedOrder(stored: readonly string[] = [], shown: readonly string[], next: readonly string[]): string[] {
  const isShown = new Set(next);
  const queue = [...next];
  return [...new Set([...stored, ...shown])].map((key) => (isShown.has(key) ? queue.shift()! : key));
}

export const withAxisOrder = (choice: GridChoice, direction: GridDirection, order: string[]): GridChoice => ({ ...choice, [direction]: { class: choice[direction].class, order } });

/** Position in the ontology (FR-9): the closed list of the class, then where a part first is a subject in the file. */
function ontologyRank(graph: GraphPart, cls: string): (key: string) => number {
  const order = [...new Set([...(graph.closedLists?.get(cls) ?? []), ...(graph.ranges?.keys() ?? [])])];
  const ranks = new Map(order.map((key, i) => [key, i]));
  return (key) => ranks.get(key) ?? order.length;
}

/** Bars of one direction in order: the user's order, then those of the defining level, then the rest. */
function inOrder(graph: GraphPart, axis: GridAxis, bars: readonly string[], atDefiningLevel: ReadonlySet<string>): string[] {
  const chosen = (axis.order ?? []).filter((key) => bars.includes(key));
  const rank = ontologyRank(graph, axis.class);
  const late = (key: string) => (atDefiningLevel.has(key) ? 0 : 1);
  const rest = bars.filter((key) => !chosen.includes(key));
  rest.sort((a, b) => late(a) - late(b) || rank(a) - rank(b) || (a < b ? -1 : 1));
  return [...chosen, ...rest];
}

function crossingsOf(edges: readonly DiagramEdge[], columns: readonly string[], rows: readonly string[]): Crossing[] {
  const [isColumn, isRow] = [new Set(columns), new Set(rows)];
  const crossings = new Map<string, Crossing>();
  for (const e of edges) {
    const [column, row] = isColumn.has(e.source) ? [e.source, e.target] : [e.target, e.source];
    if (!isColumn.has(column) || !isRow.has(row)) continue;
    const key = `${column} ${row}`;
    const crossing = crossings.get(key) ?? { column, row, links: [] };
    crossing.links.push(e);
    crossings.set(key, crossing);
  }
  return columns.flatMap((column) => rows.flatMap((row) => crossings.get(`${column} ${row}`) ?? []));
}

export interface ShownGrid {
  owner: string;
  choice: GridChoice;
  definedAt: Level;
  /** Every part the grid claims, at any level, with its direction. */
  claimed: ReadonlyMap<string, GridDirection>;
}

/** The content of a grid at a level: the claimed parts that are visible and linked there. */
export function gridPart(graph: GraphPart, part: LevelPart, { owner, choice, definedAt, claimed }: ShownGrid): GridPart {
  const bars = partsOf(part, owner).flatMap((n) => (claimed.has(n.key) ? [n.key] : []));
  const early = new Set(partsOf(linksAt(graph, definedAt), owner).map((n) => n.key));
  const along = (direction: GridDirection) => inOrder(graph, choice[direction], bars.filter((key) => claimed.get(key) === direction), early);
  const [columns, rows] = [along("columns"), along("rows")];
  const grid: GridPart = { columnClass: choice.columns.class, rowClass: choice.rows.class, columns, rows, crossings: crossingsOf(part.edges, columns, rows) };
  return choice.classShapes ? { ...grid, classShapes: true } : grid;
}
