// Public entry point of the ontology-graph component (plan 0008).
export * from "./vocab.ts";
export { TripleStore, listMembers } from "./store.ts";
export type { ElementInfo, AnnotationIris } from "./elements.ts";
export type { ParseError } from "./parse.ts";
export { parseOntology, isUnconfirmed, levelOf, type Ontology, type ParseOntologyResult } from "./ontology.ts";
export {
  canonicalExpr, canonicalTerm, canonicalTriple, FRESH_PREFIX, parseTerm, parseTriple, renderTerm, renderTriple, termExpr, type Expr,
} from "./notation.ts";
