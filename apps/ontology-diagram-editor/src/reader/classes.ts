// Class nodes and subclass edges between named classes (FR-4). A named restriction that is a
// hasValue candidate (spec 0004) takes the hasValue path instead of becoming a subclass edge.
import { addEdge, addNode, type Build } from "./build.ts";
import { handleHasValue } from "./has-value.ts";
import { isIri } from "./triples.ts";
import { V } from "./vocab.ts";

export function addClasses(build: Build): void {
  for (const iri of build.classes) addNode(build, iri, "class");
  for (const iri of build.classes) {
    for (const parent of build.index.objects(iri, V.subClassOf).filter(isIri)) {
      if (parent.value === V.Thing || handleHasValue(build, iri, parent)) continue;
      addEdge(build, { kind: "subclass", source: iri, predicate: V.subClassOf, target: parent.value, label: "", definedBy: iri });
    }
  }
}
