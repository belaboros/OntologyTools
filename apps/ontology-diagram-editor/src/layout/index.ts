// Public entry point of layout-editing: the routes of a layout, from edge-layouter (ADR-1020), and the edits that
// the app makes itself: frames that grow around their members, boxes that enter or leave them, and the
// arrangement of a grid's bars and headings (ADR-1015, ADR-1017).
export { outlinesOf, type Outline } from "./outline.ts";
export { endsOf, fitEdges, hasRoutedCorners, isSettled, resetEnds, rightAngledAlgorithm, routeEdges, ROUTING_ALGORITHM, routingAlgorithms, wholeRoute, type RouteContext, type RoutingAlgorithm } from "./routing.ts";
export { layoutRules, type FrameRules, type GridRules, type LayoutRules, type OutlineRules, type RouteRules } from "./rules.ts";
export { moveNodes } from "./move-nodes.ts";
export { labelPosition, middleOf } from "./label.ts";
export { frameContext, type FrameContext, type GridNames, type HeadingSize } from "./frame-context.ts";
export { arrangeBars, crossingCentre, gridAreas, gridMeasures, gridSize, type GridAreas, type GridMeasures, type Size } from "./grids.ts";
export { emptyFrameSize, growFrames, growGrids, minFrameBox, minFrameWidth, refitRoutes, withDescendants } from "./frames.ts";
