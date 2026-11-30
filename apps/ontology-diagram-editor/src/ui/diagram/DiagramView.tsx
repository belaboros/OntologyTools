// The diagram pane: renders a graph with its layout as SVG (spec 0001 FR-4 – FR-9) on an unbounded,
// gridded canvas (spec 0002 X-10, FR-24), and turns draw.io-style gestures into selection, layout
// edits, zoom and pan (spec 0001 FR-11 – FR-13, FR-23; spec 0002 FR-13 – FR-18, FR-22 – FR-24).
import type { JSX } from "preact";
import type { DiagramGraph, EdgeRoute, Layout } from "../../model/index.ts";
import { isMac, useGestures, type PressTarget } from "./gestures.ts";
import { applyKey, keyCommand } from "./keys.ts";
import { useWheel } from "./use-wheel.ts";
import { EdgeShape, Markers, NodeShape } from "./shapes.tsx";
import { GRID_SIZE, type Guide } from "./snap.ts";
import { SVG_STYLE } from "./style.ts";
import type { DiagramSelection } from "./types.ts";
import { IDENTITY, type Viewport } from "./viewport.ts";

export type { DiagramSelection };

export interface DiagramViewProps {
  /** The visible graph (visibleGraph of the shown level). */
  graph: Pick<DiagramGraph, "nodes" | "edges">;
  layout: Layout;
  selection?: DiagramSelection;
  viewport?: Viewport | undefined;
  onSelect: (selection: DiagramSelection) => void;
  /** Commits one layout edit (one undo step). */
  onEdit: (edit: (layout: Layout) => Layout) => void;
  onViewport?: ((viewport: Viewport) => void) | undefined;
  /** Shown instead of the diagram when there is nothing to draw. */
  emptyMessage?: string | undefined;
  /** Receives the <svg> element, e.g. for export. */
  svgRef?: { current: SVGSVGElement | null } | undefined;
  /** Copy for draw.io: Cmd/Ctrl+C on the focused diagram, not while a drag is in progress (spec 0003 FR-7). */
  onCopy?: (() => void) | undefined;
  /** macOS key conventions (Cmd toggles, Ctrl+click pans); detected from the browser by default. */
  mac?: boolean | undefined;
}

type Start = (target: PressTarget, event: PointerEvent) => void;

/** Invisible wide strokes over each segment of the selected edge, for dragging it sideways. */
function SegmentHandles({ edgeKey, route, start }: { edgeKey: string; route: EdgeRoute; start: Start }) {
  const handles: JSX.Element[] = [];
  for (let i = 0; i + 1 < route.points.length; i++) {
    const [x1, y1] = route.points[i]!;
    const [x2, y2] = route.points[i + 1]!;
    const horizontal = y1 === y2;
    handles.push(
      <line
        key={i}
        class={`segment-handle ${horizontal ? "horizontal" : "vertical"}`}
        data-index={i}
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke="rgba(37, 99, 235, 0.25)"
        stroke-width="8"
        style={{ cursor: horizontal ? "ns-resize" : "ew-resize" }}
        onPointerDown={(e) => start({ kind: "segment", key: edgeKey, index: i, horizontal }, e)}
      />,
    );
  }
  // End handles on top, where draw.io shows its terminal handles: they keep the edge selected and
  // never drag, since an edge's ends stay attached to their shapes (spec 0002 X-2).
  for (const [x, y] of [route.points[0]!, route.points.at(-1)!]) {
    handles.push(<circle key={`end ${x} ${y}`} class="end-handle" cx={x} cy={y} r="5" fill="#ffffff" stroke="#2563eb" stroke-width="1.5" onPointerDown={(e) => start({ kind: "edge", key: edgeKey }, e)} />);
  }
  return <g class="overlay handles">{handles}</g>;
}

/** draw.io's default grid: a line every grid step, a stronger one every fourth; hidden when too dense. */
function GridPattern({ viewport }: { viewport: Viewport }) {
  const minor = GRID_SIZE * viewport.scale >= 4;
  const major = GRID_SIZE * 4;
  return (
    <defs class="overlay">
      <pattern id="ode-grid" width={major} height={major} patternUnits="userSpaceOnUse" patternTransform={`translate(${viewport.tx} ${viewport.ty}) scale(${viewport.scale})`}>
        {minor ? <path d={[1, 2, 3].map((i) => `M${i * GRID_SIZE} 0V${major}M0 ${i * GRID_SIZE}H${major}`).join("")} stroke="#ececec" stroke-width={1 / viewport.scale} fill="none" /> : null}
        <path d={`M0 0V${major}M0 0H${major}`} stroke="#dcdcdc" stroke-width={1 / viewport.scale} fill="none" />
      </pattern>
    </defs>
  );
}

