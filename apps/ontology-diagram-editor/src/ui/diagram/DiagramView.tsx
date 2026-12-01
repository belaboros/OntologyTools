// The diagram pane: renders a graph with its layout as SVG (spec 0001 FR-4 – FR-9) on an unbounded,
// gridded canvas (spec 0002 X-10, FR-24), and turns draw.io-style gestures into selection, layout
// edits, zoom and pan (spec 0001 FR-11 – FR-13, FR-23; spec 0002 FR-13 – FR-18, FR-22 – FR-24).
import type { JSX } from "preact";
import { useMemo } from "preact/hooks";
import { EMPTY_FRAME_TREE, type DiagramGraph, type EdgeRoute, type FrameTree, type Layout } from "../../model/index.ts";
import { frameContext, type FrameContext, type FrameHandle } from "../../layout/index.ts";
import { canvasMeasurer } from "./browser.ts";
import { isMac, useGestures, type PressTarget } from "./gestures.ts";
import { applyKey, keyCommand } from "./keys.ts";
import { useWheel } from "./use-wheel.ts";
import { EdgeShape, FrameShape, Markers, NodeShape } from "./shapes.tsx";
import { GRID_SIZE, type Guide } from "./snap.ts";
import { SVG_STYLE } from "./style.ts";
import type { DiagramSelection } from "./types.ts";
import { IDENTITY, type Viewport } from "./viewport.ts";

export type { DiagramSelection };

export interface DiagramViewProps {
  /** The visible graph (visibleGraph of the shown level), with its frames (spec 0006). */
  graph: Pick<DiagramGraph, "nodes" | "edges"> & { frames?: FrameTree };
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
  frames: FrameContext;
}

