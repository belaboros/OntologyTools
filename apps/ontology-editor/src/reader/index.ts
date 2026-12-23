// Public entry point of ontology-reader: Turtle text -> drawable graph, element details and
// source line ranges, or a parse error with its line.
export { parseTurtle, type ParseError, type ParseResult } from "./parse.ts";
export { buildSourceMap, type SourceMap } from "./sourcemap.ts";
export { highlight, type HighlightSpan, type TokenClass } from "./highlight.ts";
export { readOntology, type ReadResult } from "./read.ts";
