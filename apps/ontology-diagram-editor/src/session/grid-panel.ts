// What the details panel shows about crossing grids (spec 0021 FR-1, FR-2, FR-5, FR-6, FR-9, FR-11 - FR-13; spec 0022
// FR-3, FR-5, FR-7, FR-10):
// for one selected shape whether it can be converted, and for a grid its classes, bars, hidden links, dots and
// the parts that are missing; for a selected dot the links behind it. The panel only draws this.
import { classInUse, frameOf, gridClasses, gridDefinedAt, headingsOf, linksAt, partsOf, takenAt, typesOf, usedAs, type DiagramGraph, type GridClass, type GridPart, type LevelPart, type Taken, type Use } from "../model/index.ts";
import { classUseText } from "./banners.ts";
import { takenHere } from "./choose.ts";
import { arrangedReason, definedElsewhere, offer, type Offer } from "./reasons.ts";
import { relationsOf } from "./relations.ts";
import { selectedNodeKeys } from "./selection.ts";
import { visibleAt, type SessionState } from "./state.ts";

export interface PanelBar {
  key: string;
  label: string;
  /** Whether it can be moved one place earlier, and later. */
  earlier: boolean;
  later: boolean;
}

export interface PanelCrossing {
  column: string;
  row: string;
  label: string;
}

export interface GridPanel {
  key: string;
  isGrid: boolean;
  convert: Offer;
  /** The classes on offer, most parts first, then by name. */
  classes: GridClass[];
  /** The chosen classes of a grid, or the preselected ones. */
  columns?: string;
  rows?: string;
  /** Whether classes and order can be changed at the shown level. */
  edit: Offer;
  /** Only for a grid: whether it shows class shapes or grey text, and whether that can be changed here. */
  classShapes?: Offer & { on: boolean };
  bars: { columns: PanelBar[]; rows: PanelBar[] };
  /** The links between the owner and its bars and headings, in words. */
  hiddenLinks: string[];
  crossings: PanelCrossing[];
  /** Parts that are no bars, and parts of both classes. */
  notes: string[];
}

export interface CrossingPanel {
  dot: { grid: string; column: string; row: string };
  title: string;
  gridLabel: string;
  links: { key: string; label: string; chosen: boolean }[];
}

type Label = (key: string) => string;

function labelsOf(graph: DiagramGraph): Label {
  const labels = new Map(graph.nodes.map((n) => [n.key, n.label]));
  return (key) => labels.get(key) ?? key;
}

/** "a C", "an R", "an Environment": also for a single letter, as it is read. */
const withArticle = (name: string) => `${/^(?:[AEIOUaeiou]|[FHLMNRSX](?![A-Za-z]))/.test(name) ? "an" : "a"} ${name}`;

function tooFewClasses(classes: readonly GridClass[], name: string): string | undefined {
  if (classes.length >= 2) return undefined;
  return `A grid needs parts of two classes; ${name} has ${classes[0] ? `parts of ${classes[0].label} only` : "none"}.`;
}

function shapePanel(state: SessionState, key: string, classes: GridClass[], label: Label): GridPanel {
  const isFrame = takenHere(state)?.made.has(key);
  const reason = isFrame ? `${label(key)} is a frame.` : (arrangedReason(state, key, label) ?? tooFewClasses(classes, label(key)));
  const [columns, rows] = classes;
  return {
    key,
    isGrid: false,
    convert: offer(reason),
    classes,
    ...(columns && { columns: columns.key }),
    ...(rows && { rows: rows.key }),
    edit: offer(reason),
    bars: { columns: [], rows: [] },
    hiddenLinks: [],
    crossings: [],
    notes: [],
  };
}

function whereItIs(use: Use, label: Label): string {
  if (!("owner" in use)) return `it is a ${use.kind}`;
  return `it is in the ${use.kind === "member" ? "frame" : "grid"} ${label(use.owner)}`;
}

