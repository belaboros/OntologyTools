// Public entry point of layout-editing: orthogonality-preserving Layout -> Layout edits
// (node, group, segment and label moves) and simple orthogonal routes.
export { loopRoute, normaliseRoute, routeBetween } from "./route.ts";
export { attachedEdges, endsOf, isCleanRoute, laneOf, leavesBox } from "./geometry.ts";
export { moveNode } from "./move-node.ts";
export { moveNodes } from "./move-nodes.ts";
export { moveSegment, STUB } from "./move-segment.ts";
export { labelAnchor, labelPosition, moveLabel, routeLength } from "./label.ts";
