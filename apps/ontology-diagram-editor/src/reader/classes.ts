// Class nodes and subclass edges between named classes (FR-4).
import { addEdge, addNode, namedObjects, type Build } from "./build.ts";
import { V } from "./vocab.ts";

export function addClasses(build: Build): void {
  for (const iri of build.classes) addNode(build, iri, "class");
  for (const iri of build.classes) {
    for (const parent of namedObjects(build, iri, V.subClassOf)) {
      if (parent === V.Thing) continue;
      addEdge(build, { kind: "subclass", source: iri, predicate: V.subClassOf, target: parent, label: "", definedBy: iri });
    }
  }
}