/** FR-12, FR-13: every part of the two classes that is not where one would look for it. */
function notesOf(part: LevelPart, taken: Taken, owner: string, grid: GridPart, label: Label): string[] {
  const types = typesOf(part.edges);
  const bars = new Set([...grid.columns, ...grid.rows]);
  const classes = [grid.columnClass, grid.rowClass];
  return partsOf(part, owner).flatMap(({ key }) => {
    const own = classes.filter((cls) => types.get(key)?.has(cls));
    if (bars.has(key)) return own.length === 2 ? [`${label(key)} is ${own.map((cls) => withArticle(label(cls))).join(" and ")}; it is drawn as a column.`] : [];
    const use = own.length ? usedAs(taken, key, owner) : undefined;
    return use ? [`${label(key)} is not in the grid: ${whereItIs(use, label)}.`] : [];
  });
}

/** The classes on offer, and those of the grid that have no parts left (FR-16). */
const withChosen = (classes: GridClass[], grid: GridPart, label: Label): GridClass[] => [
  ...classes,
  ...[grid.columnClass, grid.rowClass].filter((cls) => !classes.some((c) => c.key === cls)).map((key) => ({ key, label: label(key), parts: 0 })),
];

const crossingLabel = (label: Label, { column, row }: { column: string; row: string }) => `${label(row)} × ${label(column)}`;

/** Why the grid can't have class shapes: something uses one of the classes, at whatever level. */
function classReason(state: SessionState, graph: DiagramGraph, key: string, grid: GridPart, label: Label): string | undefined {
  const taken = takenAt(graph, state.frames, 4);
  const use = classInUse(taken, key, [grid.columnClass, grid.rowClass]);
  return use && `${classUseText(use, taken, label)}.`;
}

function panelOfGrid(state: SessionState, graph: DiagramGraph, key: string, grid: GridPart, label: Label): GridPanel {
  const part = linksAt(graph, state.level);
  const edit = offer(definedElsewhere(state, gridDefinedAt(state.frames, key)));
  const bars = (keys: readonly string[]): PanelBar[] => keys.map((bar, i) => ({ key: bar, label: label(bar), earlier: edit.enabled && i > 0, later: edit.enabled && i < keys.length - 1 }));
  const relations = relationsOf(part.edges, key);
  const taken = takenHere(state);
  return {
    key,
    isGrid: true,
    convert: edit,
    classes: withChosen(gridClasses(part, key), grid, label),
    columns: grid.columnClass,
    rows: grid.rowClass,
    edit,
    classShapes: { on: grid.classShapes === true, ...(edit.enabled ? offer(classReason(state, graph, key, grid, label)) : edit) },
    bars: { columns: bars(grid.columns), rows: bars(grid.rows) },
    hiddenLinks: [...grid.columns, ...grid.rows, ...headingsOf(grid)].flatMap((member) => (relations.get(member) ?? []).map((words) => `${words} ${label(member)}`)),
    crossings: grid.crossings.map(({ column, row }) => ({ column, row, label: crossingLabel(label, { column, row }) })),
    notes: taken ? notesOf(part, taken, key, grid, label) : [],
  };
}

export function gridPanel(state: SessionState): GridPanel | undefined {
  const [key, ...more] = selectedNodeKeys(state.selection);
  if (!state.graph || key === undefined || more.length) return undefined;
  const part = linksAt(state.graph, state.level);
  if (!part.nodes.some((n) => n.key === key)) return undefined;
  const label = labelsOf(state.graph);
  const grid = frameOf(visibleAt(state).frames, key)?.grid;
  return grid ? panelOfGrid(state, state.graph, key, grid, label) : shapePanel(state, key, gridClasses(part, key), label);
}

/** The links behind the selected dot. */
export function crossingPanel(state: SessionState): CrossingPanel | undefined {
  const selection = state.selection;
  if (!state.graph || selection?.kind !== "crossing") return undefined;
  const { grid, column, row, link } = selection;
  const crossing = frameOf(visibleAt(state).frames, grid)?.grid?.crossings.find((c) => c.column === column && c.row === row);
  if (!crossing) return undefined;
  const label = labelsOf(state.graph);
  return {
    dot: { grid, column, row },
    title: crossingLabel(label, crossing),
    gridLabel: label(grid),
    links: crossing.links.map((e) => ({ key: e.key, label: `${label(e.source)} ${e.label || e.kind} → ${label(e.target)}`, chosen: e.key === link })),
  };
}
