// Public entry point of diagram-model: the types of a diagram (graph, details, source ranges,
// layout, visibility levels, frames, grids and the choices behind them) and the helpers that define them (edge keys, the route invariant,
// the visible part of a graph at a level).
export { ancestorsOf, descendantsOf, EMPTY_FRAME_TREE, frameOf, frameTypeLine, treeKinds, type Frame, type FrameTree } from "./frames.ts";
export {
  definedAt,
  gridDefinedAt,
  isEmptyLevel,
  noFrames,
  settleFrames,
  takenAt,
  type DroppedFrame,
  type DropReason,
  type FrameChoices,
  type LevelFrames,
  type SettledFrames,
  type Winner,
} from "./frame-choices.ts";
export { whyNoBar, type Claim, type NoBar, type Taken } from "./claims.ts";
export {
  directionOf,
  gridClasses,
  partsOf,
  typesOf,
  withAxisClass,
  withAxisOrder,
  type Crossing,
  type GridAxis,
  type GridChoice,
  type GridClass,
  type GridDirection,
  type GridPart,
} from "./grids.ts";
export * from "./graph.ts";
export * from "./layout.ts";
export * from "./levels.ts";
export { linksAt, type GraphPart, type LevelPart } from "./links.ts";
