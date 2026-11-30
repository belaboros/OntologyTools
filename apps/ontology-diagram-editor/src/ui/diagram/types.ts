// Types shared by the diagram view's modules.
/** What a click in the diagram selects: shapes (spec 0002 FR-14) or one edge. */
export type DiagramSelection = { kind: "nodes"; keys: string[] } | { kind: "edge"; key: string } | undefined;
