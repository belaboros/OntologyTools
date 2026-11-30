// What is selected (spec 0002 FR-14, FR-17): several shapes, one edge, an element that is not
// drawn (from the details panel or the source), or the ontology itself. Edges are never part of
// a multi-selection (X-1).
import type { VisibleGraph } from "../model/index.ts";

export type Selection =
  | { kind: "nodes"; keys: string[] }
  | { kind: "edge"; key: string }
  | { kind: "element"; key: string }
  | { kind: "ontology" };

export function selectedNodeKeys(selection: Selection | undefined): string[] {
  return selection?.kind === "nodes" ? selection.keys : [];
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
  return selection;
}
