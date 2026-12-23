// Public entry point of document-codec: ontology text + optional layout-file text -> a ready
// diagram document with a merge report, the layout of one visibility level (its file, derived from
// another level's file, or auto-laid out; ADR-1004), and a layout -> layout-file text (format v4).
export { LAYOUT_FORMAT, LAYOUT_VERSION, parseLayout, serializeLayout, type ParsedLayout } from "./layout-file.ts";
export { mergeLayout, type MergeOptions, type Merged } from "./merge.ts";
export { load, reload, type DiagramDocument, type LoadOptions, type LoadReport, type LoadResult } from "./load.ts";
export type { ParseError } from "../reader/index.ts";
export { fileLayout, levelLayout, readDocument, readFrames, reloadLevel, type LevelFiles, type LevelLayout, type LevelOrigin } from "./levels.ts";
