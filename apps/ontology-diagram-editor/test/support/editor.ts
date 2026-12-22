// What a user does in the diagram: the edits of the DiagramEditor component on a layout, through the same
// conversion as in the app, without a browser.
import { moveEnd, moveLabel, moveShapes, resizeFrame, type Diagram, type EdgeEnd, type FrameResize } from "@diagram-layout/diagram-editor";
import { layoutRules, frameContext, ROUTING_ALGORITHM } from "../../src/layout/index.ts";
import type { DesignGuide, TextMeasurer } from "../../src/guide/index.ts";
import type { Layout, PlacedEnd, VisibleGraph } from "../../src/model/index.ts";
import { withEdit } from "../../src/ui/diagram/from-diagram.ts";
import { toDiagram } from "../../src/ui/diagram/to-diagram.ts";

export function editorOf(graph: VisibleGraph, guide: DesignGuide, measure: TextMeasurer) {
  const frames = frameContext(graph, measure, layoutRules(guide));
  const routing = { algorithm: ROUTING_ALGORITHM, parallelGap: guide.spacing.laneStep };
  const diagramOf = (layout: Layout): Diagram => toDiagram({ nodes: graph.nodes, edges: graph.edges, frames, guide }, layout);
  const edit = (layout: Layout, change: (diagram: Diagram) => Diagram): Layout => {
    const before = diagramOf(layout);
    return withEdit(layout, before, change(before));
  };
  return {
    diagramOf,
    edit,
    move: (layout: Layout, ids: readonly string[], dx: number, dy: number) => edit(layout, (d) => moveShapes(d, { ids, dx, dy }, routing)),
    resize: (layout: Layout, resize: FrameResize) => edit(layout, (d) => resizeFrame(d, resize, routing)),
    label: (layout: Layout, id: string, dx: number, dy: number) => edit(layout, (d) => moveLabel(d, id, dx, dy)),
    /** Drops an end of an arrow at a place on its shape. */
    end: (layout: Layout, id: string, end: EdgeEnd, place: PlacedEnd) => edit(layout, (d) => moveEnd(d, id, end, place)),
  };
}
