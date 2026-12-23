// The visible graph with its layout as the neutral diagram that DiagramEditor shows (spec 0025, ADR-1020): each
// shape with its role, and the texts and colours of the design guide. from-diagram.ts takes an edit back.
import { BEND_RADIUS, type Arrowhead, type Diagram, type DiagramShape, type EdgeLook, type Font, type GridSizes, type ShapeLook, type TextLine } from "@diagram-layout/diagram-editor";
import { edgeLook, frameLook, shapeKind, type BarKind, type DesignGuide, type EdgeLook as GuideEdgeLook, type FontSpec, type ShapeKind, type StrokeSpec } from "../../guide/index.ts";
import { emptyFrameSize, gridMeasures, hasRoutedCorners, minFrameWidth, type FrameContext } from "../../layout/index.ts";
import { frameTypeLine, headingsOf, nodeLines, type DiagramEdge, type DiagramNode, type Frame, type GridPart, type Layout } from "../../model/index.ts";

export interface DiagramSource {
  nodes: readonly DiagramNode[];
  edges: readonly DiagramEdge[];
  /** The frames of the graph, with their measured labels. */
  frames: FrameContext;
  guide: DesignGuide;
}

/** Fonts are either normal or bold in the package. */
const BOLD_FROM = 600;

const fontOf = ({ family, size, weight }: Omit<FontSpec, "color">): Font => ({ family, size, ...(weight >= BOLD_FROM ? { bold: true } : {}) });

const textLines = (lines: readonly string[], fonts: readonly FontSpec[]): TextLine[] =>
  lines.map((text, i) => {
    const font = fonts[Math.min(i, fonts.length - 1)]!;
    return { text, font: fontOf(font), color: font.color };
  });

const dashOf = (dash: string): { dash?: readonly number[] } => (dash === "none" ? {} : { dash: dash.split(/[\s,]+/).map(Number) });

const lookOf = ({ fill, stroke }: { fill: string; stroke: StrokeSpec }): ShapeLook => ({ fill, stroke: stroke.color, strokeWidth: stroke.width, ...dashOf(stroke.dash) });

/** What makes a shape look as it does, besides its place and outline. */
type Dress = Pick<DiagramShape, "look" | "lines">;

function plainDress(node: DiagramNode, guide: DesignGuide): Dress {
  const spec = guide.shapes[node.kind];
  return { look: lookOf(spec), lines: textLines(nodeLines(node), spec.text) };
}

function frameDress(node: DiagramNode, guide: DesignGuide): Dress {
  const spec = frameLook(guide, node.kind);
  return { look: lookOf(spec), lines: textLines([node.label, frameTypeLine(node)], spec.text) };
}

function barDress(node: DiagramNode, kind: BarKind, guide: DesignGuide): Dress {
  const spec = guide.shapes.grid[kind];
  return { look: { ...lookOf(spec), fillOpacity: spec.fillOpacity }, lines: textLines([node.label], [spec.text]) };
}

interface Building extends DiagramSource {
  layout: Layout;
  byKey: ReadonlyMap<string, DiagramNode>;
}

/** Place, outline and parent of a shape; undefined if it isn't drawn. */
function baseOf({ byKey, layout, frames }: Building, key: string) {
  const [node, box] = [byKey.get(key), layout.nodes[key]];
  if (!node || !box) return undefined;
  const parent = frames.tree.parent.get(key);
  return { node, base: { id: key, ...box, outline: frames.outlineOf(key), ...(parent === undefined ? {} : { parent }) } };
}

function gridSizes({ byKey, frames, guide }: Building, key: string, grid: GridPart): GridSizes {
  const { columnClass, rowClass, crossings } = grid;
  const headings = frames.gridNames.get(key)?.headings;
  const spec = guide.shapes.grid;
  const className = (id: string) => textLines([byKey.get(id)?.label ?? id], [spec.axis.text])[0]!;
  const classes = headings
    ? { headings: { columns: { id: columnClass, thickness: headings.columns.thickness }, rows: { id: rowClass, thickness: headings.rows.thickness } } }
    : { classNames: { columns: className(columnClass), rows: className(rowClass) } };
  const dots = { radius: spec.dot.radius, look: lookOf(spec.dot), at: crossings.map(({ column, row }) => ({ column, row })) };
  return { columns: grid.columns, rows: grid.rows, ...classes, dots, ...gridMeasures(frames, key) };
}

