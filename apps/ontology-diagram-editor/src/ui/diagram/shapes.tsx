// SVG shapes for nodes, frames, edges and arrow markers, drawn in the design guide's look (spec 0007
// FR-2 - FR-5). A selected shape or edge gets a selection outline on top, in the overlay layer, so an
// exported SVG never shows it.
import { frameLook, type DesignGuide, type EdgeLook, type FontSpec } from "../../guide/index.ts";
import { frameTypeLine, nodeLines, type Box, type DiagramEdge, type DiagramNode, type EdgeRoute, type Point } from "../../model/index.ts";
import { labelPosition, type FrameRules } from "../../layout/index.ts";
import { EDGE_HIT_BAND, edgeAttrs, FRAME_HIT_BAND, labelAttrs, markerId, selectionAttrs, shapeAttrs, textAttrs } from "./style.ts";

export const pathData = (points: readonly Point[]) => "M" + points.map(([x, y]) => `${x} ${y}`).join(" L");

/** Arrowhead paths in a 10 x 10 box with the tip at (10, 5). */
const ARROW_PATH = { triangle: "M0 0 L10 5 L0 10 Z", "hollow-triangle": "M1 1 L10 5 L1 9 Z", open: "M1 1 L10 5 L1 9" } as const;

function Marker({ look, background }: { look: EdgeLook; background: string }) {
  if (look.arrowhead === "none") return null;
  const filled = look.arrowhead === "triangle";
  // Stroke width in marker units, so the outline is as wide as the line on screen.
  const width = (look.width * 10) / look.arrowSize;
  return (
    <marker id={markerId(look)} data-arrowhead={look.arrowhead} viewBox="0 0 10 10" refX="10" refY="5" markerWidth={look.arrowSize} markerHeight={look.arrowSize} markerUnits="userSpaceOnUse" orient="auto-start-reverse">
      <path
        d={ARROW_PATH[look.arrowhead]}
        fill={filled ? look.color : look.arrowhead === "hollow-triangle" ? background : "none"}
        stroke={filled ? "none" : look.color}
        stroke-width={filled ? undefined : width}
        stroke-linejoin="round"
      />
    </marker>
  );
}

/** One marker per arrowhead shape, size and colour that the drawn edges use. */
export function Markers({ looks, guide }: { looks: readonly EdgeLook[]; guide: DesignGuide }) {
  const unique = new Map(looks.filter((l) => l.arrowhead !== "none").map((l) => [markerId(l), l]));
  return (
    <defs>
      {[...unique.values()].map((look) => (
        <Marker key={markerId(look)} look={look} background={guide.lines.label.halo.color} />
      ))}
    </defs>
  );
}

/** Baselines of one or two centred text lines in a box of height h. */
function lineYs(fonts: readonly FontSpec[], h: number): number[] {
  if (fonts.length < 2) return [h / 2];
  const [first, second] = fonts as [FontSpec, FontSpec];
  return [h / 2 - second.size * 0.6, h / 2 + first.size * 0.6];
}

export interface NodeShapeProps {
  node: DiagramNode;
  box: Box;
  selected: boolean;
  guide: DesignGuide;
  /** Drawn turned by -90° in its box, so it reads from bottom to top: the row class of a grid (spec 0022 FR-1). */
  turned?: boolean;
  onPointerDown?: (event: PointerEvent) => void;
}

/** A node (FR-2, FR-4): its outline in the guide's look, its name and (for classes and individuals) a second line. */
export function NodeShape({ node, box: placed, selected, guide, turned = false, onPointerDown }: NodeShapeProps) {
  const box = turned ? { ...placed, w: placed.h, h: placed.w } : placed;
  const transform = turned ? `translate(${placed.x} ${placed.y + placed.h}) rotate(-90)` : `translate(${placed.x} ${placed.y})`;
  const spec = guide.shapes[node.kind];
  const lines = nodeLines(node);
  const fonts = spec.text as readonly FontSpec[];
  const ys = lineYs(fonts.slice(0, lines.length), box.h);
  return (
    <g class={`node node-${node.kind}${selected ? " selected" : ""}`} data-key={node.key} transform={transform} onPointerDown={onPointerDown}>
      <title>{node.iri}</title>
      <rect class="node-box" width={box.w} height={box.h} {...shapeAttrs(spec, box)} />
      {lines.map((line, i) => (
        <text key={i} class={`node-line node-line-${i + 1}`} x={box.w / 2} y={ys[i]} {...textAttrs(fonts[i]!)}>
          {line}
        </text>
      ))}
      {selected ? <rect class="overlay selection-outline" width={box.w} height={box.h} pointer-events="none" {...selectionAttrs(guide, spec.outline, box)} /> : null}
    </g>
  );
}

