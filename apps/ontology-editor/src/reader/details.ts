// Details of every named element (FR-21): labels, annotations, datatype values and everything that
// is not drawn (restrictions, blank-node class expressions, punned facts) as Turtle text. Facts that
// are drawn as edges are not repeated here. hasValue edge candidates (spec 0004 FR-10) are listed
// as structured entries, sorted by property and value.
import type { Literal as N3Literal, Quad, Term } from "n3";
import type { ElementDetails, Fact, OntologyDetails, ValueRestriction } from "../model/index.ts";
import type { Build } from "./build.ts";
import { literalsOf, toLiteral } from "./names.ts";
import { isIri } from "./triples.ts";
import { iriText, termText } from "./turtle.ts";
import { BUILTIN_TYPES, V } from "./vocab.ts";

const ANNOTATION_NAMESPACES = [
  "http://www.w3.org/2004/02/skos/core#",
  "http://purl.org/dc/elements/1.1/",
  "http://purl.org/dc/terms/",
];
const ANNOTATION_PREDICATES = [
  "http://www.w3.org/2000/01/rdf-schema#comment",
  "http://www.w3.org/2000/01/rdf-schema#seeAlso",
  "http://www.w3.org/2000/01/rdf-schema#isDefinedBy",
  "http://www.w3.org/2002/07/owl#versionInfo",
  "http://www.w3.org/2002/07/owl#deprecated",
];

function annotationProperties(build: Build): Set<string> {
  const out = new Set<string>();
  for (const subject of build.index.subjects) {
    if (build.index.namedTypes(subject, V.type).includes(V.AnnotationProperty)) out.add(subject);
  }
  return out;
}

function fact(build: Build, quad: Quad): Fact {
  const object = quad.object as Term;
  const base = { predicate: quad.predicate.value, predicateLabel: build.namer.label(quad.predicate.value) };
  if (object.termType === "Literal") {
    const literal = toLiteral(object as N3Literal);
    return literal.language ? { ...base, value: literal.value, language: literal.language } : { ...base, value: literal.value };
  }
  if (isIri(object)) return { ...base, value: build.namer.prefixed(object.value), valueIri: object.value };
  return { ...base, value: termText(build, object) };
}

/** True for statements that are drawn (or turned into undrawn text elsewhere). */
function isConsumed(build: Build, subject: string, quad: Quad): boolean {
  const predicate = quad.predicate.value;
  const object = quad.object as Term;
  if (predicate === V.type) return (isIri(object) && BUILTIN_TYPES.includes(object.value)) || build.individuals.has(subject);
  if (predicate === V.subClassOf) return build.classes.has(subject);
  return build.individuals.has(subject) && build.objectProperties.has(predicate) && isIri(object);
}

interface Sorted {
  labels: ElementDetails["labels"];
  annotations: Fact[];
  dataValues: Fact[];
  rest: string[];
}

function sortFacts(build: Build, subject: string, annotations: Set<string>): Sorted {
  const out: Sorted = { labels: literalsOf(build.index, subject, V.label), annotations: [], dataValues: [], rest: [] };
  const isAnnotation = (p: string) =>
    annotations.has(p) || ANNOTATION_PREDICATES.includes(p) || ANNOTATION_NAMESPACES.some((ns) => p.startsWith(ns));
  for (const quad of build.index.about(subject)) {
    const predicate = quad.predicate.value;
    if (predicate === V.label && quad.object.termType === "Literal") continue;
    if (isAnnotation(predicate)) out.annotations.push(fact(build, quad));
    else if (quad.object.termType === "Literal") out.dataValues.push(fact(build, quad));
    else if (!isConsumed(build, subject, quad)) out.rest.push(`${iriText(build, predicate)} ${termText(build, quad.object as Term)}`);
  }
  return out;
}

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const byPropertyValue = (a: ValueRestriction, b: ValueRestriction) => compare(a.property, b.property) || compare(a.value, b.value);

function valueRestrictionsOf(build: Build, subject: string): ValueRestriction[] {
  return (build.valueRestrictions.get(subject) ?? []).map((r) => ({ ...r })).sort(byPropertyValue);
}

export interface AllDetails {
  details: Map<string, ElementDetails>;
  ontology: Omit<OntologyDetails, "undrawnProperties">;
}

export function collectDetails(build: Build): AllDetails {
  const annotations = annotationProperties(build);
  const details = new Map<string, ElementDetails>();
  let ontology: AllDetails["ontology"] = { labels: [], annotations: [] };
  for (const subject of build.index.subjects) {
    if (subject.startsWith("_:")) continue;
    const sorted = sortFacts(build, subject, annotations);
    if (build.index.namedTypes(subject, V.type).includes(V.Ontology)) {
      ontology = { iri: subject, labels: sorted.labels, annotations: sorted.annotations };
      continue;
    }
    const undrawn = [...(build.undrawn.get(subject) ?? []), ...sorted.rest];
    details.set(subject, { iri: subject, labels: sorted.labels, annotations: sorted.annotations, dataValues: sorted.dataValues, undrawn, valueRestrictions: valueRestrictionsOf(build, subject) });
  }
  return { details, ontology };
}