/** The headings and bars of a grid. */
function gridParts(building: Building, grid: GridPart): DiagramShape[] {
  const { guide } = building;
  const headings = headingsOf(grid).flatMap((key): DiagramShape[] => {
    const found = baseOf(building, key);
    return found ? [{ ...found.base, ...plainDress(found.node, guide), role: "heading", textAt: "middle", ...(key === grid.rowClass ? { turned: true } : {}) }] : [];
  });
  const bars = (keys: readonly string[], kind: BarKind) =>
    keys.flatMap((key): DiagramShape[] => {
      const found = baseOf(building, key);
      return found ? [{ ...found.base, ...barDress(found.node, kind, guide), role: "bar", textAt: "middle" }] : [];
    });
  return [...headings, ...bars(grid.columns, "column"), ...bars(grid.rows, "row")];
}

/** A frame, or a grid with everything arranged in it. */
function frameShapes(building: Building, { key, grid }: Frame): DiagramShape[] {
  const found = baseOf(building, key);
  if (!found) return [];
  const { guide, frames } = building;
  const { padding, labelBand, labelPosition } = frames.rules.frame;
  const shape = { ...found.base, ...frameDress(found.node, guide), textAt: labelPosition } as const;
  if (grid) return [{ ...shape, role: "grid", grid: gridSizes(building, key, grid) }, ...gridParts(building, grid)];
  const sizes = { padding, labelBand, labelSide: labelPosition === "top-left" ? "top" : "bottom", minWidth: minFrameWidth(frames, key), empty: emptyFrameSize(frames, key) } as const;
  return [{ ...shape, role: "frame", frame: sizes }];
}

const ARROWHEADS: Record<GuideEdgeLook["arrowhead"], Arrowhead> = { triangle: "triangle", "hollow-triangle": "hollow-triangle", open: "arrow", none: "none" };

/** The look of an arrow: its line has the colour of its source, also of a frame's or bar's (spec 0007 FR-3). */
function arrowLook({ guide, byKey, frames }: Building, { kind, source }: DiagramEdge, bars: ReadonlyMap<string, BarKind>): EdgeLook {
  const isFrame = frames.tree.frames.some(({ key }) => key === source);
  const from: ShapeKind = bars.get(source) ?? shapeKind(byKey.get(source)?.kind ?? "external", isFrame);
  const look = edgeLook(guide, kind, from);
  return { stroke: look.color, strokeWidth: look.width, ...dashOf(look.dash), start: "none", end: ARROWHEADS[look.arrowhead] };
}

function arrowsOf(building: Building): Diagram["edges"] {
  const { edges, layout, guide, frames } = building;
  const grids = frames.tree.frames.flatMap(({ grid }) => (grid ? [grid] : []));
  const bars = new Map(grids.flatMap(({ columns, rows }) => [...columns.map((key) => [key, "column"] as const), ...rows.map((key) => [key, "row"] as const)]));
  const font = fontOf(guide.lines.label);
  return edges.flatMap((edge) => {
    const { key: id, source, target } = edge;
    const route = layout.edges[id];
    if (!route || !layout.nodes[source] || !layout.nodes[target]) return [];
    const look = { ...arrowLook(building, edge, bars), ...(route.bends === "rounded" ? { bendRadius: BEND_RADIUS } : {}) };
    const label = { lines: [{ text: edge.label, font, color: look.stroke }], ...(route.label ?? { dx: 0, dy: 0 }) };
    return [{ id, source, target, points: route.points, ...(route.placed ? { placed: route.placed } : {}), ...(hasRoutedCorners(layout, id, frames) ? { hasRoutedCorners: true } : {}), look, ...(edge.label ? { label } : {}) }];
  });
}

export function toDiagram(source: DiagramSource, layout: Layout): Diagram {
  const building: Building = { ...source, layout, byKey: new Map(source.nodes.map((node) => [node.key, node])) };
  const framed = source.frames.tree.frames.flatMap((frame) => frameShapes(building, frame));
  const drawn = new Set(framed.map(({ id }) => id));
  const plain = source.nodes.flatMap(({ key }): DiagramShape[] => {
    const found = drawn.has(key) ? undefined : baseOf(building, key);
    return found ? [{ ...found.base, ...plainDress(found.node, source.guide), role: "shape", textAt: "middle" }] : [];
  });
  return { shapes: [...framed, ...plain], edges: arrowsOf(building) };
}
