// What is selected (spec 0002 FR-14, FR-17): several shapes, one edge, an element that is not
// drawn (from the details panel or the source), or the ontology itself. Edges are never part of
// a multi-selection (X-1).
import { frameOf, type DiagramEdge, type VisibleGraph } from "../model/index.ts";

/** The dot of a crossing grid, with the link chosen in the panel, if one is (spec 0021 FR-5). */
export interface CrossingSelection {
  kind: "crossing";
  grid: string;
  column: string;
  row: string;
  /** Key of an edge behind the dot. */
  link?: string;
}

export type Selection =
  | { kind: "nodes"; keys: string[] }
  | { kind: "edge"; key: string }
  | CrossingSelection
  | { kind: "element"; key: string }
  | { kind: "ontology" };

export function selectedNodeKeys(selection: Selection | undefined): string[] {
  return selection?.kind === "nodes" ? selection.keys : [];
}

function linksBehind(visible: VisibleGraph, { grid, column, row }: CrossingSelection): DiagramEdge[] {
  return frameOf(visible.frames, grid)?.grid?.crossings.find((c) => c.column === column && c.row === row)?.links ?? [];
}

/** The links of a selected dot that the source highlights: all of them, or only the chosen one. */
export function crossingLinks(visible: VisibleGraph, selection: Selection | undefined): DiagramEdge[] {
  if (selection?.kind !== "crossing") return [];
  return linksBehind(visible, selection).filter((e) => selection.link === undefined || e.key === selection.link);
}

/** A dot without links is gone; a chosen link that is gone is no longer chosen. */
function pruneCrossing(selection: CrossingSelection, visible: VisibleGraph): CrossingSelection | undefined {
  const { link, ...dot } = selection;
  const links = linksBehind(visible, selection);
  if (!links.length) return undefined;
  return link === undefined || links.some((e) => e.key === link) ? selection : dot;
}

/** The selection without the shapes and edges that are not visible; none when nothing is left. */
export function pruneSelection(selection: Selection | undefined, visible: VisibleGraph): Selection | undefined {
  if (selection?.kind === "nodes") {
    const shown = new Set(visible.nodes.map((n) => n.key));
    const keys = selection.keys.filter((k) => shown.has(k));
    if (!keys.length) return undefined;
    return keys.length === selection.keys.length ? selection : { kind: "nodes", keys };
  }
  if (selection?.kind === "edge") return visible.edges.some((e) => e.key === selection.key) ? selection : undefined;
  return selection?.kind === "crossing" ? pruneCrossing(selection, visible) : selection;
}
