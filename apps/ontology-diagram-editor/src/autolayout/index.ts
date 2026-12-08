// Public entry point of auto-layout: positions, routes in the guide's line shape and label positions
// for a whole graph with nested frames with ELK, for new elements around a kept
// layout, or for changed frames (spec 0019).
export { autoLayout, DEFAULT_LABEL_OFFSET, elkOptions, type AutoLayoutOptions, type ElkLike, type LayoutGraph, type TextMeasurer } from "./elk.ts";
export { nodeSize } from "../guide/index.ts";
export { formerBars, type Near } from "./former-bars.ts";
export { placeNew, type PlaceOptions } from "./place-new.ts";
export { reframe, type ReframeOptions } from "./reframe.ts";
export type { FrameChange, Release } from "./memberships.ts";
