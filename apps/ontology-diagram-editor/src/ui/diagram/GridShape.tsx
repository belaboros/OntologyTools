// What a crossing grid shows inside its frame (spec 0021 FR-3 - FR-5), from back to front: the names of the
// two classes or, with class shapes, their shapes as headings (spec 0022 FR-1), the columns, the rows (partly transparent, so the columns show behind them) and the dots. The
// boxes of the bars and headings come from the layout, everything else from the geometry in layout-editing.
import { barOutline, type BarKind, type DesignGuide } from "../../guide/index.ts";
import { crossingCentre, gridAreas, type FrameContext } from "../../layout/index.ts";
import type { Box, Crossing, DiagramNode, GridPart, Layout } from "../../model/index.ts";
import { NodeShape } from "./shapes.tsx";
import { barAttrs, dotAttrs, dotSelectionAttrs, selectionAttrs, textAttrs } from "./style.ts";
import type { CrossingKey } from "./types.ts";

export interface GridShapeProps {
  /** The owner of the grid. */
  owner: string;
  grid: GridPart;
  nodes: ReadonlyMap<string, DiagramNode>;
  layout: Layout;
  frames: FrameContext;
  guide: DesignGuide;
  selected: ReadonlySet<string>;
  selectedDot: CrossingKey | undefined;
  /** A press on a column, a row or a heading. */
  onBar: (key: string, event: PointerEvent) => void;
  onDot: (dot: CrossingKey, event: PointerEvent) => void;
}

const centre = (box: Box) => ({ x: box.x + box.w / 2, y: box.y + box.h / 2 });

function AxisNames({ labels, areas, guide }: { labels: { columns: string; rows: string }; areas: { columns: Box; rows: Box }; guide: DesignGuide }) {
  const text = textAttrs(guide.shapes.grid.axis.text);
  const left = centre(areas.rows);
  return (
    <>
      <text class="grid-axis grid-axis-columns" {...centre(areas.columns)} {...text}>
        {labels.columns}
      </text>
      <text class="grid-axis grid-axis-rows" {...left} transform={`rotate(-90 ${left.x} ${left.y})`} {...text}>
        {labels.rows}
      </text>
    </>
  );
}

/** The two classes in the look of their plain shapes; the row class is turned. */
function Headings({ grid, nodes, layout, guide, selected, onBar }: Pick<GridShapeProps, "grid" | "nodes" | "layout" | "guide" | "selected" | "onBar">) {
  return (
    <>
      {[grid.columnClass, grid.rowClass].map((key) => {
        const [node, box] = [nodes.get(key), layout.nodes[key]];
        return node && box ? <NodeShape key={key} node={node} box={box} guide={guide} selected={selected.has(key)} turned={key === grid.rowClass} onPointerDown={(e) => onBar(key, e)} /> : null;
      })}
    </>
  );
}

interface BarProps {
  kind: BarKind;
  node: DiagramNode;
  box: Box;
  /** Where the name is centred: the part of the bar that no crossing covers. */
  name: Box;
  guide: DesignGuide;
  selected: boolean;
  onPointerDown: (event: PointerEvent) => void;
}

function Bar({ kind, node, box, name, guide, selected, onPointerDown }: BarProps) {
  const spec = guide.shapes.grid[kind];
  return (
    <g class={`bar bar-${kind}${selected ? " selected" : ""}`} data-key={node.key} onPointerDown={onPointerDown}>
      <title>{node.iri}</title>
      <rect class="bar-box" x={box.x} y={box.y} width={box.w} height={box.h} {...barAttrs(spec, box)} />
      <text {...centre(name)} {...textAttrs(spec.text)}>
        {node.label}
      </text>
    </g>
  );
}

interface DotProps {
  crossing: Crossing;
  layout: Layout;
  title: string;
  guide: DesignGuide;
  selected: boolean;
  onPointerDown: (event: PointerEvent) => void;
}

function Dot({ crossing, layout, title, guide, selected, onPointerDown }: DotProps) {
  const [column, row] = [layout.nodes[crossing.column], layout.nodes[crossing.row]];
  if (!column || !row) return null;
  const [cx, cy] = crossingCentre(column, row);
  return (
    <g class={`crossing${selected ? " selected" : ""}`} data-column={crossing.column} data-row={crossing.row} onPointerDown={onPointerDown}>
      <title>{title}</title>
      <circle class="dot" cx={cx} cy={cy} {...dotAttrs(guide)} />
      {selected ? <circle class="overlay selection-outline" cx={cx} cy={cy} pointer-events="none" {...dotSelectionAttrs(guide)} /> : null}
    </g>
  );
}

export function GridShape({ owner, grid, nodes, layout, frames, guide, selected, selectedDot, onBar, onDot }: GridShapeProps) {
  const box = layout.nodes[owner];
  if (!box) return null;
  const areas = gridAreas(box, frames, owner);
  const label = (key: string) => nodes.get(key)?.label ?? key;
  const isSelectedDot = (c: Crossing) => selectedDot?.grid === owner && selectedDot.column === c.column && selectedDot.row === c.row;
  const bars = [...grid.columns.map((key) => ({ key, kind: "column" as const })), ...grid.rows.map((key) => ({ key, kind: "row" as const }))];
  return (
    <g class="grid" data-grid={owner}>
      {grid.classShapes ? (
        <Headings grid={grid} nodes={nodes} layout={layout} guide={guide} selected={selected} onBar={onBar} />
      ) : (
        <AxisNames labels={{ columns: label(grid.columnClass), rows: label(grid.rowClass) }} areas={areas.axes} guide={guide} />
      )}
      {bars.map(({ key, kind }) => {
        const [node, at, name] = [nodes.get(key), layout.nodes[key], areas.names[key]];
        return node && at && name ? <Bar key={key} kind={kind} node={node} box={at} name={name} guide={guide} selected={selected.has(key)} onPointerDown={(e) => onBar(key, e)} /> : null;
      })}
      {grid.crossings.map((c) => (
        <Dot key={`${c.column} ${c.row}`} crossing={c} layout={layout} title={`${label(c.row)} × ${label(c.column)}`} guide={guide} selected={isSelectedDot(c)} onPointerDown={(e) => onDot({ grid: owner, column: c.column, row: c.row }, e)} />
      ))}
      {bars.map(({ key, kind }) => {
        const at = layout.nodes[key];
        if (!at || !selected.has(key)) return null;
        return <rect key={key} class="overlay selection-outline" x={at.x} y={at.y} width={at.w} height={at.h} pointer-events="none" {...selectionAttrs(guide, barOutline(guide.shapes.grid[kind]), at)} />;
      })}
    </g>
  );
}