export interface EdgeShapeProps {
  edge: DiagramEdge;
  route: EdgeRoute;
  selected: boolean;
  look: EdgeLook;
  guide: DesignGuide;
  onPointerDown?: (event: PointerEvent) => void;
  onLabelPointerDown?: (event: PointerEvent) => void;
}

/** An edge (FR-3, FR-5): line, arrowhead and label in its source shape's colour. */
export function EdgeShape({ edge, route, selected, look, guide, onPointerDown, onLabelPointerDown }: EdgeShapeProps) {
  const d = pathData(route.points);
  const [lx, ly] = labelPosition(route);
  const selection = guide.canvas.selection;
  return (
    <g class={`edge edge-${edge.kind}${selected ? " selected" : ""}`} data-key={edge.key}>
      <title>{edge.label ? `${edge.label} (${edge.predicate})` : edge.predicate}</title>
      <path class="hit" d={d} fill="none" stroke="transparent" stroke-width={EDGE_HIT_BAND} onPointerDown={onPointerDown} />
      <path class="route" d={d} {...edgeAttrs(look)} marker-end={look.arrowhead === "none" ? undefined : `url(#${markerId(look)})`} />
      {selected ? <path class="overlay selection-outline" d={d} fill="none" stroke={selection.color} stroke-width={selection.width} pointer-events="none" /> : null}
      {edge.label ? (
        <text class="edge-label" x={lx} y={ly} {...labelAttrs(guide.lines.label, look.color)} onPointerDown={onLabelPointerDown}>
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
  guide: DesignGuide;
  rules: FrameRules;
  /** Width of the label (wider line), for the label's hit box. */
  labelWidth: number;
  /** Viewport scale, so the border band is FRAME_HIT_BAND screen pixels wide. */
  scale: number;
  onPointerDown?: (event: PointerEvent) => void;
}

/** Top of the label band and the baselines of the two label lines, from the guide's frame values. */
function frameLabel(rules: FrameRules, box: Box): { top: number; name: number; type: number } {
  const top = rules.labelPosition === "top-left" ? 0 : box.h - rules.labelBand;
  return { top, name: top + Math.round(rules.labelBand * 0.35), type: top + Math.round(rules.labelBand * 0.75) };
}

/**
 * An owner drawn as a frame (spec 0006 FR-6): a box in the guide's frame look for the owner's kind, its name and type
 * line in the label band (spec 0007 FR-2). The whole frame takes pointer events, as a container in
 * draw.io (FR-11, idea Q31): the interior, the border band (which reaches a little outside the box)
 * and the label. Members and nested frames are drawn on top, so a press on them reaches them first.
 */
export function FrameShape({ node, box, selected, guide, rules, labelWidth, scale, onPointerDown }: FrameShapeProps) {
  const spec = frameLook(guide, node.kind);
  const label = frameLabel(rules, box);
  const rx = shapeAttrs(spec, box).rx;
  return (
    <g class={`frame frame-${node.kind}${selected ? " selected" : ""}`} data-key={node.key} transform={`translate(${box.x} ${box.y})`}>
      <title>{node.iri}</title>
      <rect class="frame-box" width={box.w} height={box.h} pointer-events="none" {...shapeAttrs(spec, box)} />
      <rect class="frame-hit hit" width={box.w} height={box.h} rx={rx} fill="transparent" stroke="transparent" stroke-width={FRAME_HIT_BAND / scale} pointer-events="all" onPointerDown={onPointerDown} />
      <rect class="frame-label-hit hit" x={rules.labelInset} y={label.top} width={labelWidth} height={rules.labelBand - 6} fill="transparent" onPointerDown={onPointerDown} />
      <text class="frame-name" x={rules.labelInset} y={label.name} {...textAttrs(spec.text[0])}>
        {node.label}
      </text>
      <text class="frame-type" x={rules.labelInset} y={label.type} {...textAttrs(spec.text[1])}>
        {frameTypeLine(node)}
      </text>
      {selected ? <rect class="overlay selection-outline" width={box.w} height={box.h} pointer-events="none" {...selectionAttrs(guide, spec.outline, box)} /> : null}
    </g>
  );
}