/** Frames behind edges and nodes, outer first, so a nested frame lies on its parent (spec 0006 FR-6). */
function Frames({ graph, layout, selection, gestures, frames, scale }: ContentProps & { scale: number }) {
  const selected = new Set(selectedKeysOf(selection));
  const byKey = new Map(graph.nodes.map((n) => [n.key, n]));
  return (
    <g class="frames">
      {frames.tree.frames.map(({ key }) => {
        const node = byKey.get(key);
        const box = layout.nodes[key];
        if (!node || !box) return null;
        const start = (e: PointerEvent) => gestures.start({ kind: "node", key }, e);
        return <FrameShape key={key} node={node} box={box} selected={selected.has(key)} labelWidth={frames.labelWidth(key)} scale={scale} onPointerDown={start} />;
      })}
    </g>
  );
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

function Nodes({ graph, layout, selection, gestures, frames }: ContentProps) {
  const selected = new Set(selectedKeysOf(selection));
  const isFrame = new Set(frames.tree.frames.map((f) => f.key));
  return (
    <g class="nodes">
      {graph.nodes.map((node) => {
        const box = layout.nodes[node.key];
        if (!box || isFrame.has(node.key)) return null;
        return <NodeShape key={node.key} node={node} box={box} selected={selected.has(node.key)} onPointerDown={(e) => gestures.start({ kind: "node", key: node.key }, e)} />;
      })}
    </g>
  );
}

const HANDLE_SIZE = 8;
const HANDLES: readonly [FrameHandle, number, number, string][] = [
  ["nw", 0, 0, "nwse-resize"],
  ["n", 0.5, 0, "ns-resize"],
  ["ne", 1, 0, "nesw-resize"],
  ["e", 1, 0.5, "ew-resize"],
  ["se", 1, 1, "nwse-resize"],
  ["s", 0.5, 1, "ns-resize"],
  ["sw", 0, 1, "nesw-resize"],
  ["w", 0, 0.5, "ew-resize"],
];

/** 8 resize handles (8 screen px squares) on a selected frame (spec 0006 FR-10, plan 0006). */
function ResizeHandles({ frameKey, layout, scale, start }: { frameKey: string; layout: Layout; scale: number; start: Start }) {
  const box = layout.nodes[frameKey];
  if (!box) return null;
  const size = HANDLE_SIZE / scale;
  return (
    <g class="overlay resize-handles" data-key={frameKey}>
      {HANDLES.map(([handle, fx, fy, cursor]) => (
        <rect
          key={handle}
          data-handle={handle}
          x={box.x + box.w * fx - size / 2}
          y={box.y + box.h * fy - size / 2}
          width={size}
          height={size}
          fill="#ffffff"
          stroke="#2563eb"
          stroke-width={1 / scale}
          style={{ cursor }}
          onPointerDown={(e) => start({ kind: "resize", key: frameKey, handle }, e)}
        />
      ))}
    </g>
  );
}

/** Segment handles of the selected edge, resize handles of selected frames and the alignment guides of a drag. */
function Overlays({ layout, selection, gestures, frames, scale }: ContentProps & { scale: number }) {
  const edge = selection?.kind === "edge" ? selection.key : undefined;
  const route = edge ? layout.edges[edge] : undefined;
  const selected = new Set(selectedKeysOf(selection));
  const selectedFrames = frames.tree.frames.filter((f) => selection?.kind === "nodes" && selected.has(f.key));
  return (
    <>
      {edge && route ? <SegmentHandles edgeKey={edge} route={route} start={gestures.start} /> : null}
      {selectedFrames.map((f) => (
        <ResizeHandles key={f.key} frameKey={f.key} layout={layout} scale={scale} start={gestures.start} />
      ))}
      {gestures.guides?.length ? <Guides guides={gestures.guides} scale={scale} /> : null}
    </>
  );
}

function Rubberband({ band }: { band: Gestures["rubberband"] }) {
  return band ? <rect class="overlay rubberband" x={band.x} y={band.y} width={band.w} height={band.h} fill="rgba(51, 153, 255, 0.15)" stroke="#3399ff" /> : null;
}

/** The frame context of the shown graph, with label widths measured in the node font. */
function useFrameContext(graph: DiagramViewProps["graph"]): FrameContext {
  return useMemo(() => frameContext({ nodes: graph.nodes, edges: graph.edges, frames: graph.frames ?? EMPTY_FRAME_TREE }, canvasMeasurer()), [graph]);
}

/** Keys in drawing order (the last on top): frames outer first, then the other nodes. */
function useDrawOrder(graph: DiagramViewProps["graph"], frames: FrameContext): string[] {
  return useMemo(() => {
    const isFrame = new Set(frames.tree.frames.map((f) => f.key));
    return [...frames.tree.frames.map((f) => f.key), ...graph.nodes.map((n) => n.key).filter((k) => !isFrame.has(k))];
  }, [graph, frames]);
}

export function DiagramView(props: DiagramViewProps) {
  const { graph, selection, viewport = IDENTITY, onSelect, svgRef } = props;
  const mac = props.mac ?? isMac();
  const frames = useFrameContext(graph);
  const drawOrder = useDrawOrder(graph, frames);
  const gestures = useGestures({
    layout: props.layout,
    viewport,
    selection,
    drawOrder,
    mac,
    frames,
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
  const content: ContentProps = { graph, layout: gestures.preview ?? props.layout, selection, gestures, frames };
  const onKeyDown = (e: KeyboardEvent) => {
    const cmd = keyCommand(e, mac);
    if (!cmd) return;
    e.preventDefault();
    if (cmd.type === "copy") {
      if (!gestures.dragging()) props.onCopy?.();
    } else applyKey(cmd, { layout: props.layout, selection, drawn: drawOrder, frames, onEdit: props.onEdit, onSelect });
  };
  return (
    <svg class="diagram" ref={setSvg} onWheel={wheel.onWheel} xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" tabindex={0} onKeyDown={onKeyDown} onContextMenu={(e) => e.preventDefault()}>
      <style>{SVG_STYLE}</style>
      <Markers />
      <GridPattern viewport={viewport} />
      <rect class="background overlay" width="100%" height="100%" fill="url(#ode-grid)" onPointerDown={(e) => gestures.start({ kind: "background" }, e)} />
      <g class="viewport" transform={`translate(${viewport.tx} ${viewport.ty}) scale(${viewport.scale})`}>
        <Frames {...content} scale={viewport.scale} />
        <Edges {...content} />
        <Nodes {...content} />
        <Overlays {...content} scale={viewport.scale} />
      </g>
      <Rubberband band={gestures.rubberband} />
    </svg>
  );
}
