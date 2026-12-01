// SVG shapes for nodes, frames, edges and arrow markers.
import { frameTypeLine, type Box, type DiagramEdge, type DiagramNode, type EdgeRoute, type Point } from "../../model/index.ts";
import { FRAME_LABEL_INSET, labelPosition } from "../../layout/index.ts";
import { EXTERNAL_DASH, FRAME_HIT_BAND, FRAME_RADIUS, NODE_RADIUS } from "./style.ts";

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

export interface FrameShapeProps {
  node: DiagramNode;
  box: Box;
  selected: boolean;
  /** Width of the label (wider line), for the label's hit box. */
  labelWidth: number;
  /** Viewport scale, so the border band is FRAME_HIT_BAND screen pixels wide. */
  scale: number;
  onPointerDown?: (event: PointerEvent) => void;
}

/**
 * An owner drawn as a frame (spec 0006 FR-6): a rounded box, its name and type line at the
 * bottom-left. The whole frame takes pointer events, as a container in draw.io (FR-11, idea Q31):
 * the interior, the border band (which reaches a little outside the box) and the label. Members and
 * nested frames are drawn on top, so a press on them reaches them first.
 */
export function FrameShape({ node, box, selected, labelWidth, scale, onPointerDown }: FrameShapeProps) {
  return (
    <g class={`frame frame-${node.kind}${selected ? " selected" : ""}`} data-key={node.key} transform={`translate(${box.x} ${box.y})`}>
      <title>{node.iri}</title>
      <rect class="frame-box" width={box.w} height={box.h} rx={FRAME_RADIUS} pointer-events="none" />
      <rect class="frame-hit hit" width={box.w} height={box.h} rx={FRAME_RADIUS} fill="transparent" stroke="transparent" stroke-width={FRAME_HIT_BAND / scale} pointer-events="all" onPointerDown={onPointerDown} />
      <rect class="frame-label-hit hit" x={FRAME_LABEL_INSET} y={box.h - 40} width={labelWidth} height={34} fill="transparent" onPointerDown={onPointerDown} />
      <text class="frame-name" x={FRAME_LABEL_INSET} y={box.h - 26}>
        {node.label}
      </text>
      <text class="frame-type" x={FRAME_LABEL_INSET} y={box.h - 10}>
        {frameTypeLine(node)}
      </text>
    </g>
  );
}
