// The diagram pane: renders a graph with its layout as SVG (spec 0001 FR-4 – FR-9) on an unbounded,
// gridded canvas (spec 0002 X-10, FR-24), and turns draw.io-style gestures into selection, layout
// edits, zoom and pan (spec 0001 FR-11 – FR-13, FR-23; spec 0002 FR-13 – FR-18, FR-22 – FR-24).
// Every visual value comes from the design guide (spec 0007).
import { Fragment, type JSX } from "preact";
import { useMemo } from "preact/hooks";
import { shapeKind, type BarKind, type DesignGuide, type EdgeLook, type ShapeKind, type TextMeasurer } from "../../guide/index.ts";
import { EMPTY_FRAME_TREE, headingsOf, type DiagramEdge, type DiagramGraph, type EdgeRoute, type FrameTree, type Layout } from "../../model/index.ts";
import { frameContext, layoutRules, type FrameContext, type FrameHandle, type LayoutRules } from "../../layout/index.ts";
import { canvasMeasurer } from "./browser.ts";
import { isMac, useGestures, type PressTarget } from "./gestures.ts";
import { GridShape } from "./GridShape.tsx";
import { applyKey, keyCommand } from "./keys.ts";
import { useWheel } from "./use-wheel.ts";
import { EdgeShape, FrameShape, Markers, NodeShape } from "./shapes.tsx";
import type { Guide } from "./snap.ts";
import { lookOf, SCREEN_HAIRLINE, SEGMENT_HIT_BAND, SVG_STYLE } from "./style.ts";
import type { DiagramSelection } from "./types.ts";
import { IDENTITY, type Viewport } from "./viewport.ts";

export type { DiagramSelection };

export interface DiagramViewProps {
  /** The visible graph (visibleGraph of the shown level), with its frames (spec 0006). */
  graph: Pick<DiagramGraph, "nodes" | "edges"> & { frames?: FrameTree };
  layout: Layout;
  /** The design guide: shapes, text, colours, lines and canvas chrome (spec 0007). */
  guide: DesignGuide;
  /** Measures text in a font, for frame label widths; the canvas measurer by default. */
  measure?: TextMeasurer | undefined;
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

interface EdgeHandlesProps {
  edgeKey: string;
  route: EdgeRoute;
  guide: DesignGuide;
  scale: number;
  start: Start;
}

const END_HANDLE_RADIUS = 5;

/** Handles at both ends of the selected edge, for dragging them along the outline of their shapes (spec 0023 FR-1). Each keeps its element during a drag. */
function EndHandles({ edgeKey, route, guide, scale, start }: EdgeHandlesProps) {
  const s = guide.canvas.selection;
  return (
    <>
      {(["source", "target"] as const).map((end) => {
        const [x, y] = end === "source" ? route.points[0]! : route.points.at(-1)!;
        return (
          <circle
            key={end}
            class="end-handle"
            data-end={end}
            cx={x}
            cy={y}
            r={END_HANDLE_RADIUS / scale}
            fill={s.handleFill}
            stroke={s.color}
            stroke-width={SCREEN_HAIRLINE / scale}
            style={{ cursor: "move" }}
            onPointerDown={(e) => start({ kind: "end", key: edgeKey, end }, e)}
          />
        );
      })}
    </>
  );
}

/** Invisible wide strokes over each segment of the selected orthogonal edge, for dragging it sideways. */
function SegmentHandles({ edgeKey, route, guide, start }: EdgeHandlesProps) {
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
        stroke={guide.canvas.selection.color}
        stroke-opacity="0.25"
        stroke-width={SEGMENT_HIT_BAND}
        style={{ cursor: horizontal ? "ns-resize" : "ew-resize" }}
        onPointerDown={(e) => start({ kind: "segment", key: edgeKey, index: i, horizontal }, e)}
      />,
    );
  }
  return <>{handles}</>;
}

/** Handles of the selected edge: segment handles only for orthogonal lines (idea Q12), end handles always. */
function EdgeHandles(props: EdgeHandlesProps) {
  return (
    <g class="overlay handles">
      {props.guide.lines.lineShape === "orthogonal" ? <SegmentHandles {...props} /> : null}
      <EndHandles {...props} />
    </g>
  );
}

/** draw.io's default grid: a line every grid step, a stronger one every fourth; hidden when too dense. */
function GridPattern({ viewport, guide }: { viewport: Viewport; guide: DesignGuide }) {
  const step = guide.spacing.grid;
  const minor = step * viewport.scale >= 4;
  const major = step * 4;
  const width = SCREEN_HAIRLINE / viewport.scale;
  return (
    <defs class="overlay">
      <pattern id="ode-grid" width={major} height={major} patternUnits="userSpaceOnUse" patternTransform={`translate(${viewport.tx} ${viewport.ty}) scale(${viewport.scale})`}>
        {minor ? <path d={[1, 2, 3].map((i) => `M${i * step} 0V${major}M0 ${i * step}H${major}`).join("")} stroke={guide.canvas.grid.minor} stroke-width={width} fill="none" /> : null}
        <path d={`M0 0V${major}M0 0H${major}`} stroke={guide.canvas.grid.major} stroke-width={width} fill="none" />
      </pattern>
    </defs>
  );
}

