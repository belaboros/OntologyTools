// Shared state of one extraction run: the index, what each IRI is, and the nodes and edges so far.
import { DEFAULT_LEVEL, edgeKey, type DiagramEdge, type DiagramNode, type EdgeKind, type NodeKind, type ValueRestriction } from "../model/index.ts";
import { Namer } from "./names.ts";
import { isIri, type TripleIndex } from "./triples.ts";
import { PROPERTY_TYPES, V } from "./vocab.ts";

export interface Build {
  index: TripleIndex;
  namer: Namer;
  classes: Set<string>;
  properties: Set<string>;
  objectProperties: Set<string>;
  individuals: Set<string>;
  nodes: Map<string, DiagramNode>;
  edges: Map<string, DiagramEdge>;
  /** Undrawn restrictions and blank-node class expressions per element, as Turtle text. */
  undrawn: Map<string, string[]>;
  /** hasValue edge candidates per element, marked or not (spec 0004 FR-10). */
  valueRestrictions: Map<string, ValueRestriction[]>;
}

function typedWith(index: TripleIndex, types: readonly string[]): Set<string> {
  const out = new Set<string>();
  for (const subject of index.subjects) {
    if (subject.startsWith("_:")) continue;
    if (index.namedTypes(subject, V.type).some((t) => types.includes(t))) out.add(subject);
  }
  return out;
}

export function startBuild(index: TripleIndex, prefixes: Record<string, string>): Build {
  return {
    index,
    namer: new Namer(index, prefixes),
    classes: typedWith(index, [V.Class, "http://www.w3.org/2000/01/rdf-schema#Class"]),
    properties: typedWith(index, PROPERTY_TYPES),
    objectProperties: typedWith(index, [V.ObjectProperty]),
    individuals: new Set(),
    nodes: new Map(),
    edges: new Map(),
    undrawn: new Map(),
    valueRestrictions: new Map(),
  };
}

export function addNode(build: Build, iri: string, kind: NodeKind): void {
  if (build.nodes.has(iri)) return;
  build.nodes.set(iri, { key: iri, kind, label: build.namer.label(iri), iri, level: DEFAULT_LEVEL });
}

export interface EdgeSpec {
  kind: EdgeKind;
  source: string;
  predicate: string;
  target: string;
  label: string;
  definedBy: string;
}

export function addEdge(build: Build, spec: EdgeSpec): void {
  const key = edgeKey(spec.kind, spec.source, spec.predicate, spec.target);
  if (!build.edges.has(key)) build.edges.set(key, { key, ...spec });
}

/** Every edge end that is not a drawn node becomes a dashed external node (FR-8). */
export function addExternalNodes(build: Build): void {
  for (const edge of build.edges.values()) {
    addNode(build, edge.source, "external");
    addNode(build, edge.target, "external");
  }
}

/** Named-class targets of a predicate on a subject. */
export function namedObjects(build: Build, subject: string, predicate: string): string[] {
  return build.index.objects(subject, predicate).filter(isIri).map((t) => t.value);
}
