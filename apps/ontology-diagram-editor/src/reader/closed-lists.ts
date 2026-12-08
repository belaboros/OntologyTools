// The closed lists of named classes (spec 0021 FR-9): the individuals an `owl:oneOf` names, stated on the
// class itself or on an equivalent class expression. Only the order is used, so a member that is not an
// IRI is skipped. A class with several lists has the first one, its own before an equivalent one.
import type { Term } from "n3";
import { isBlank, isIri, termId, type TripleIndex } from "./triples.ts";
import { V } from "./vocab.ts";

const namedMembers = (index: TripleIndex, head: Term): string[] => [...new Set(index.list(head, V.first, V.rest).filter(isIri).map((t) => t.value))];

function closedList(index: TripleIndex, iri: string): string[] | undefined {
  const expressions = [iri, ...index.objects(iri, V.equivalentClass).filter(isBlank).map(termId)];
  const lists = expressions.flatMap((id) => index.objects(id, V.oneOf)).map((head) => namedMembers(index, head));
  return lists.find((members) => members.length);
}

export function collectClosedLists(index: TripleIndex): Map<string, string[]> {
  const lists = new Map<string, string[]>();
  for (const subject of index.subjects) {
    const members = subject.startsWith("_:") ? undefined : closedList(index, subject);
    if (members) lists.set(subject, members);
  }
  return lists;
}
