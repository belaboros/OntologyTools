// neighbours (FR-5): the elements around one element, breadth-first over stated and inferred triples
// (both directions) up to depth 3. Vocabulary terms (rdf, rdfs, owl, xsd, skos) are not expanded.
import { isBlank, isIri, renderTerm, STANDARD_PREFIXES, type Triple } from "../graph/index.ts";
import { allowedElement, type Evidence, type ToolScope } from "./context.ts";
import { requireElement } from "./resolve.ts";
import { allowedTriple, evidenceList, type EvidenceTriple } from "./triples.ts";

const MAX_TRIPLES = 150;
const VOCAB = Object.values(STANDARD_PREFIXES);

const isVocab = (iri: string): boolean => VOCAB.some((ns) => iri.startsWith(ns));

export interface Neighbourhood {
  element: string;
  depth: number;
  neighbours: { iri: string; label?: string; distance: number }[];
  triples: EvidenceTriple[];
}

function expandable(evidence: Evidence, scope: ToolScope, term: string): boolean {
  if (isBlank(term)) return true;
  return isIri(term) && !isVocab(term) && allowedElement(evidence, scope, term);
}

interface Walk {
  distance: Map<string, number>;
  triples: Triple[];
}

/** Crosses every allowed triple at `node`; returns the new nodes to expand next. */
function step(evidence: Evidence, scope: ToolScope, walk: Walk, node: string, d: number): string[] {
  const store = evidence.reasoning.store;
  const next: string[] = [];
  for (const t of [...store.match(node), ...store.match(undefined, undefined, node)]) {
    if (!allowedTriple(evidence, scope, t) || walk.triples.includes(t)) continue;
    walk.triples.push(t);
    const other = t[0] === node ? t[2] : t[0];
    if (walk.distance.has(other) || !expandable(evidence, scope, other)) continue;
    walk.distance.set(other, isBlank(other) ? d - 1 : d);
    next.push(other);
  }
  return next;
}

/** Breadth-first walk from `start`, recording each node's distance and the triples crossed. */
function walk(evidence: Evidence, scope: ToolScope, start: string, depth: number): Walk {
  const result: Walk = { distance: new Map([[start, 0]]), triples: [] };
  let frontier = [start];
  for (let d = 1; d <= depth && result.triples.length < MAX_TRIPLES; d += 1) {
    frontier = frontier.flatMap((node) => step(evidence, scope, result, node, d));
  }
  return result;
}

export function neighbours(evidence: Evidence, scope: ToolScope, text: string, rawDepth: number): Neighbourhood {
  const start = requireElement(evidence, text);
  const depth = Math.max(1, Math.min(rawDepth, 3));
  const store = evidence.reasoning.store;
  const prefixes = evidence.ontology.prefixes;
  const { distance, triples } = walk(evidence, scope, start, depth);
  const list = [...distance].filter(([iri, dist]) => isIri(iri) && dist > 0).map(([iri, dist]) => {
    const label = evidence.ontology.elements.get(iri)?.labels[0];
    const entry = { iri: renderTerm(store, iri, prefixes), distance: dist };
    return label === undefined ? entry : { ...entry, label };
  });
  return { element: renderTerm(store, start, prefixes), depth, neighbours: list, triples: evidenceList(evidence, scope, triples, MAX_TRIPLES) };
}
