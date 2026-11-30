// Display names (FR-9): rdfs:label preferring @en, then no language, then the first by language
// tag; else the prefixed name from the file's prefixes; else the full IRI.
import type { Literal as N3Literal } from "n3";
import type { Literal } from "../model/index.ts";
import type { TripleIndex } from "./triples.ts";
import { V } from "./vocab.ts";

export function literalsOf(index: TripleIndex, subject: string, predicate: string): Literal[] {
  return index
    .objects(subject, predicate)
    .filter((t) => t.termType === "Literal")
    .map((t) => toLiteral(t as N3Literal));
}

export function toLiteral(term: N3Literal): Literal {
  const literal: Literal = { value: term.value };
  if (term.language) literal.language = term.language;
  else if (term.datatype && !term.datatype.value.endsWith("#string")) literal.datatype = term.datatype.value;
  return literal;
}

const isEnglish = (l: Literal) => l.language === "en" || (l.language ?? "").startsWith("en-");

export function pickLabel(labels: readonly Literal[]): string | undefined {
  const english = labels.find(isEnglish);
  if (english) return english.value;
  const plain = labels.find((l) => !l.language);
  if (plain) return plain.value;
  const sorted = [...labels].sort((a, b) => (a.language ?? "").localeCompare(b.language ?? ""));
  return sorted[0]?.value;
}

export class Namer {
  private readonly index: TripleIndex;
  private readonly prefixes: [string, string][];

  constructor(index: TripleIndex, prefixes: Record<string, string>) {
    this.index = index;
    // Longest namespace first, so the most specific prefix wins.
    this.prefixes = Object.entries(prefixes).sort((a, b) => b[1].length - a[1].length);
  }

  prefixed(iri: string): string {
    for (const [prefix, ns] of this.prefixes) {
      const local = iri.slice(ns.length);
      if (ns && iri.startsWith(ns) && /^[\w.-]*$/u.test(local)) return `${prefix}:${local}`;
    }
    return iri;
  }

  label(iri: string): string {
    return pickLabel(literalsOf(this.index, iri, V.label)) ?? this.prefixed(iri);
  }
}
