// Public entry point of diagram-model: the types of a diagram (graph, details, source ranges,
// layout, visibility levels, frames, grids and the choices behind them) and the helpers that define them (edge keys, the route invariant,
// the visible part of a graph at a level).
export { ancestorsOf, descendantsOf, EMPTY_FRAME_TREE, frameOf, frameTypeLine, treeKinds, type Frame, type FrameTree } from "./frames.ts";
export {
  definedAt,
  gridDefinedAt,
  isEmptyLevel,
  noFrames,
  takenAt,
  type ClassUse,
  type DroppedFrame,
  type DropReason,
  type FrameChoices,
  type LevelFrames,
  type SettledFrames,
  type Winner,
} from "./frame-choices.ts";
export { classInUse, settleFrames, withoutHeadingUses } from "./class-shapes.ts";
export { usedAs, type Claim, type Heading, type Taken, type Use } from "./claims.ts";
export {
  directionOf,
  gridClasses,
  headingsOf,
  mergedOrder,
  partsOf,
  typesOf,
  withAxisClass,
  withAxisOrder,
  withClassShapes,
  type Crossing,
  type GridAxis,
  type GridChoice,
  type GridClass,
  type GridDirection,
  type GridOrder,
  type GridPart,
} from "./grids.ts";
export * from "./graph.ts";
export * from "./layout.ts";
export * from "./levels.ts";
export { linksAt, type GraphPart, type LevelPart } from "./links.ts";
