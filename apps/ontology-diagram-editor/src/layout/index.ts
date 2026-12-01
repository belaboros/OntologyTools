// Public entry point of layout-editing: orthogonality-preserving Layout -> Layout edits
// (node, group, frame, segment and label moves, frame resizes) and simple orthogonal routes.
export { loopRoute, normaliseRoute, routeBetween } from "./route.ts";
export { attachedEdges, endsOf, isCleanRoute, laneOf, leavesBox } from "./geometry.ts";
export { moveNode } from "./move-node.ts";
export { moveNodes } from "./move-nodes.ts";
export { moveSegment, STUB } from "./move-segment.ts";
export { labelAnchor, labelPosition, moveLabel, routeLength } from "./label.ts";
export {
  FRAME_EMPTY,
  FRAME_LABEL_BAND,
  FRAME_LABEL_INSET,
  FRAME_LABEL_MARGIN,
  FRAME_PADDING,
  frameContext,
  growFrames,
  minFrameBox,
  refitRoutes,
  resizeFrame,
  withDescendants,
  type FrameContext,
  type FrameHandle,
  type FrameResize,
} from "./frames.ts";
