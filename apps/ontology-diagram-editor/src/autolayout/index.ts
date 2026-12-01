// Public entry point of auto-layout: positions, routes in the guide's line shape and label positions
// for a whole graph with nested frames with ELK, or for new elements around a kept layout.
export { autoLayout, DEFAULT_LABEL_OFFSET, elkOptions, nodeSize, type AutoLayoutOptions, type ElkLike, type LayoutGraph, type TextMeasurer } from "./elk.ts";
export { placeNew, type PlaceOptions } from "./place-new.ts";
