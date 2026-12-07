// Object-property edges from rdfs:domain to rdfs:range (FR-5), one for every pair of a domain class and
// a range class. A domain or range is drawn when all its values are named classes or unions of named
// classes (spec 0016); otherwise the property is listed in the ontology's details instead.
import { addEdge, type Build } from "./build.ts";
import { classValues } from "./class-values.ts";
import { V } from "./vocab.ts";

/** Adds the edges and returns the IRIs of the object properties that were not drawn. */
export function addPropertyEdges(build: Build): string[] {
  const undrawn: string[] = [];
  for (const property of build.objectProperties) {
    const domains = classValues(build, property, V.domain);
    const ranges = classValues(build, property, V.range);
    if (!domains || !ranges) {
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
