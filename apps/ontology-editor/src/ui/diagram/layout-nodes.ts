// Layout Nodes (spec 0030): new places for the shapes and right-angled routes, as the command of the same name in
// the package. ELK is the one the app has already, in its Web Worker.
import { DEFAULT_NODE_LAYOUT, layOutNodes as layOutDiagram, layoutDirection, type Diagram, type NodeLayoutOptions } from "@diagram-layout/diagram-editor";
import { elkLayouter, type ElkLayouterOptions } from "@diagram-layout/diagram-editor/elk";
import type { TextMeasurer } from "../../guide/index.ts";
import type { GridOrder, Layout } from "../../model/index.ts";
import { canvasMeasurer } from "./browser.ts";
import { routingOf, sourceOf, type DiagramLook, type RoutingChoice, type ShownGraph } from "./DiagramView.tsx";
import { withEdit } from "./from-diagram.ts";
import { toDiagram } from "./to-diagram.ts";
import type { Size } from "./viewport.ts";

export interface NodeLayoutInput {
  graph: ShownGraph;
  layout: Layout;
  look: DiagramLook;
  options?: NodeLayoutOptions;
  /** For arrows between the bars of a grid that gets a new order. */
  routing: RoutingChoice;
  /** The size of the pane, for the direction "Automatic". */
  pane: Size;
  elk?: ElkLayouterOptions["elk"] | undefined;
}

export interface NodeLayoutResult {
  layout: Layout;
  /** The grids whose columns or rows have a new order. */
  orders: GridOrder[];
}

const [NORMAL, BOLD] = [400, 700];

const layouterOf = (measure: TextMeasurer, elk: NodeLayoutInput["elk"]) =>
  elkLayouter({ measure: (text, { family, size, bold = false }) => measure(text, { family, size, weight: bold ? BOLD : NORMAL }), ...(elk ? { elk } : {}) });

const sameKeys = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((key, i) => key === b[i]);

function newOrders(before: Diagram, after: Diagram): GridOrder[] {
  const gridsOf = ({ shapes }: Diagram) => shapes.flatMap((shape) => (shape.role === "grid" ? [[shape.id, shape.grid] as const] : []));
  const known = new Map(gridsOf(before));
  return gridsOf(after).flatMap(([id, grid]) => {
    const old = known.get(id);
    if (!old || (sameKeys(grid.columns, old.columns) && sameKeys(grid.rows, old.rows))) return [];
    return [{ owner: id, columns: [...grid.columns], rows: [...grid.rows] }];
  });
}

export async function layOutNodes({ graph, layout, look, options = DEFAULT_NODE_LAYOUT, routing, pane, elk }: NodeLayoutInput): Promise<NodeLayoutResult> {
  const { guide, measure = canvasMeasurer() } = look;
  const source = sourceOf(graph, guide, measure);
  const before = toDiagram(source, layout);
  const direction = layoutDirection(options.direction, pane);
  const after = await layOutDiagram(before, { layouter: layouterOf(measure, elk), options: { ...options, direction }, routing: routingOf(source, routing) });
  return { layout: withEdit(layout, before, after, { rightAngled: true }), orders: newOrders(before, after) };
}