function Guides({ guides, scale, color }: { guides: readonly Guide[]; scale: number; color: string }) {
  return (
    <g class="overlay guides">
      {guides.map((g, i) => (
        <line key={i} class="guide" x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} stroke={color} stroke-width={SCREEN_HAIRLINE / scale} stroke-dasharray={`${3 / scale} ${3 / scale}`} />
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
  guide: DesignGuide;
  looks: ReadonlyMap<string, EdgeLook>;
}

/** Keys of the frames and grids in drawing order, each grid followed by its headings, columns and rows (spec 0021 FR-3, spec 0022). */
const framesWithBars = (tree: FrameTree): string[] => tree.frames.flatMap(({ key, grid }) => (grid ? [key, ...headingsOf(grid), ...grid.columns, ...grid.rows] : [key]));

/** Frames and grids behind edges and nodes, outer first, so a nested frame lies on its parent (spec 0006 FR-6). */
function Frames({ graph, layout, selection, gestures, frames, guide, scale }: ContentProps & { scale: number }) {
  const selected = new Set(selectedKeysOf(selection));
  const selectedDot = selection?.kind === "crossing" ? selection : undefined;
  const byKey = new Map(graph.nodes.map((n) => [n.key, n]));
  return (
    <g class="frames">
      {frames.tree.frames.map(({ key, grid }) => {
        const node = byKey.get(key);
        const box = layout.nodes[key];
        if (!node || !box) return null;
        const start = (pressed: string, e: PointerEvent) => gestures.start({ kind: "node", key: pressed }, e);
        return (
          <Fragment key={key}>
            <FrameShape node={node} box={box} selected={selected.has(key)} guide={guide} rules={frames.rules.frame} labelWidth={frames.labelWidth(key)} scale={scale} onPointerDown={(e) => start(key, e)} />
            {grid ? <GridShape owner={key} grid={grid} nodes={byKey} layout={layout} frames={frames} guide={guide} selected={selected} selectedDot={selectedDot} onBar={start} onDot={(dot, e) => gestures.start({ kind: "crossing", ...dot }, e)} /> : null}
          </Fragment>
        );
      })}
    </g>
  );
}

function Edges({ graph, layout, selection, gestures, guide, looks }: ContentProps) {
  const selected = new Set(selectedKeysOf(selection));
  return (
    <g class="edges">
      {graph.edges.map((edge) => {
        const route = layout.edges[edge.key];
        const look = looks.get(edge.key);
        if (!route || !look) return null;
        return (
          <EdgeShape
            key={edge.key}
            edge={edge}
            route={route}
            look={look}
            guide={guide}
            selected={selected.has(edge.key)}
            onPointerDown={(e) => gestures.start({ kind: "edge", key: edge.key }, e)}
            onLabelPointerDown={(e) => gestures.start({ kind: "label", key: edge.key }, e)}
          />
        );
      })}
    </g>
  );
}

function Nodes({ graph, layout, selection, gestures, frames, guide }: ContentProps) {
  const selected = new Set(selectedKeysOf(selection));
  const behind = new Set(framesWithBars(frames.tree));
  return (
    <g class="nodes">
      {graph.nodes.map((node) => {
        const box = layout.nodes[node.key];
        if (!box || behind.has(node.key)) return null;
        return <NodeShape key={node.key} node={node} box={box} guide={guide} selected={selected.has(node.key)} onPointerDown={(e) => gestures.start({ kind: "node", key: node.key }, e)} />;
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
function ResizeHandles({ frameKey, layout, scale, guide, start }: { frameKey: string; layout: Layout; scale: number; guide: DesignGuide; start: Start }) {
  const box = layout.nodes[frameKey];
  if (!box) return null;
  const size = HANDLE_SIZE / scale;
  const s = guide.canvas.selection;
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
          fill={s.handleFill}
          stroke={s.color}
          stroke-width={SCREEN_HAIRLINE / scale}
          style={{ cursor }}
          onPointerDown={(e) => start({ kind: "resize", key: frameKey, handle }, e)}
        />
      ))}
    </g>
  );
}

/** Handles of the selected edge, resize handles of selected frames and the alignment guides of a drag. */
function Overlays({ layout, selection, gestures, frames, guide, scale }: ContentProps & { scale: number }) {
  const edge = selection?.kind === "edge" ? selection.key : undefined;
  const route = edge ? layout.edges[edge] : undefined;
  const selected = new Set(selectedKeysOf(selection));
  const selectedFrames = frames.tree.frames.filter((f) => selection?.kind === "nodes" && selected.has(f.key));
  return (
    <>
      {edge && route ? <EdgeHandles edgeKey={edge} route={route} guide={guide} scale={scale} start={gestures.start} /> : null}
      {selectedFrames.map((f) => (
        <ResizeHandles key={f.key} frameKey={f.key} layout={layout} scale={scale} guide={guide} start={gestures.start} />
      ))}
      {gestures.guides?.length ? <Guides guides={gestures.guides} scale={scale} color={guide.canvas.alignmentGuide} /> : null}
    </>
  );
}

function Rubberband({ band, color }: { band: Gestures["rubberband"]; color: string }) {
  return band ? <rect class="overlay rubberband" x={band.x} y={band.y} width={band.w} height={band.h} fill={color} fill-opacity="0.15" stroke={color} /> : null;
}

/** The frame context of the shown graph, with label widths measured in the frame label fonts. */
function useFrameContext(graph: DiagramViewProps["graph"], rules: LayoutRules, measure: TextMeasurer | undefined): FrameContext {
  return useMemo(() => frameContext({ nodes: graph.nodes, edges: graph.edges, frames: graph.frames ?? EMPTY_FRAME_TREE }, measure ?? canvasMeasurer(), rules), [graph, rules, measure]);
}

/** The bars of all grids, as a column or a row. */
function barKinds(tree: FrameTree): Map<string, BarKind> {
  const bars = (keys: readonly string[] = [], kind: BarKind) => keys.map((key) => [key, kind] as const);
  return new Map(tree.frames.flatMap(({ grid }) => [...bars(grid?.columns, "column"), ...bars(grid?.rows, "row")]));
}

/** Each edge's look: the line colour of its source shape (a frame's or a bar's, if the source is drawn as one; FR-3). */
function useEdgeLooks(graph: DiagramViewProps["graph"], frames: FrameContext, guide: DesignGuide): Map<string, EdgeLook> {
  return useMemo(() => {
    const isFrame = new Set(frames.tree.frames.map((f) => f.key));
    const bars = barKinds(frames.tree);
    const kinds = new Map(graph.nodes.map((n) => [n.key, n.kind]));
    const sourceKind = (e: DiagramEdge): ShapeKind => bars.get(e.source) ?? shapeKind(kinds.get(e.source) ?? "external", isFrame.has(e.source));
    return new Map(graph.edges.map((e) => [e.key, lookOf(guide, e.kind, sourceKind(e))]));
  }, [graph, frames, guide]);
}

/** Keys in drawing order (the last on top): frames and grids outer first, then the other nodes. */
function useDrawOrder(graph: DiagramViewProps["graph"], frames: FrameContext): string[] {
  return useMemo(() => {
    const behind = framesWithBars(frames.tree);
    const drawn = new Set(behind);
    return [...behind, ...graph.nodes.map((n) => n.key).filter((k) => !drawn.has(k))];
  }, [graph, frames]);
}

export function DiagramView(props: DiagramViewProps) {
  const { graph, guide, selection, viewport = IDENTITY, onSelect, svgRef } = props;
  const mac = props.mac ?? isMac();
  const rules = useMemo(() => layoutRules(guide), [guide]);
  const frames = useFrameContext(graph, rules, props.measure);
  const looks = useEdgeLooks(graph, frames, guide);
  const drawOrder = useDrawOrder(graph, frames);
  const grid = guide.spacing.grid;
  const gestures = useGestures({
    layout: props.layout,
    viewport,
    selection,
    drawOrder,
    mac,
    frames,
    rules,
    grid,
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
  const content: ContentProps = { graph, layout: gestures.preview ?? props.layout, selection, gestures, frames, guide, looks };
  const onKeyDown = (e: KeyboardEvent) => {
    const cmd = keyCommand(e, mac, grid);
    if (!cmd) return;
    e.preventDefault();
    if (cmd.type === "copy") {
      if (!gestures.dragging()) props.onCopy?.();
    } else applyKey(cmd, { layout: props.layout, selection, drawn: drawOrder, frames, onEdit: props.onEdit, onSelect });
  };
  return (
    <svg class="diagram" ref={setSvg} onWheel={wheel.onWheel} xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" tabindex={0} onKeyDown={onKeyDown} onContextMenu={(e) => e.preventDefault()}>
      <style>{SVG_STYLE}</style>
      <Markers looks={[...looks.values()]} guide={guide} />
      <GridPattern viewport={viewport} guide={guide} />
      <rect class="background overlay" width="100%" height="100%" fill="url(#ode-grid)" onPointerDown={(e) => gestures.start({ kind: "background" }, e)} />
      <g class="viewport" transform={`translate(${viewport.tx} ${viewport.ty}) scale(${viewport.scale})`}>
        <Frames {...content} scale={viewport.scale} />
        <Edges {...content} />
        <Nodes {...content} />
        <Overlays {...content} scale={viewport.scale} />
      </g>
      <Rubberband band={gestures.rubberband} color={guide.canvas.rubberband} />
    </svg>
  );
}
