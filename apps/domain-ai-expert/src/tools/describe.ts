// describe (FR-5): what the ontology states or entails about one element.
import { isBlank, isIri, isLiteral, literalParts, OWL, RDF_TYPE, RDFS, renderTerm, SKOS, type Triple } from "../graph/index.ts";
import { allowedElement, type Evidence, type ToolScope } from "./context.ts";
import { requireElement } from "./resolve.ts";
import { allowedTriple, evidenceList, isUnconfirmedTriple, type EvidenceTriple } from "./triples.ts";

export interface PropertyView {
  property: string;
  range?: string;
  status: "stated" | "inferred";
  unconfirmed?: true;
}

export interface Description {
  element: string;
  label?: string;
  level: number;
  unconfirmed?: true;
  definition?: string;
  types: EvidenceTriple[];
  superclasses: EvidenceTriple[];
  restrictions: EvidenceTriple[];
  subclasses: EvidenceTriple[];
  properties: PropertyView[];
  instances: EvidenceTriple[];
  triples: EvidenceTriple[];
  incoming: EvidenceTriple[];
}

const GROUPED = new Set<string>([RDF_TYPE, RDFS.subClassOf]);

function propertiesOf(evidence: Evidence, scope: ToolScope, cls: string): PropertyView[] {
  const { store, prefixes } = { store: evidence.reasoning.store, prefixes: evidence.ontology.prefixes };
  const out: PropertyView[] = [];
  for (const t of store.match(undefined, RDFS.domain, cls)) {
    if (!isIri(t[0]) || !allowedTriple(evidence, scope, t)) continue;
    const view: PropertyView = { property: renderTerm(store, t[0], prefixes), status: evidence.reasoning.isStated(t) ? "stated" : "inferred" };
    const range = store.match(t[0], RDFS.range).find((r) => evidence.reasoning.isStated(r)) ?? store.match(t[0], RDFS.range)[0];
    if (range) view.range = renderTerm(store, range[2], prefixes);
    if (isUnconfirmedTriple(evidence, t)) view.unconfirmed = true;
    out.push(view);
  }
  return out;
}

function definitionOf(evidence: Evidence, iri: string): string | undefined {
  const t = evidence.ontology.store.match(iri, SKOS.definition)[0] ?? evidence.ontology.store.match(iri, RDFS.comment)[0];
  return t && isLiteral(t[2]) ? literalParts(t[2]).text : undefined;
}

function header(evidence: Evidence, iri: string): Pick<Description, "element" | "label" | "level" | "unconfirmed" | "definition"> {
  const info = evidence.ontology.elements.get(iri);
  const out: Pick<Description, "element" | "label" | "level" | "unconfirmed" | "definition"> = {
    element: renderTerm(evidence.reasoning.store, iri, evidence.ontology.prefixes),
    level: info?.level ?? 1,
  };
  if (info?.labels[0] !== undefined) out.label = info.labels[0];
  if (evidence.ontology.unconfirmed.has(iri)) out.unconfirmed = true;
  const definition = definitionOf(evidence, iri);
  if (definition !== undefined) out.definition = definition;
  return out;
}

export function describe(evidence: Evidence, scope: ToolScope, text: string): Description | { element: string; hiddenByLevel: true } {
  const iri = requireElement(evidence, text);
  const store = evidence.reasoning.store;
  if (!allowedElement(evidence, scope, iri)) return { element: renderTerm(store, iri, evidence.ontology.prefixes), hiddenByLevel: true };
  const list = (ts: readonly Triple[]) => evidenceList(evidence, scope, ts);
  const supers = store.match(iri, RDFS.subClassOf);
  return {
    ...header(evidence, iri),
    types: list(store.match(iri, RDF_TYPE).filter((t) => !isBlank(t[2]))),
    superclasses: list(supers.filter((t) => !isBlank(t[2]))),
    restrictions: list([...supers, ...store.match(iri, OWL.equivalentClass), ...store.match(iri, RDF_TYPE)].filter((t) => isBlank(t[2]))),
    subclasses: list(store.match(undefined, RDFS.subClassOf, iri).filter((t) => isIri(t[0]))),
    properties: propertiesOf(evidence, scope, iri),
    instances: list(store.match(undefined, RDF_TYPE, iri).filter((t) => isIri(t[0]))),
    triples: list(store.match(iri).filter((t) => !GROUPED.has(t[1]) && !(t[1] === OWL.equivalentClass && isBlank(t[2])))),
    incoming: list(store.match(undefined, undefined, iri).filter((t) => isIri(t[0]) && !GROUPED.has(t[1]) && t[0] !== iri)),
  };
}
