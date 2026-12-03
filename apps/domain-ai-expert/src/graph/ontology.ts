// Loads Turtle text into a read-only ontology: the stated triples, prefixes, element index and ignored imports.
import { annotationIris, buildElements, type AnnotationIris, type ElementInfo } from "./elements.ts";
import { parseTurtleText, type ParseError } from "./parse.ts";
import { dropExcluded, statusSets } from "./status.ts";
import { TripleStore } from "./store.ts";

export interface Ontology {
  text: string;
  store: TripleStore;
  prefixes: Record<string, string>;
  elements: Map<string, ElementInfo>;
  annotations: AnnotationIris;
  ignoredImports: string[];
  /** Elements with status EXCLUDED; they and every triple mentioning them are not in `store`. */
  excluded: Set<string>;
  /** Elements with status DRAFT or FROM_SOURCE_ONTOLOGY. */
  unconfirmed: Set<string>;
}

export type ParseOntologyResult = { ok: true; ontology: Ontology } | { ok: false; error: ParseError };

export function parseOntology(text: string): ParseOntologyResult {
  const result = parseTurtleText(text);
  if (!result.ok) return result;
  const { triples, prefixes, ignoredImports } = result.parsed;
  const annotations = annotationIris(triples, prefixes);
  const { excluded, unconfirmed } = statusSets(triples, annotations);
  const store = new TripleStore(dropExcluded(triples, excluded));
  const elements = buildElements(store, text, prefixes, annotations);
  return { ok: true, ontology: { text, store, prefixes, elements, annotations, ignoredImports, excluded, unconfirmed } };
}

export function isUnconfirmed(ontology: Ontology, term: string): boolean {
  return ontology.unconfirmed.has(term);
}

/** The element's `:level`; unlevelled elements (and terms that are no element) count as level 1 (FR-14). */
export function levelOf(ontology: Ontology, term: string): number {
  return ontology.elements.get(term)?.level ?? 1;
}
