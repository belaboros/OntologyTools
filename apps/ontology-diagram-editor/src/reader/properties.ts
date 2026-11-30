// Object-property edges from rdfs:domain to rdfs:range (FR-5). A property without a named domain
// or range is not drawn and is listed in the ontology's details instead.
import { addEdge, namedObjects, type Build } from "./build.ts";
import { V } from "./vocab.ts";

/** Adds the edges and returns the IRIs of the object properties that were not drawn. */
export function addPropertyEdges(build: Build): string[] {
  const undrawn: string[] = [];
  for (const property of build.objectProperties) {
    const domains = namedObjects(build, property, V.domain);
    const ranges = namedObjects(build, property, V.range);
    const allNamed = domains.length === build.index.objects(property, V.domain).length && ranges.length === build.index.objects(property, V.range).length;
    if (!domains.length || !ranges.length || !allNamed) {
      undrawn.push(property);
      continue;
    }
    const label = build.namer.label(property);
    for (const source of domains) {
      for (const target of ranges) {
        addEdge(build, { kind: "property", source, predicate: property, target, label, definedBy: property });
      }
    }
  }
  return undrawn.sort();
}
