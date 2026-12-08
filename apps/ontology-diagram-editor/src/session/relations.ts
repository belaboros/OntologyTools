// Links in words, for the frame and the grid section of the details panel.
import type { DiagramEdge } from "../model/index.ts";

/** An edge between the owner and another shape, in words from the owner's point of view. */
export function relation(edge: DiagramEdge, owner: string): string {
  const outgoing = edge.source === owner;
  if (edge.kind === "subclass") return outgoing ? "superclass" : "subclass";
  if (edge.kind === "type") return outgoing ? "type" : "instance";
  return outgoing ? `${edge.label} →` : `← ${edge.label}`;
}

/** The relations of `key` at the shown level, per other shape; drawn or hidden by a frame or grid. */
export function relationsOf(edges: readonly DiagramEdge[], key: string): Map<string, string[]> {
  const relations = new Map<string, string[]>();
  for (const e of edges) {
    const other = e.source === key ? e.target : e.target === key ? e.source : undefined;
    if (other === undefined || other === key) continue;
    relations.set(other, [...(relations.get(other) ?? []), relation(e, key)]);
  }
  return relations;
}
