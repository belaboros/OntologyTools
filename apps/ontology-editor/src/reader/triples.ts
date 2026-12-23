// A small read-only index over parsed quads, keyed by term id (IRI, or "_:" + label for a blank node).
import type { Quad, Term } from "n3";

export function termId(term: Term): string {
  return term.termType === "BlankNode" ? `_:${term.value}` : term.value;
}

export const isIri = (term: Term): boolean => term.termType === "NamedNode";
export const isBlank = (term: Term): boolean => term.termType === "BlankNode";

export class TripleIndex {
  readonly quads: readonly Quad[];
  private readonly bySubject = new Map<string, Quad[]>();
  /** Subjects in order of first appearance. */
  readonly subjects: string[] = [];

  constructor(quads: readonly Quad[]) {
    this.quads = quads;
    for (const quad of quads) {
      const id = termId(quad.subject);
      let list = this.bySubject.get(id);
      if (!list) {
        list = [];
        this.bySubject.set(id, list);
        this.subjects.push(id);
      }
      list.push(quad);
    }
  }

  about(subject: string): readonly Quad[] {
    return this.bySubject.get(subject) ?? [];
  }

  objects(subject: string, predicate: string): Term[] {
    return this.about(subject)
      .filter((q) => q.predicate.value === predicate)
      .map((q) => q.object as Term);
  }

  /** Named types of a subject (rdf:type objects that are IRIs). */
  namedTypes(subject: string, rdfType: string): string[] {
    return this.objects(subject, rdfType).filter(isIri).map((t) => t.value);
  }

  /** Members of an RDF collection, starting at its head term. */
  list(head: Term, first: string, rest: string): Term[] {
    const items: Term[] = [];
    let current: Term | undefined = head;
    const seen = new Set<string>();
    while (current && isBlank(current) && !seen.has(termId(current))) {
      seen.add(termId(current));
      const item = this.objects(termId(current), first)[0];
      if (item) items.push(item);
      current = this.objects(termId(current), rest)[0];
    }
    return items;
  }
}
