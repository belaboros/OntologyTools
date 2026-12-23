// Class nodes and subclass edges between named classes (FR-4). A named restriction that is a
// hasValue candidate (spec 0004) takes the hasValue path instead of becoming a subclass edge.
// Each class node carries the sorted labels of its named superclasses (spec 0007 FR-4).
import { addEdge, addNode, type Build } from "./build.ts";
import { handleHasValue } from "./has-value.ts";
import { isIri } from "./triples.ts";
import { V } from "./vocab.ts";

export function addClasses(build: Build): void {
  for (const iri of build.classes) addNode(build, iri, "class");
  for (const iri of build.classes) setSuperclassLabels(build, iri, addSubclassEdges(build, iri));
}

/** Adds the subclass edges of `iri` and returns their targets. */
function addSubclassEdges(build: Build, iri: string): string[] {
  const targets: string[] = [];
  for (const parent of build.index.objects(iri, V.subClassOf).filter(isIri)) {
    if (parent.value === V.Thing || handleHasValue(build, iri, parent)) continue;
    addEdge(build, { kind: "subclass", source: iri, predicate: V.subClassOf, target: parent.value, label: "", definedBy: iri });
    targets.push(parent.value);
  }
  return targets;
}

/** Spec 0007 FR-4: each class node carries the sorted labels of its named superclasses. */
function setSuperclassLabels(build: Build, iri: string, parents: string[]): void {
  const node = build.nodes.get(iri);
  if (!node || parents.length === 0) return;
  build.nodes.set(iri, { ...node, superclasses: [...new Set(parents.map((p) => build.namer.label(p)))].sort() });
}
