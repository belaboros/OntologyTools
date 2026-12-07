// Public entry point of diagram-model: the types of a diagram (graph, details, source ranges,
// layout, visibility levels, frames and the choices behind them) and the helpers that define them (edge keys, the route invariant,
// the visible part of a graph at a level).
export { ancestorsOf, descendantsOf, EMPTY_FRAME_TREE, frameOf, frameTypeLine, type Frame, type FrameTree } from "./frames.ts";
export {
  definedAt,
  noFrames,
  settleFrames,
  type DroppedFrame,
  type DropReason,
  type FrameChoices,
  type LevelFrames,
  type SettledFrames,
} from "./frame-choices.ts";
export * from "./graph.ts";
export * from "./layout.ts";
export * from "./levels.ts";
export { linksAt, type GraphPart, type LevelPart } from "./links.ts";
