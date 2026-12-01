// The draw.io style of every node and edge kind (spec 0003 FR-12), as in the style table of
// drawio-paste-reference.md. Later keys win in draw.io, so per-kind keys follow the common ones.
import type { EdgeKind, NodeKind } from "../model/index.ts";

/** Fixed connection points of a connector, as fractions of its end shapes' boxes. */
export interface ExitEntry {
  exitX: number;
  exitY: number;
  entryX: number;
  entryY: number;
}

const COMMON_VERTEX = "html=0;whiteSpace=nowrap;align=center;verticalAlign=middle;fontSize=13;fontColor=#0f172a;strokeWidth=1.5;";
const COMMON_EDGE = "edgeStyle=orthogonalEdgeStyle;rounded=0;html=0;strokeWidth=1.4;strokeColor=#475569;endArrow=open;endFill=0;endSize=8;startArrow=none;";

/** The style table: common part plus the keys of each kind. */
export const DRAWIO_STYLES = {
  vertex: COMMON_VERTEX,
  nodes: {
    class: "rounded=0;fillColor=#ffffff;strokeColor=#334155;",
    individual: "rounded=1;absoluteArcSize=1;arcSize=24;fillColor=#fef3c7;strokeColor=#92400e;",
    external: "rounded=1;absoluteArcSize=1;arcSize=8;fillColor=#f8fafc;strokeColor=#64748b;dashed=1;dashPattern=6 4;fixDash=1;fontStyle=2;fontColor=#475569;",
  } satisfies Record<NodeKind, string>,
  edge: COMMON_EDGE,
  edges: {
    subclass: "strokeColor=#1e293b;endArrow=block;endFill=0;endSize=10;",
    type: "dashed=1;dashPattern=4 3;fixDash=1;",
    property: "",
    some: "",
    only: "",
    assertion: "",
    value: "",
  } satisfies Record<EdgeKind, string>,
  edgeLabel: "edgeLabel;html=0;fontSize=11;fontColor=#1e3a8a;labelBackgroundColor=#ffffff;align=center;verticalAlign=middle;",
} as const;

export const EDGE_LABEL_STYLE = DRAWIO_STYLES.edgeLabel;

export const vertexStyle = (kind: NodeKind): string => DRAWIO_STYLES.vertex + DRAWIO_STYLES.nodes[kind];

export function edgeStyle(kind: EdgeKind, ends: ExitEntry): string {
  const points = `exitX=${ends.exitX};exitY=${ends.exitY};exitPerimeter=0;entryX=${ends.entryX};entryY=${ends.entryY};entryPerimeter=0;`;
  return DRAWIO_STYLES.edge + DRAWIO_STYLES.edges[kind] + points;
}

/**
 * A frame (spec 0006 FR-13, plan 0006): a draw.io container in the editor's frame style, with the
 * label (name and type line) at the bottom-left.
 */
export const FRAME_STYLE =
  "rounded=1;absoluteArcSize=1;arcSize=16;container=1;collapsible=0;recursiveResize=0;html=0;whiteSpace=wrap;fillColor=#eff6ff;strokeColor=#3b82f6;strokeWidth=1.5;align=left;verticalAlign=bottom;spacingLeft=12;spacingBottom=6;fontSize=13;fontColor=#0f172a;";
