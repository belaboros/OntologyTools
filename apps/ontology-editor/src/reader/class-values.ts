// The classes that the rdfs:domain or rdfs:range of a property names (spec 0016). A value is a named
// class or a union: a blank node with exactly one owl:unionOf, no other owl: predicate and no type
// other than a class, whose list is complete, not empty and holds only IRIs. Annotations on the union
// do not matter. One value that is neither makes the whole property undrawable (FR-5), so the list is
// walked strictly here; TripleIndex.list() skips broken cells, which would draw part of a union.
import type { Term } from "n3";
import type { Build } from "./build.ts";
import { isBlank, isIri, termId, type TripleIndex } from "./triples.ts";
import { OWL, V } from "./vocab.ts";

const CLASS_TYPES = new Set<string>([V.Class, V.RdfsClass]);

/** The only object of a predicate, or undefined when there is none or more than one. */
function single(index: TripleIndex, subject: string, predicate: string): Term | undefined {
  const objects = index.objects(subject, predicate);
  return objects.length === 1 ? objects[0] : undefined;
}

/** The members of a complete list of IRIs, or undefined for any other list. */
function namedMembers(index: TripleIndex, head: Term): string[] | undefined {
  const members: string[] = [];
  const seen = new Set<string>();
  let cell = head;
  while (isBlank(cell)) {
    const id = termId(cell);
    const member = single(index, id, V.first);
    const rest = single(index, id, V.rest);
    if (seen.has(id) || !member || !isIri(member) || !rest) return undefined;
    seen.add(id);
    members.push(member.value);
    cell = rest;
  }
  return isIri(cell) && cell.value === V.nil ? members : undefined;
}

/** True if the type and the owl: predicates of a blank node allow it to be a plain union. */
function isPlainUnion(index: TripleIndex, id: string): boolean {
  const about = index.about(id);
  const otherOwl = about.some((q) => q.predicate.value.startsWith(OWL) && q.predicate.value !== V.unionOf);
  return !otherOwl && index.objects(id, V.type).every((t) => isIri(t) && CLASS_TYPES.has(t.value));
}

/** The classes one domain or range value names, or undefined when it cannot be drawn. */
function classesOf(index: TripleIndex, value: Term): string[] | undefined {
  if (isIri(value)) return [value.value];
  if (!isBlank(value) || !isPlainUnion(index, termId(value))) return undefined;
  const head = single(index, termId(value), V.unionOf);
  const members = head && namedMembers(index, head);
  return members?.length ? members : undefined;
}

/**
 * The named classes in the values of `predicate` (rdfs:domain or rdfs:range) on `property`: named
 * values and members of unions, each once. undefined: no value, or one that is neither.
 */
export function classValues(build: Build, property: string, predicate: string): string[] | undefined {
  const classes = new Set<string>();
  for (const value of build.index.objects(property, predicate)) {
    const named = classesOf(build.index, value);
    if (!named) return undefined;
    for (const iri of named) classes.add(iri);
  }
  return classes.size ? [...classes] : undefined;
}
