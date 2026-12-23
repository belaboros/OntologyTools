// Individuals (FR-7): IRIs typed owl:NamedIndividual, or typed with a class or owl:Thing, that are
// not themselves a class, property or ontology. A punned IRI (class and individual) stays a class.
// Edges: `a` to each named class other than owl:Thing, one per object-property assertion, and
// restriction types drawn like FR-6, or as hasValue edges (spec 0004), also for a named restriction.
// Each individual node carries the sorted labels of the types it has a type edge to (spec 0006 FR-6).
import type { Term } from "n3";
import { addEdge, addNode, type Build } from "./build.ts";
import { handleHasValue } from "./has-value.ts";
import { handleClassExpression } from "./restrictions.ts";
import { isBlank, isIri } from "./triples.ts";
import { BUILTIN_TYPES, V } from "./vocab.ts";

function isIndividual(build: Build, subject: string): boolean {
  if (subject.startsWith("_:") || build.classes.has(subject) || build.properties.has(subject)) return false;
  const types = build.index.objects(subject, V.type);
  const named = types.filter(isIri).map((t) => t.value);
  if (named.includes(V.Ontology)) return false;
  const typedAsIndividual = named.includes(V.NamedIndividual) || named.includes(V.Thing);
  const typedWithClass = named.some((t) => !BUILTIN_TYPES.includes(t)) || types.some(isBlank);
  return typedAsIndividual || typedWithClass;
}

/** Adds the type edges of `subject` and returns their targets. */
function addTypeEdges(build: Build, subject: string): string[] {
  const targets: string[] = [];
  for (const type of build.index.objects(subject, V.type)) {
    if (isBlank(type)) handleClassExpression(build, subject, type);
    else if (isIri(type) && !BUILTIN_TYPES.includes(type.value) && !handleHasValue(build, subject, type)) {
      addEdge(build, { kind: "type", source: subject, predicate: V.type, target: type.value, label: "a", definedBy: subject });
      targets.push(type.value);
    }
  }
  return targets;
}

function setTypeLabels(build: Build, subject: string, types: string[]): void {
  const node = build.nodes.get(subject);
  if (!node || types.length === 0) return;
  build.nodes.set(subject, { ...node, types: [...new Set(types.map((t) => build.namer.label(t)))].sort() });
}

function addAssertionEdges(build: Build, subject: string): void {
  for (const quad of build.index.about(subject)) {
    const predicate = quad.predicate.value;
    const object = quad.object as Term;
    if (!build.objectProperties.has(predicate) || !isIri(object)) continue;
    addEdge(build, {
      kind: "assertion",
      source: subject,
      predicate,
      target: object.value,
      label: build.namer.label(predicate),
      definedBy: subject,
    });
  }
}

export function addIndividuals(build: Build): void {
  for (const subject of build.index.subjects) if (isIndividual(build, subject)) build.individuals.add(subject);
  for (const iri of build.individuals) addNode(build, iri, "individual");
  for (const iri of build.individuals) {
    setTypeLabels(build, iri, addTypeEdges(build, iri));
    addAssertionEdges(build, iri);
  }
}
