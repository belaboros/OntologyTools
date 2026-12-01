// Public entry point of auto-layout: positions, orthogonal routes and label positions for a whole
// graph with nested frames with ELK, or for new elements around a kept layout.
export { autoLayout, nodeSize, ELK_OPTIONS, NODE_HEIGHT, type AutoLayoutOptions, type ElkLike, type LayoutGraph, type TextMeasurer } from "./elk.ts";
export { placeNew, type PlaceOptions } from "./place-new.ts";
