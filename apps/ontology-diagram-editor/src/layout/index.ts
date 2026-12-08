// Public entry point of layout-editing: Layout -> Layout edits that keep every route valid for the
// guide's line shape (node, group, frame, segment and label moves, frame and grid resizes; ADR-1011), the
// arrangement of a grid's bars and headings (ADR-1015, ADR-1017), and simple straight or orthogonal routes.
export { loopRoute, normaliseRoute, routeBetween } from "./route.ts";
export { straightRoute } from "./straight.ts";
export { fitRoute, refitEnds } from "./fit.ts";
export { laneShift, layoutRules, type FrameRules, type GridRules, type LayoutRules, type RouteRules } from "./rules.ts";
export { attachedEdges, endsOf, isCleanRoute, laneOf, leavesBox } from "./geometry.ts";
export { moveNode } from "./move-node.ts";
export { moveNodes, type MoveContext } from "./move-nodes.ts";
export { moveSegment, STUB } from "./move-segment.ts";
export { labelAnchor, labelPosition, moveLabel, routeLength } from "./label.ts";
export { frameContext, type FrameContext, type GridNames, type HeadingSize } from "./frame-context.ts";
export { arrangeBars, crossingCentre, gridAreas, gridSize, type GridAreas, type Size } from "./grids.ts";
export {
  growFrames,
  growGrids,
  minFrameBox,
  refitRoutes,
  resizeFrame,
  withDescendants,
  type FrameHandle,
  type FrameResize,
} from "./frames.ts";
