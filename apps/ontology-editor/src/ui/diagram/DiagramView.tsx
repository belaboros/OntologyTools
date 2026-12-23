// The diagram pane (spec 0025, ADR-1020): shows a graph with its layout in the DiagramEditor component and turns
// each edit of the component into an edit of the layout. The component draws, selects, drags, zooms and pans;
// this file adds the app's selection, the colours of the design guide and the keys the component doesn't have.
import { DiagramEditor, layOutAll, type Diagram, type Routing, type Viewport } from "@diagram-layout/diagram-editor";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { DesignGuide, TextMeasurer } from "../../guide/index.ts";
import { frameContext, layoutRules, rightAngledAlgorithm, ROUTING_ALGORITHM } from "../../layout/index.ts";
import { EMPTY_FRAME_TREE, type DiagramGraph, type FrameTree, type Layout } from "../../model/index.ts";
import { canvasMeasurer } from "./browser.ts";
import { withEdit, type EditKind } from "./from-diagram.ts";
import { isMac, keyCommand, type KeyCommand } from "./keys.ts";
import { fromEditor, nearest, shapesSelection, toEditor } from "./selection.ts";
import { toDiagram, type DiagramSource } from "./to-diagram.ts";
import type { DiagramSelection } from "./types.ts";
import { IDENTITY } from "./viewport.ts";

export type { DiagramSelection };

/** The visible graph (visibleGraph of the shown level), with its frames (spec 0006). */
export type ShownGraph = Pick<DiagramGraph, "nodes" | "edges"> & { frames?: FrameTree };

export interface DiagramViewProps {
  graph: ShownGraph;
  layout: Layout;
  /** The design guide: shapes, text, colours, lines and canvas chrome (spec 0007). */
  guide: DesignGuide;
  /** Measures text in a font, for frame label widths; the canvas measurer by default. */
  measure?: TextMeasurer | undefined;
  selection?: DiagramSelection;
  /** The algorithm for the arrows that a drag routes again (spec 0028); center-to-center by default. */
  algorithm?: string | undefined;
  /** Keeps the bends of right-angled routes sharp (spec 0030). */
  sharpBends?: boolean | undefined;
  viewport?: Viewport | undefined;
  onSelect: (selection: DiagramSelection) => void;
  /** Commits one layout edit (one undo step). */
  onEdit: (edit: (layout: Layout) => Layout) => void;
  onViewport?: ((viewport: Viewport) => void) | undefined;
  /** Shown instead of the diagram when there is nothing to draw. */
  emptyMessage?: string | undefined;
  /** Copy for draw.io: Cmd/Ctrl+C on the focused diagram, not while a drag is in progress (spec 0003 FR-7). */
  onCopy?: (() => void) | undefined;
  /** macOS key conventions; detected from the browser by default. */
  mac?: boolean | undefined;
}

export const sourceOf = (graph: ShownGraph, guide: DesignGuide, measure: TextMeasurer = canvasMeasurer()): DiagramSource => {
  const { nodes, edges, frames = EMPTY_FRAME_TREE } = graph;
  return { nodes, edges, guide, frames: frameContext({ nodes, edges, frames }, measure, layoutRules(guide)) };
};

/** The diagram as it is drawn, for the size of its content and the SVG file. */
export const drawnDiagram = (graph: ShownGraph, layout: Layout, guide: DesignGuide, measure?: TextMeasurer): Diagram => toDiagram(sourceOf(graph, guide, measure), layout);

/** How new routes are made: the chosen algorithm, and whether right-angled ones have sharp bends. */
export interface RoutingChoice {
  algorithm?: string | undefined;
  sharpBends?: boolean | undefined;
}

export const routingOf = ({ frames }: DiagramSource, { algorithm = ROUTING_ALGORITHM, sharpBends = false }: RoutingChoice): Routing => ({ algorithm, parallelGap: frames.rules.laneStep, sharpBends });

const kindOf = ({ algorithm }: RoutingChoice): EditKind => ({ rightAngled: algorithm === rightAngledAlgorithm() });

/** What the diagram is drawn with. */
export interface DiagramLook {
  guide: DesignGuide;
  measure?: TextMeasurer | undefined;
}

/** Layout Edges (spec 0028): new routes for all arrows outside frames, as the command of the same name in the package. */
export function layOutEdges(graph: ShownGraph, layout: Layout, { guide, measure }: DiagramLook, choice: RoutingChoice): Layout {
  const source = sourceOf(graph, guide, measure);
  const before = toDiagram(source, layout);
  return withEdit(layout, before, layOutAll(before, routingOf(source, choice)), kindOf(choice));
}

/** The guide's canvas colours as the CSS properties that the component reads. */
const coloursOf = ({ canvas }: DesignGuide) => ({
  "--de-grid-minor": canvas.grid.minor,
  "--de-grid-major": canvas.grid.major,
  "--de-selection": canvas.selection.color,
  "--de-handle-fill": canvas.selection.handleFill,
  "--de-rubberband": canvas.rubberband,
  "--de-guide": canvas.alignmentGuide,
});

/** Whether a pointer button that went down in the pane is still down. */
function usePressed() {
  const pressed = useRef(false);
  useEffect(() => {
    const release = () => {
      pressed.current = false;
    };
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    return () => {
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
    };
  }, []);
  return pressed;
}

export function DiagramView(props: DiagramViewProps) {
  const { graph, layout, guide, measure, selection, onSelect, onEdit } = props;
  const source = useMemo(() => sourceOf(graph, guide, measure), [graph, guide, measure]);
  const diagram = useMemo(() => toDiagram(source, layout), [source, layout]);
  const pressed = usePressed();
  if (!graph.nodes.length) return <div class="diagram-empty">{props.emptyMessage ?? "Nothing to draw: this ontology has no classes or individuals."}</div>;

  const run = (command: KeyCommand) => {
    if (command.type === "copy" && !pressed.current) props.onCopy?.();
    else if (command.type === "selectAll") onSelect(shapesSelection(diagram.shapes.map(({ id }) => id)));
    else if (command.type === "clear") onSelect(undefined);
    else if (command.type === "nearest" && selection?.kind === "nodes") onSelect(nearest(selection, command.direction, Object.fromEntries(diagram.shapes.map((shape) => [shape.id, shape]))));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const command = keyCommand(event, props.mac ?? isMac());
    if (!command) return;
    event.preventDefault();
    event.stopPropagation(); // not a key of the component
    run(command);
  };
  return (
    <div
      class="diagram"
      style={coloursOf(guide)}
      onKeyDownCapture={onKeyDown}
      onPointerDownCapture={() => {
        pressed.current = true;
      }}
      onContextMenuCapture={(event) => {
        // macOS and Linux send it when the right button goes down; the component would stop its pan then.
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <DiagramEditor
        diagram={diagram}
        routing={routingOf(source, props)}
        selection={toEditor(selection)}
        viewport={props.viewport ?? IDENTITY}
        onSelect={(next) => onSelect(fromEditor(next))}
        onEdit={(change) =>
          onEdit((current) => {
            const before = toDiagram(source, current);
            return withEdit(current, before, change(before), kindOf(props));
          })
        }
        onViewport={(viewport) => props.onViewport?.(viewport)}
      />
    </div>
  );
}
