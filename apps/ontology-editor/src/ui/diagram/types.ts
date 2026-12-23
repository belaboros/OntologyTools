// Types shared by the diagram view's modules.
/** The dot where a column and a row of a grid cross (spec 0021 FR-5). */
export interface CrossingKey {
  grid: string;
  column: string;
  row: string;
}

/** What a click in the diagram selects: shapes (spec 0002 FR-14), one edge or one dot of a grid. */
export type DiagramSelection = { kind: "nodes"; keys: string[] } | { kind: "edge"; key: string } | ({ kind: "crossing" } & CrossingKey) | undefined;