function Guides({ guides, scale }: { guides: readonly Guide[]; scale: number }) {
  return (
    <g class="overlay guides">
      {guides.map((g, i) => (
        <line key={i} class="guide" x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} stroke="#0d6efd" stroke-width={1 / scale} stroke-dasharray={`${3 / scale} ${3 / scale}`} />
      ))}
    </g>
  );
}

type Gestures = ReturnType<typeof useGestures>;

const selectedKeysOf = (s: DiagramSelection): string[] => (s?.kind === "nodes" ? s.keys : s?.kind === "edge" ? [s.key] : []);

interface ContentProps {
  graph: DiagramViewProps["graph"];
  layout: Layout;
  selection: DiagramSelection;
  gestures: Gestures;
}

function Edges({ graph, layout, selection, gestures }: ContentProps) {
  const selected = new Set(selectedKeysOf(selection));
  return (
    <g class="edges">
      {graph.edges.map((edge) => {
        const route = layout.edges[edge.key];
        if (!route) return null;
        return (
          <EdgeShape
            key={edge.key}
            edge={edge}
            route={route}
            selected={selected.has(edge.key)}
            onPointerDown={(e) => gestures.start({ kind: "edge", key: edge.key }, e)}
            onLabelPointerDown={(e) => gestures.start({ kind: "label", key: edge.key }, e)}
          />
        );
      })}
    </g>
  );
}

function Nodes({ graph, layout, selection, gestures }: ContentProps) {
  const selected = new Set(selectedKeysOf(selection));
  return (
    <g class="nodes">
      {graph.nodes.map((node) => {
        const box = layout.nodes[node.key];
        if (!box) return null;
        return <NodeShape key={node.key} node={node} box={box} selected={selected.has(node.key)} onPointerDown={(e) => gestures.start({ kind: "node", key: node.key }, e)} />;
      })}
    </g>
  );
}

/** Segment handles of the selected edge and the alignment guides of a drag. */
function Overlays({ layout, selection, gestures, scale }: ContentProps & { scale: number }) {
  const edge = selection?.kind === "edge" ? selection.key : undefined;
  const route = edge ? layout.edges[edge] : undefined;
  return (
    <>
      {edge && route ? <SegmentHandles edgeKey={edge} route={route} start={gestures.start} /> : null}
      {gestures.guides?.length ? <Guides guides={gestures.guides} scale={scale} /> : null}
    </>
  );
}

function Rubberband({ band }: { band: Gestures["rubberband"] }) {
  return band ? <rect class="overlay rubberband" x={band.x} y={band.y} width={band.w} height={band.h} fill="rgba(51, 153, 255, 0.15)" stroke="#3399ff" /> : null;
}

export function DiagramView(props: DiagramViewProps) {
  const { graph, selection, viewport = IDENTITY, onSelect, svgRef } = props;
  const mac = props.mac ?? isMac();
  const drawOrder = graph.nodes.map((n) => n.key);
  const gestures = useGestures({
    layout: props.layout,
    viewport,
    selection,
    drawOrder,
    mac,
    onEdit: props.onEdit,
    onSelect,
    onViewport: props.onViewport,
  });
  const wheel = useWheel({ viewport, onViewport: props.onViewport, space: gestures.space });
  const setSvg = (el: SVGSVGElement | null) => {
    wheel.svg.current = el;
    if (svgRef) svgRef.current = el;
  };
  if (!graph.nodes.length) return <div class="diagram-empty">{props.emptyMessage ?? "Nothing to draw: this ontology has no classes or individuals."}</div>;
  const content: ContentProps = { graph, layout: gestures.preview ?? props.layout, selection, gestures };
  const onKeyDown = (e: KeyboardEvent) => {
    const cmd = keyCommand(e, mac);
    if (!cmd) return;
    e.preventDefault();
    if (cmd.type === "copy") {
      if (!gestures.dragging()) props.onCopy?.();
    } else applyKey(cmd, { layout: props.layout, selection, drawn: drawOrder, onEdit: props.onEdit, onSelect });
  };
  return (
    <svg class="diagram" ref={setSvg} onWheel={wheel.onWheel} xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" tabindex={0} onKeyDown={onKeyDown} onContextMenu={(e) => e.preventDefault()}>
      <style>{SVG_STYLE}</style>
      <Markers />
      <GridPattern viewport={viewport} />
      <rect class="background overlay" width="100%" height="100%" fill="url(#ode-grid)" onPointerDown={(e) => gestures.start({ kind: "background" }, e)} />
      <g class="viewport" transform={`translate(${viewport.tx} ${viewport.ty}) scale(${viewport.scale})`}>
        <Edges {...content} />
        <Nodes {...content} />
        <Overlays {...content} scale={viewport.scale} />
      </g>
      <Rubberband band={gestures.rubberband} />
    </svg>
  );
}
