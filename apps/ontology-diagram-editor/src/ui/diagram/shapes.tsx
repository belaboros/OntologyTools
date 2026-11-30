// SVG shapes for nodes, edges and arrow markers.
import type { Box, DiagramEdge, DiagramNode, EdgeRoute, Point } from "../../model/index.ts";
import { labelPosition } from "../../layout/index.ts";
import { EXTERNAL_DASH, NODE_RADIUS } from "./style.ts";

export const pathData = (points: readonly Point[]) => "M" + points.map(([x, y]) => `${x} ${y}`).join(" L");

export function Markers() {
  return (
    <defs>
      <marker id="ode-triangle" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="12" markerHeight="12" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
        <path d="M1 1 L11 6 L1 11 Z" fill="white" stroke="#1e293b" stroke-width="1.4" />
      </marker>
      <marker id="ode-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="10" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
        <path d="M1 1 L9 5 L1 9" fill="none" stroke="#475569" stroke-width="1.4" />
      </marker>
    </defs>
  );
}

export interface NodeShapeProps {
  node: DiagramNode;
  box: Box;
  selected: boolean;
  onPointerDown?: (event: PointerEvent) => void;
}

export function NodeShape({ node, box, selected, onPointerDown }: NodeShapeProps) {
  const cls = `node node-${node.kind}${selected ? " selected" : ""}`;
  return (
    <g class={cls} data-key={node.key} transform={`translate(${box.x} ${box.y})`} onPointerDown={onPointerDown}>
      <title>{node.iri}</title>
      <rect width={box.w} height={box.h} rx={NODE_RADIUS[node.kind] || undefined} stroke-dasharray={node.kind === "external" ? EXTERNAL_DASH : undefined} />
      <text x={box.w / 2} y={box.h / 2}>
        {node.label}
      </text>
    </g>
  );
}

export interface EdgeShapeProps {
  edge: DiagramEdge;
  route: EdgeRoute;
  selected: boolean;
  onPointerDown?: (event: PointerEvent) => void;
  onLabelPointerDown?: (event: PointerEvent) => void;
}

export function EdgeShape({ edge, route, selected, onPointerDown, onLabelPointerDown }: EdgeShapeProps) {
  const d = pathData(route.points);
  const [lx, ly] = labelPosition(route);
  const marker = edge.kind === "subclass" ? "url(#ode-triangle)" : "url(#ode-arrow)";
  return (
    <g class={`edge edge-${edge.kind}${selected ? " selected" : ""}`} data-key={edge.key}>
      <title>{edge.label ? `${edge.label} (${edge.predicate})` : edge.predicate}</title>
      <path class="hit" d={d} fill="none" stroke="transparent" stroke-width="10" onPointerDown={onPointerDown} />
      <path class="route" d={d} marker-end={marker} />
      {edge.label ? (
        <text class="edge-label" x={lx} y={ly} onPointerDown={onLabelPointerDown}>
          {edge.label}
        </text>
      ) : null}
    </g>
  );
}
